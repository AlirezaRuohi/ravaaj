import { scheduleSecurityActivity } from "@/lib/observability/security-activity";
import { NextResponse } from "next/server";
import { del, put } from "@vercel/blob";
import crypto from "node:crypto";
import { prisma } from "@/lib/db/prisma";
import { isUniqueSubmissionError, readSubmissionReceipt, submissionReplay } from "@/lib/http/submission-idempotency";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { sendServiceNotification, serviceNotificationOutboxEnabled, SERVICE_NOTIFICATION_JOB } from "@/lib/services/notification-outbox";
import { requirePrivateBlobCommandOptions } from "@/lib/media/blob-config";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { isValidTextInput } from "@/lib/validation/input-validation";
import { automaticSlotFromId, SERVICE_AUTOMATIC_SLOT_PREFIX, SERVICE_BOOKING_HORIZON_MS } from "@/lib/services/availability";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const services: Record<string, string> = {
  other: "نیاز به راهنمایی", design: "طراحی و برندینگ",
  marketing: "دیجیتال مارکتینگ و رشد",
  development: "برنامه‌نویسی و توسعه محصول",
  finance: "مالی، مالیاتی و منابع انسانی",
  legal: "مجوزها، ثبت و مالکیت فکری",
  consulting: "مشاوره کسب‌وکار و تجاری‌سازی",
  support: "عملیات و پشتیبانی کسب‌وکار",
  investment: "سرمایه‌گذاری و شتاب‌دهی",
  knowledge: "دانش‌بنیان، استانداردها و حمایت‌ها",
};
const mimeExtensions: Record<string, string[]> = {
  "application/pdf": [".pdf"],
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/webp": [".webp"],
};
const reject = (message: string, status = 400) => NextResponse.json({ message }, { status });

function signature(bytes: Uint8Array, mime: string) {
  if (mime === "application/pdf") return bytes.length >= 5 && String.fromCharCode(...bytes.subarray(0, 5)) === "%PDF-";
  if (mime === "image/png") return bytes.length >= 8 && [137,80,78,71,13,10,26,10].every((v, i) => bytes[i] === v);
  if (mime === "image/jpeg") return bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (mime === "image/webp") return bytes.length >= 12 && String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF" && String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP";
  return false;
}

export async function POST(request: Request) {
  const limit = await consumeRateLimit({
    namespace: "service-intake", identifier: getClientIp(request), limit: 5, windowSeconds: 3600,
  });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  if (Number(request.headers.get("content-length") || 0) > 4 * 1024 * 1024) return reject("حجم درخواست بیشتر از حد مجاز است.", 413);
  if (!request.headers.get("content-type")?.startsWith("multipart/form-data")) return reject("فرم ارسالی معتبر نیست.");
  let form: FormData;
  try { form = await request.formData(); } catch { return reject("فرم ارسالی معتبر نیست."); }
  const serviceId = String(form.get("serviceId") ?? "").trim();
  const subcategory = String(form.get("subcategory") ?? "").trim();
  const name = String(form.get("name") ?? "").trim();
  const contact = String(form.get("contact") ?? "").trim();
  const description = String(form.get("description") ?? "").trim();
  const slotId = String(form.get("slotId") ?? "").trim();
  const attachmentItems = form.getAll("attachment");
  if (!Object.hasOwn(services, serviceId)) return reject("دسته خدمات معتبر نیست.");
  if (subcategory.length > 120) return reject("زیرگروه خدمات معتبر نیست.");
  if (!isValidTextInput(name, { min: 2, max: 120 })
    || !isValidTextInput(contact, { min: 3, max: 160 })
    || !isValidTextInput(description, { min: 5, max: 3500, multiline: true }))
    return reject("اطلاعات درخواست ناقص یا نامعتبر است.");
  if (attachmentItems.length > 1 || (attachmentItems[0] && !(attachmentItems[0] instanceof File)))
    return reject("در هر درخواست فقط یک فایل معتبر قابل ارسال است.");
  const attachment = attachmentItems[0] instanceof File ? attachmentItems[0] : null;
  let bytes: Uint8Array | null = null;
  let cleanName: string | null = null;
  let extension = "";
  if (attachment) {
    cleanName = attachment.name.replace(/[\\/\u0000-\u001f\u007f]/g, "").trim().slice(0, 120);
    extension = mimeExtensions[attachment.type]?.find((ext) => cleanName!.toLowerCase().endsWith(ext)) ?? "";
    if (!extension || !attachment.size || attachment.size > 3 * 1024 * 1024)
      return reject("فایل باید PDF، JPG، PNG یا WEBP و حداکثر ۳ مگابایت باشد.");
    bytes = new Uint8Array(await attachment.arrayBuffer());
    if (bytes.byteLength !== attachment.size || !signature(bytes, attachment.type)) return reject("فرمت واقعی فایل معتبر نیست.");
  }
  const parsedReceipt = readSubmissionReceipt(request, ["service-request"], [
    serviceId, subcategory, name, contact, description, slotId, cleanName,
    attachment?.type ?? null, bytes ? crypto.createHash("sha256").update(bytes).digest("hex") : null,
  ]);
  if (parsedReceipt.error) return parsedReceipt.error;
  const receipt = parsedReceipt.receipt;
  const saved = (trackingId: string, status: number) =>
    NextResponse.json({ ok: true, trackingId }, { status, headers: { "Cache-Control": "no-store" } });
  const replay = async () => {
    if (!receipt) return null;
    const row = await prisma.serviceRequest.findUnique({
      where: { submissionKey: receipt.submissionKey },
      select: { id: true, submissionPayloadHash: true },
    });
    return row ? submissionReplay(receipt, row, (value) => saved(value.id, 200)) : null;
  };
  try {
    const previous = await replay();
    if (previous) return previous;
  } catch (error) {
    if (!isDatabaseSchemaDriftError(error)) throw error;
    return reject("ثبت درخواست موقتاً در دسترس نیست. دوباره تلاش کن.", 503);
  }
  const isAutomaticSlot = slotId.startsWith(SERVICE_AUTOMATIC_SLOT_PREFIX);
  if (slotId && !(isAutomaticSlot
    ? automaticSlotFromId(slotId) !== null
    : /^c[a-z0-9]{20,40}$/.test(slotId))) return reject("زمان انتخابی معتبر نیست.");
  const id = "SV-" + Date.now() + "-" + crypto.randomBytes(3).toString("hex").toUpperCase();
  let uploadedPath: string | null = null;
  let selectedStartsAt: Date | null = null;
  const useOutbox = serviceNotificationOutboxEnabled();
  try {
    if (bytes && attachment) {
      const blob = await put("service-attachments/" + id + "/" + crypto.randomUUID() + extension, Buffer.from(bytes), {
        access: "private", contentType: attachment.type, addRandomSuffix: false, ...requirePrivateBlobCommandOptions(),
      });
      uploadedPath = blob.pathname;
    }
    await prisma.$transaction(async (tx) => {
      const automatic = isAutomaticSlot ? automaticSlotFromId(slotId) : null;
      if (isAutomaticSlot && !automatic) throw new Error("SLOT_UNAVAILABLE");

      if (automatic) {
        // Admin-defined slots always take priority. Never accept virtual slots
        // once the admin has configured a future schedule, even from an old tab.
        const now = new Date();
        const manual = await tx.serviceConsultationSlot.findFirst({
          where: {
            id: { not: { startsWith: SERVICE_AUTOMATIC_SLOT_PREFIX } },
            startsAt: { gte: now, lte: new Date(now.getTime() + SERVICE_BOOKING_HORIZON_MS) },
          },
          select: { id: true },
        });
        if (manual) throw new Error("SLOT_UNAVAILABLE");
      }

      const existing = slotId ? await tx.serviceConsultationSlot.findUnique({
        where: { id: slotId },
        select: { startsAt: true, endsAt: true },
      }) : null;
      if (slotId && !automatic && !existing) throw new Error("SLOT_UNAVAILABLE");
      if (automatic && existing &&
        (existing.startsAt.getTime() !== automatic.startsAt.getTime() ||
         existing.endsAt.getTime() !== automatic.endsAt.getTime())) {
        throw new Error("SLOT_UNAVAILABLE");
      }

      const preferred = automatic ?? existing;
      selectedStartsAt = preferred?.startsAt ?? null;
      await tx.serviceRequest.create({
        data: {
          ...receipt,
          id, serviceId, serviceName: services[serviceId], subcategory: subcategory || null,
          name, contact, description, status: "new",
          attachmentPath: uploadedPath, attachmentName: cleanName,
          attachmentMime: attachment?.type ?? null, attachmentBytes: attachment?.size ?? null,
          preferredStartsAt: preferred?.startsAt ?? null, preferredEndsAt: preferred?.endsAt ?? null,
        },
      });
      if (useOutbox) {
        await tx.backgroundJob.create({ data: {
          type: SERVICE_NOTIFICATION_JOB, dedupeKey: `service-email:${id}`, payload: { requestId: id }, priority: 140, maxAttempts: 6,
        } });
      }
      if (slotId) {
        if (automatic && !existing) {
          // Only the chosen automatic slot is persisted; a unique start time/id
          // and the exclusion constraint prevent concurrent double booking.
          await tx.serviceConsultationSlot.create({
            data: {
              id: automatic.id, localDay: automatic.day, localTime: automatic.time,
              startsAt: automatic.startsAt, endsAt: automatic.endsAt,
              active: true, requestId: id,
            },
          });
        } else {
          const result = await tx.serviceConsultationSlot.updateMany({
            where: {
              id: slotId, requestId: null, active: true,
              startsAt: { gte: new Date(Date.now() + 2 * 60 * 60 * 1000) },
            },
            data: { requestId: id },
          });
          if (result.count !== 1) throw new Error("SLOT_UNAVAILABLE");
        }
      }
    });
  } catch (error) {
    if (uploadedPath) await del(uploadedPath, { ...requirePrivateBlobCommandOptions() }).catch(() => undefined);
    if (receipt && isUniqueSubmissionError(error)) {
      const concurrent = await replay();
      if (concurrent) return concurrent;
    }
    if (isDatabaseSchemaDriftError(error)) return reject("ثبت درخواست موقتاً در دسترس نیست. دوباره تلاش کن.", 503);
    const prismaCode = error && typeof error === "object" && "code" in error ? String(error.code) : "";
    if ((error instanceof Error && error.message === "SLOT_UNAVAILABLE")
      || ["P2002", "P2004", "P2010"].includes(prismaCode)) {
      return reject("این زمان دیگر قابل انتخاب نیست؛ زمان دیگری انتخاب کن.", 409);
    }
    console.error("Service request persistence failed", error);
    return reject("ثبت درخواست انجام نشد. لطفاً دوباره تلاش کن.", 503);
  }

  if (!useOutbox) {
    await sendServiceNotification({
      id, name, contact, serviceName: services[serviceId], subcategory, description,
      preferredStartsAt: selectedStartsAt, attachmentPath: uploadedPath,
    }).catch((error) => console.error("Service notification failed", error));
  }
  scheduleSecurityActivity(request, "service_requested", { target: id, status: 201 });
  return saved(id, 201);
}
