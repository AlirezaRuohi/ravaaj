import { randomUUID } from "node:crypto";
import { del, get, put } from "@vercel/blob";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { requirePrivateBlobCommandOptions } from "@/lib/media/blob-config";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { TICKET_FILE_LIMIT, type TicketAttachment } from "./ticket-files";

const entity = "supportTicketAttachments";
const MAX_FORM_BYTES = TICKET_FILE_LIMIT + 32 * 1024;
const FILE_TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "application/pdf": "pdf" };
type StoredAttachment = { ticketId: string; path: string; name: string; size: number; mime: string };
type Failure = { ok: false; status: number; error: string };

export async function readTicketPayload(request: Request, fields: readonly string[]) {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("multipart/form-data;")) {
    const r = await readBoundedJsonObject(request, 24 * 1024);
    if (!r.ok) return r;
    if (Object.keys(r.value).some((key) => !fields.includes(key))) {
      return { ok: false as const, status: 400, message: "فرم شامل فیلد ناشناخته است." };
    }
    return { ok: true as const, fields: r.value, attachment: null };
  }
  const tooLarge = { ok: false as const, status: 413, message: "حجم فایل بیشتر از ۳ مگابایت است." };
  if (!request.body) return { ok: false as const, status: 400, message: "فرم ارسالی معتبر نیست." };
  if (Number(request.headers.get("content-length")) > MAX_FORM_BYTES) return tooLarge;
  let bytes = 0;
  try {
    const limited = request.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        bytes += chunk.byteLength;
        if (bytes > MAX_FORM_BYTES) throw new RangeError("ticket-form-limit");
        controller.enqueue(chunk);
      },
    }));
    const form = await new Response(limited, { headers: { "Content-Type": contentType } }).formData();
    const values: Record<string, string> = {};
    let attachment: File | null = null;
    for (const [key, value] of form.entries()) {
      if (key === "attachment" && !attachment && value instanceof File) attachment = value;
      else if (fields.includes(key) && typeof value === "string" && !Object.hasOwn(values, key)) values[key] = value;
      else return { ok: false as const, status: 400, message: "فیلد تکراری یا نامعتبر در فرم ارسال شده است." };
    }
    return { ok: true as const, fields: values, attachment };
  } catch {
    return bytes > MAX_FORM_BYTES ? tooLarge : { ok: false as const, status: 400, message: "فرم ارسالی معتبر نیست." };
  }
}

function validFile(bytes: Buffer, mime: string) {
  if (mime === "image/png") return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mime === "image/jpeg") return bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255]));
  if (mime === "image/webp") return bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
  return mime === "application/pdf" && bytes.toString("ascii", 0, 5) === "%PDF-";
}

export async function withTicketAttachment<T extends { ok: boolean }>(
  ticketId: string, messageId: string, file: File | null, write: (stored: StoredAttachment | null) => Promise<T>,
): Promise<T | Failure> {
  if (!file) return write(null);
  const ext = FILE_TYPES[file.type];
  if (!ext || file.size === 0 || file.size > TICKET_FILE_LIMIT) {
    return { ok: false, status: 400, error: "فایل باید JPG، PNG، WEBP یا PDF و حداکثر ۳ مگابایت باشد." };
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  if (!validFile(bytes, file.type)) {
    return { ok: false, status: 400, error: "محتوای فایل با فرمت اعلام‌شده سازگار نیست." };
  }
  const path = `support-attachments/${ticketId}/${randomUUID()}.${ext}`;
  const name = file.name.replace(/[\\/\u0000-\u001f\u007f]/g, "").trim().slice(0, 120) || `attachment.${ext}`;
  let uploaded = false;
  try {
    await put(path, bytes, { ...requirePrivateBlobCommandOptions(), access: "private", contentType: file.type, addRandomSuffix: false });
    uploaded = true;
    const result = await write({ ticketId, path, name, size: file.size, mime: file.type });
    if (!result.ok) await discardAttachment(path);
    return result;
  } catch {
    if (uploaded) {
      const row = await prisma.adminRecord.findUnique({ where: { entity_recordId: { entity, recordId: messageId } } }).catch(() => undefined);
      if (row === null) await discardAttachment(path);
    }
    return { ok: false, status: 503, error: "ثبت پیام یا آپلود فایل کامل نشد. دوباره تلاش کن." };
  }
}

async function discardAttachment(path: string) {
  try { await del(path, requirePrivateBlobCommandOptions()); }
  catch { console.warn("Support attachment cleanup failed"); }
}

export async function saveTicketAttachment(tx: Prisma.TransactionClient, messageId: string, stored: StoredAttachment | null) {
  if (stored) await tx.adminRecord.create({ data: { entity, recordId: messageId, data: stored } });
}

function readStored(data: unknown, ticketId: string): StoredAttachment | null {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const entry = data as Record<string, unknown>;
  if (entry.ticketId !== ticketId || typeof entry.path !== "string" || !entry.path.startsWith(`support-attachments/${ticketId}/`)
    || typeof entry.name !== "string" || typeof entry.size !== "number" || typeof entry.mime !== "string" || !FILE_TYPES[entry.mime]) return null;
  return { ticketId, path: entry.path, name: entry.name, size: entry.size, mime: entry.mime };
}

export function ticketAttachmentView(messageId: string, stored: StoredAttachment): TicketAttachment {
  return { name: stored.name, size: stored.size, href: `/api/me/support/${encodeURIComponent(stored.ticketId)}?attachment=${encodeURIComponent(messageId)}` };
}

export async function loadTicketAttachments(ticketId: string, messageIds: string[]) {
  const rows = await prisma.adminRecord.findMany({ where: { entity, recordId: { in: messageIds } }, select: { recordId: true, data: true } });
  const attachments = new Map<string, TicketAttachment>();
  for (const row of rows) {
    const stored = readStored(row.data, ticketId);
    if (stored) attachments.set(row.recordId, ticketAttachmentView(row.recordId, stored));
  }
  return attachments;
}

export async function downloadTicketAttachment(ticketId: string, messageId: string) {
  const row = await prisma.adminRecord.findUnique({ where: { entity_recordId: { entity, recordId: messageId } } });
  const stored = readStored(row?.data, ticketId);
  if (!stored) return new Response(null, { status: 404 });
  try {
    const blob = await get(stored.path, { ...requirePrivateBlobCommandOptions(), access: "private" });
    if (!blob || blob.statusCode !== 200 || !blob.stream) return new Response(null, { status: 404 });
    return new Response(blob.stream, { headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="attachment"; filename*=UTF-8''${encodeURIComponent(stored.name).replaceAll("'", "%27")}`,
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    } });
  } catch {
    return new Response(null, { status: 503 });
  }
}
