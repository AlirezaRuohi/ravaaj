import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { verifyVideoContainerFile } from "@/lib/media/video-container";

function mp4Box(type: string, payload = Buffer.alloc(0)) {
  const box = Buffer.alloc(8 + payload.length);
  box.writeUInt32BE(box.length, 0);
  box.write(type, 4, 4, "latin1");
  payload.copy(box, 8);
  return box;
}

test("Vercel video verifier accepts a structurally valid MP4 container", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "rawag-video-test-"));
  const filePath = path.join(dir, "sample.mp4");
  try {
    const ftyp = mp4Box("ftyp", Buffer.from("isom\u0000\u0000\u0000\u0000isom"));
    const moov = mp4Box("moov");
    const mdat = mp4Box("mdat", Buffer.from([1, 2, 3, 4]));
    const data = Buffer.concat([ftyp, moov, mdat]);
    await writeFile(filePath, data);

    const verified = await verifyVideoContainerFile({
      filePath,
      mimeType: "video/mp4",
      expectedBytes: data.length,
    });
    assert.equal(verified.format, "mp4");
    assert.equal(verified.container, "iso-bmff");
    assert.equal(verified.majorBrand, "isom");
    assert.match(verified.sha256, /^[a-f0-9]{64}$/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("Vercel video verifier accepts a WebM EBML header with required sections", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "rawag-video-test-"));
  const filePath = path.join(dir, "sample.webm");
  try {
    const data = Buffer.concat([
      Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f]),
      Buffer.from([0x42, 0x82, 0x84]),
      Buffer.from("webm"),
      Buffer.from([0x18, 0x53, 0x80, 0x67, 0xff]),
      Buffer.from([0x15, 0x49, 0xa9, 0x66, 0x80]),
      Buffer.from([0x16, 0x54, 0xae, 0x6b, 0x80]),
      Buffer.alloc(32),
    ]);
    await writeFile(filePath, data);

    const verified = await verifyVideoContainerFile({
      filePath,
      mimeType: "video/webm",
      expectedBytes: data.length,
    });
    assert.equal(verified.format, "webm");
    assert.equal(verified.container, "webm");
    assert.match(verified.sha256, /^[a-f0-9]{64}$/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("Vercel video verifier rejects MIME/container mismatches", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "rawag-video-test-"));
  const filePath = path.join(dir, "fake.mp4");
  try {
    const data = Buffer.from("not-a-real-video");
    await writeFile(filePath, data);
    await assert.rejects(
      verifyVideoContainerFile({
        filePath,
        mimeType: "video/mp4",
        expectedBytes: data.length,
      }),
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
