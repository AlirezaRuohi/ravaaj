import crypto from "crypto";
import { createReadStream } from "fs";
import { open, stat } from "fs/promises";

export type VerifiedVideoContainer = {
  size: number;
  sha256: string;
  format: "mp4" | "webm";
  container: "iso-bmff" | "webm";
  majorBrand?: string;
};

const MP4_REQUIRED_BOX_SCAN_LIMIT = 4_096;
const MP4_MAX_TOP_LEVEL_BOXES = 4_096;
const WEBM_HEADER_SCAN_BYTES = 1024 * 1024;

async function sha256File(filePath: string) {
  const hash = crypto.createHash("sha256");
  for await (const chunk of createReadStream(filePath)) {
    hash.update(chunk as Buffer);
  }
  return hash.digest("hex");
}

async function readExact(
  handle: Awaited<ReturnType<typeof open>>,
  position: number,
  length: number,
) {
  const buffer = Buffer.alloc(length);
  const { bytesRead } = await handle.read(buffer, 0, length, position);
  if (bytesRead !== length) throw new Error("video_truncated");
  return buffer;
}

function printableAscii(buffer: Buffer) {
  return buffer
    .toString("ascii")
    .replace(/[^\x20-\x7e]/g, "")
    .slice(0, 16);
}

async function verifyMp4Structure(filePath: string, size: number) {
  const handle = await open(filePath, "r");
  let offset = 0;
  let boxes = 0;
  let foundFtyp = false;
  let foundMoov = false;
  let foundMdat = false;
  let majorBrand = "";

  try {
    while (offset < size) {
      if (size - offset < 8) throw new Error("mp4_trailing_bytes");
      const first = await readExact(handle, offset, Math.min(16, size - offset));
      const size32 = first.readUInt32BE(0);
      const type = first.subarray(4, 8).toString("latin1");
      let headerSize = 8;
      let boxSize: number;

      if (size32 === 1) {
        if (first.length < 16) throw new Error("mp4_extended_header_truncated");
        const extended = first.readBigUInt64BE(8);
        if (extended > BigInt(Number.MAX_SAFE_INTEGER)) {
          throw new Error("mp4_box_too_large");
        }
        boxSize = Number(extended);
        headerSize = 16;
      } else if (size32 === 0) {
        boxSize = size - offset;
      } else {
        boxSize = size32;
      }

      if (boxSize < headerSize || offset + boxSize > size) {
        throw new Error("mp4_invalid_box_boundary");
      }

      if (type === "ftyp") {
        if (offset > MP4_REQUIRED_BOX_SCAN_LIMIT || boxSize < headerSize + 8) {
          throw new Error("mp4_invalid_ftyp");
        }
        const brand = await readExact(handle, offset + headerSize, 4);
        majorBrand = printableAscii(brand);
        if (!majorBrand) throw new Error("mp4_invalid_brand");
        foundFtyp = true;
      } else if (type === "moov") {
        foundMoov = true;
      } else if (type === "mdat") {
        foundMdat = true;
      }

      offset += boxSize;
      boxes += 1;
      if (boxes > MP4_MAX_TOP_LEVEL_BOXES) throw new Error("mp4_too_many_boxes");
    }
  } finally {
    await handle.close();
  }

  if (offset !== size || !foundFtyp || !foundMoov || !foundMdat) {
    throw new Error("mp4_required_boxes_missing");
  }

  return majorBrand;
}

function findBytes(haystack: Buffer, bytes: number[]) {
  return haystack.indexOf(Buffer.from(bytes));
}

function readEbmlVint(buffer: Buffer, offset: number) {
  if (offset >= buffer.length) return null;
  const first = buffer[offset];
  let width = 1;
  let mask = 0x80;
  while (width <= 8 && (first & mask) === 0) {
    width += 1;
    mask >>= 1;
  }
  if (width > 8 || offset + width > buffer.length) return null;
  let value = BigInt(first & (mask - 1));
  for (let index = 1; index < width; index += 1) {
    value = (value << 8n) | BigInt(buffer[offset + index]);
  }
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  return { width, value: Number(value) };
}

async function verifyWebmStructure(filePath: string, size: number) {
  const handle = await open(filePath, "r");
  try {
    const scanLength = Math.min(size, WEBM_HEADER_SCAN_BYTES);
    const header = await readExact(handle, 0, scanLength);
    if (
      header.length < 16 ||
      header[0] !== 0x1a ||
      header[1] !== 0x45 ||
      header[2] !== 0xdf ||
      header[3] !== 0xa3
    ) {
      throw new Error("webm_invalid_ebml_header");
    }

    const docTypeId = findBytes(header.subarray(0, Math.min(header.length, 16_384)), [
      0x42,
      0x82,
    ]);
    if (docTypeId < 0) throw new Error("webm_doctype_missing");
    const absoluteDocType = docTypeId;
    const vint = readEbmlVint(header, absoluteDocType + 2);
    if (!vint || vint.value <= 0 || vint.value > 32) {
      throw new Error("webm_invalid_doctype_size");
    }
    const start = absoluteDocType + 2 + vint.width;
    const end = start + vint.value;
    if (end > header.length) throw new Error("webm_doctype_truncated");
    const docType = header.subarray(start, end).toString("ascii").toLowerCase();
    if (docType !== "webm") throw new Error("webm_doctype_mismatch");

    if (findBytes(header, [0x18, 0x53, 0x80, 0x67]) < 0) {
      throw new Error("webm_segment_missing");
    }
    if (findBytes(header, [0x15, 0x49, 0xa9, 0x66]) < 0) {
      throw new Error("webm_info_missing");
    }
    if (findBytes(header, [0x16, 0x54, 0xae, 0x6b]) < 0) {
      throw new Error("webm_tracks_missing");
    }
  } finally {
    await handle.close();
  }
}

export async function verifyVideoContainerFile(input: {
  filePath: string;
  mimeType: string;
  expectedBytes?: number;
}): Promise<VerifiedVideoContainer> {
  const fileStat = await stat(input.filePath);
  if (!fileStat.isFile() || fileStat.size <= 0) throw new Error("video_empty");
  if (
    Number.isSafeInteger(input.expectedBytes) &&
    Number(input.expectedBytes) > 0 &&
    fileStat.size !== input.expectedBytes
  ) {
    throw new Error("video_size_mismatch");
  }

  const mimeType = input.mimeType.split(";", 1)[0]?.trim().toLowerCase();
  let format: VerifiedVideoContainer["format"];
  let container: VerifiedVideoContainer["container"];
  let majorBrand: string | undefined;

  if (mimeType === "video/mp4") {
    majorBrand = await verifyMp4Structure(input.filePath, fileStat.size);
    format = "mp4";
    container = "iso-bmff";
  } else if (mimeType === "video/webm") {
    await verifyWebmStructure(input.filePath, fileStat.size);
    format = "webm";
    container = "webm";
  } else {
    throw new Error("video_mime_unsupported");
  }

  return {
    size: fileStat.size,
    sha256: await sha256File(input.filePath),
    format,
    container,
    ...(majorBrand ? { majorBrand } : {}),
  };
}
