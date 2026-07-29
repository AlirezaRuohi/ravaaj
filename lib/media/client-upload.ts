"use client";

import { uploadPresigned } from "@vercel/blob/client";
import {
  incomingPathnameFor,
  mediaUploadPolicyError,
  policyForMime,
} from "@/lib/media/upload-policy";

function jsonResponse(data: unknown, status: number) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

function value(form: FormData, ...keys: string[]) {
  for (const key of keys) {
    const item = form.get(key);
    if (typeof item === "string" && item.trim()) return item.trim();
  }
  return "";
}

function uploadDeviceId() {
  const storageKey = "rawag-upload-device-id";
  try {
    const current = window.localStorage.getItem(storageKey);
    if (current) return current;
    const created = crypto.randomUUID();
    window.localStorage.setItem(storageKey, created);
    return created;
  } catch {
    return crypto.randomUUID();
  }
}

async function abortUpload(sessionId: string) {
  await fetch("/api/upload/abort", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId }),
  }).catch(() => undefined);
}

async function finalizeUpload(sessionId: string, deviceId: string) {
  let response: Response | null = null;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    response = await fetch("/api/upload/finalize", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        "x-upload-device-id": deviceId,
      },
      body: JSON.stringify({ sessionId }),
    });
    if (response.ok || (response.status !== 409 && response.status < 500)) {
      return response;
    }
    const retryAfter = Number(response.headers.get("Retry-After"));
    const delayMs = Number.isFinite(retryAfter) && retryAfter > 0
      ? Math.min(5_000, retryAfter * 1_000)
      : 600 * (attempt + 1);
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  return response ?? jsonResponse(
    { ok: false, message: "تکمیل آپلود پس از چند تلاش ناموفق بود." },
    503,
  );
}

export async function uploadManagedMedia(form: FormData): Promise<Response> {
  const file = form.get("file");
  if (!(file instanceof File)) {
    return jsonResponse({ ok: false, message: "فایلی ارسال نشد." }, 400);
  }

  // Local development can keep using the server route without requiring two
  // Blob stores. Production never uses this path, avoiding the 4.5 MB Function
  // request-body limit and the old public-before-validation flow.
  if (process.env.NODE_ENV !== "production") {
    return fetch("/api/upload", {
      method: "POST",
      credentials: "include",
      body: form,
    });
  }

  const requestedKind = value(form, "kind");
  const policyError = mediaUploadPolicyError({
    mimeType: file.type,
    bytes: file.size,
    kind: requestedKind,
    production: false,
  });
  if (policyError) {
    return jsonResponse({ ok: false, message: policyError }, 400);
  }
  const policy = policyForMime(file.type);
  if (!policy) {
    return jsonResponse({ ok: false, message: "فرمت فایل مجاز نیست." }, 400);
  }

  const sessionId = crypto.randomUUID();
  const pathname = incomingPathnameFor(sessionId, policy);
  const deviceId = uploadDeviceId();
  const clientPayload = JSON.stringify({
    sessionId,
    expectedBytes: file.size,
    mimeType: file.type,
    originalName: file.name,
    kind: requestedKind || policy.kind,
    metadata: {
      kind: policy.kind,
      usage: value(form, "usage", "usageContext"),
      entityType: value(form, "entityType", "ownerType") || "user",
      entityId: value(form, "entityId", "ownerId") || "self",
      title: value(form, "title"),
      altText: value(form, "altText"),
      caption: value(form, "caption"),
      tags: value(form, "tags"),
    },
  });

  try {
    await uploadPresigned(pathname, file, {
      access: "private",
      handleUploadUrl: "/api/upload/client",
      clientPayload,
      contentType: file.type,
      multipart: file.size >= 8 * 1024 * 1024,
      headers: { "x-upload-device-id": deviceId },
    });

    const finalized = await finalizeUpload(sessionId, deviceId);
    if (!finalized.ok && finalized.status !== 409 && finalized.status < 500) {
      await abortUpload(sessionId);
    }
    return finalized;
  } catch (error) {
    await abortUpload(sessionId);
    const message =
      error instanceof Error && error.message
        ? error.message
        : "آپلود مستقیم به فضای قرنطینه ناموفق بود.";
    return jsonResponse({ ok: false, message }, 500);
  }
}
