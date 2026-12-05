import { scheduleSecurityActivity } from "@/lib/observability/security-activity";
import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isValidTextInput } from "@/lib/validation/input-validation";
import crypto from "crypto";
import { del, put } from "@vercel/blob";
import { prisma } from "@/lib/db/prisma";
import { getCurrentUser } from "@/lib/auth/session";
import { sendContactNotification } from "@/lib/communications/email";
import { requirePrivateBlobCommandOptions } from "@/lib/media/blob-config";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_BYTES = 3 * 1024 * 1024;
const MAX_REQUEST_BYTES = 4 * 1024 * 1024;
const mimeExtensions: Record<string, string[]> = {
  "application/pdf": [".pdf"],
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/webp": [".webp"],
};

function safeAttachmentName(name: string) {
  return name.replace(/[\\/\u0000-\u001f\u007f]/g, "").trim().slice(0, 120);
}

function validContentSignature(bytes: Uint8Array, mime: string) {
  if (mime === "application/pdf") return bytes.length >= 5 && String.fromCharCode(...bytes.subarray(0, 5)) === "%PDF-";
  if (mime === "image/png") return bytes.length >= 8 && [137,80,78,71,13,10,26,10].every((v, i) => bytes[i] === v);
  if (mime === "image/jpeg") return bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (mime === "image/webp") return bytes.length >= 12 && String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF" && String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP";
  return false;
}

function invalid(message: string, status = 400) {
  return NextResponse.json({ message }, { status });
}

export async function POST(req: Request) {
  const limit = await consumeRateLimit({
    namespace: "contact",
    identifier: getClientIp(req),
    limit: 5,
    windowSeconds: 60 * 60,
  });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const contentLength = Number(req.headers.get("content-length") || 0);
  if (contentLength > MAX_REQUEST_BYTES) return invalid("حجم درخواست بیشتر از حد مجاز است.", 413);

  const isMultipart = req.headers.get("content-type")?.toLowerCase().startsWith("multipart/form-data");
  let body: Record<string, unknown>;
  let attachment: File | null = null;
  if (isMultipart) {
    let form: FormData;
    try { form = await req.formData(); }
    catch { return invalid("فرم ارسالی معتبر نیست."); }
    const attachments = form.getAll("attachment");
    if (attachments.length > 1) return invalid("در هر پیام فقط یک فایل قابل ارسال است.");
    const candidate = attachments[0];
    if (candidate && !(candidate instanceof File)) return invalid("فایل پیوست معتبر نیست.");
    attachment = candidate instanceof File ? candidate : null;
    body = Object.fromEntries(["name", "contact", "subject", "message"].map((key) => [key, form.get(key)]));
  } else {
    const result = await readBoundedJsonObject(req, 16 * 1024);
    if (!result.ok) return invalid(result.message, result.status);
    body = result.value;
  }
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const contact = typeof body.contact === "string" ? body.contact.trim() : "";
  const subject = typeof body.subject === "string" ? body.subject.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (!isValidTextInput(name, { min: 2, max: 120 })
    || !isValidTextInput(contact, { min: 3, max: 160 })
    || !isValidTextInput(subject, { min: 2, max: 60 })
    || !isValidTextInput(message, { min: 5, max: 4000, multiline: true })) {
    return invalid("نام، راه ارتباطی، موضوع یا متن پیام معتبر نیست یا از حد مجاز بیشتر است.");
  }

  let content: Uint8Array | null = null;
  let fileName = "";
  let fileExtension = "";
  if (attachment) {
    fileName = safeAttachmentName(attachment.name);
    const extensions = mimeExtensions[attachment.type];
    fileExtension = extensions?.find((ext) => fileName.toLowerCase().endsWith(ext)) ?? "";
    if (!fileExtension || !attachment.size || attachment.size > MAX_FILE_BYTES)
      return invalid("فایل باید PDF، JPG، PNG یا WEBP و حداکثر ۳ مگابایت باشد.");
    content = new Uint8Array(await attachment.arrayBuffer());
    if (content.byteLength !== attachment.size || !validContentSignature(content, attachment.type))
      return invalid("محتوای فایل با فرمت اعلام‌شده سازگار نیست.");
  }

  const user = await getCurrentUser();
  const id = `CT-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  let uploadedPath: string | null = null;
  try {
    let storedMessage = message;
    if (content && attachment) {
      const auth = requirePrivateBlobCommandOptions();
      const path = `contact-attachments/${id}/${crypto.randomUUID()}${fileExtension}`;
      const blob = await put(path, Buffer.from(content), {
        access: "private",
        contentType: attachment.type,
        addRandomSuffix: false,
        ...auth,
      });
      uploadedPath = blob.pathname;
      // Keeping attachment metadata with the contact message avoids applying a
      // schema migration to any shared preview database.
      const nameEncoded = Buffer.from(fileName, "utf8").toString("base64url");
      storedMessage += `\n\nفایل پیوست: ${fileName}\nدریافت امن برای پشتیبانی: /api/admin/contact-files/${id}\n[contact-attachment-v1|${blob.pathname}|${nameEncoded}|${attachment.type}|${attachment.size}]`;
    }
    await prisma.contactMessage.create({
      data: {
        id, name, contact, subject, message: storedMessage,
        userId: user?.id ?? null, status: "new", riskLevel: "low",
      },
    });
  } catch (error) {
    console.error("Contact message persistence failed", error);
    if (uploadedPath) await del(uploadedPath, { ...requirePrivateBlobCommandOptions() }).catch(() => undefined);
    return invalid("ثبت درخواست یا آپلود فایل ناموفق بود؛ دوباره تلاش کن.", 503);
  }

  const attachmentNotice = attachment
    ? `\n\nفایل پیوست: ${fileName}\nدریافت امن (ورود ادمین لازم است): ${new URL(`/api/admin/contact-files/${id}`, req.url)}`
    : "";
  await sendContactNotification({
    trackingId: id, name, contact, subject,
    message: message + attachmentNotice,
  }).catch((error) => console.error("Contact notification failed", error));

  scheduleSecurityActivity(req, "contact_submitted", { userId: user?.id, target: id, status: 200 });
  return NextResponse.json({
    ok: true,
    trackingId: id,
    message: `پیام شما ثبت شد. کد پیگیری: ${id}`,
  });
}
