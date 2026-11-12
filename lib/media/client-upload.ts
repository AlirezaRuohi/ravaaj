"use client";

import { uploadPresigned } from "@vercel/blob/client";
import {
  incomingPathnameFor,
  mediaUploadPolicyError,
  policyForMime,
} from "@/lib/media/upload-policy";
import type { MediaUploadCapabilities } from "@/lib/media/capabilities";

export type ManagedUploadPhase =
  | "reserved"
  | "uploading"
  | "uploaded"
  | "queued"
  | "processing"
  | "completed"
  | "rejected"
  | "failed";

export type ManagedUploadProgress = {
  sessionId: string;
  phase: ManagedUploadPhase;
  loaded: number;
  total: number;
  percentage: number;
  bytesPerSecond: number;
};

export type ManagedUploadOptions = {
  signal?: AbortSignal;
  onProgress?: (progress: ManagedUploadProgress) => void;
  onStatus?: (phase: ManagedUploadPhase) => void;
};

type PendingUpload = {
  sessionId: string;
  fingerprint: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  phase: ManagedUploadPhase;
  updatedAt: string;
};

const PENDING_STORAGE_KEY = "rawag-pending-media-uploads-v2";
const activeControllers = new Map<string, AbortController>();
const retryPayloads = new Map<
  string,
  { form: FormData; options: ManagedUploadOptions }
>();
let capabilitiesCache:
  | { expiresAt: number; value: MediaUploadCapabilities }
  | undefined;

function jsonResponse(data: unknown, status: number) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

function emitUploadEvent(detail: Record<string, unknown>) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("rawag:media-upload", { detail }));
  }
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

function fingerprint(file: File) {
  return `${file.name}\u001f${file.size}\u001f${file.type}\u001f${file.lastModified}`;
}

function pendingUploads(): PendingUpload[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(PENDING_STORAGE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.slice(0, 20) : [];
  } catch {
    return [];
  }
}

function savePending(item: PendingUpload) {
  try {
    const next = [
      item,
      ...pendingUploads().filter(
        (current) =>
          current.sessionId !== item.sessionId &&
          current.fingerprint !== item.fingerprint,
      ),
    ].slice(0, 20);
    window.localStorage.setItem(PENDING_STORAGE_KEY, JSON.stringify(next));
  } catch {}
}

function removePending(sessionId: string) {
  try {
    window.localStorage.setItem(
      PENDING_STORAGE_KEY,
      JSON.stringify(
        pendingUploads().filter((item) => item.sessionId !== sessionId),
      ),
    );
  } catch {}
}

export function listPendingManagedUploads() {
  return pendingUploads();
}

async function capabilities() {
  if (capabilitiesCache && capabilitiesCache.expiresAt > Date.now()) {
    return capabilitiesCache.value;
  }
  const response = await fetch("/api/upload/capabilities", {
    credentials: "include",
    cache: "no-store",
  });
  if (!response.ok) throw new Error("دریافت قابلیت‌های آپلود ناموفق بود.");
  const value = (await response.json()) as MediaUploadCapabilities;
  capabilitiesCache = { value, expiresAt: Date.now() + 15_000 };
  return value;
}

export async function getUploadCapabilities() {
  return capabilities();
}

function updatePhase(
  pending: PendingUpload,
  phase: ManagedUploadPhase,
  options: ManagedUploadOptions,
) {
  pending.phase = phase;
  pending.updatedAt = new Date().toISOString();
  savePending(pending);
  options.onStatus?.(phase);
  emitUploadEvent({
    sessionId: pending.sessionId,
    fileName: pending.fileName,
    phase,
    percentage: phase === "completed" ? 100 : undefined,
  });
}

export async function cancelManagedMediaUpload(sessionId: string) {
  activeControllers.get(sessionId)?.abort();
  activeControllers.delete(sessionId);
  retryPayloads.delete(sessionId);
  const response = await fetch("/api/upload/abort", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId }),
  });
  if (response.ok) removePending(sessionId);
  return response;
}

export async function retryManagedMediaUpload(sessionId: string) {
  const retry = retryPayloads.get(sessionId);
  if (!retry) {
    return jsonResponse(
      {
        ok: false,
        code: "retry_unavailable",
        message: "فایل برای تلاش دوباره در این صفحه موجود نیست.",
      },
      410,
    );
  }
  return uploadManagedMedia(retry.form, retry.options);
}

async function status(sessionId: string, signal?: AbortSignal) {
  const response = await fetch(
    `/api/upload/status/${encodeURIComponent(sessionId)}`,
    {
      signal,
      credentials: "include",
      cache: "no-store",
    },
  );
  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  return { response, body };
}

function abortError() {
  return new DOMException("Upload canceled", "AbortError");
}

async function wait(ms: number, signal?: AbortSignal) {
  if (signal?.aborted) throw abortError();
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(abortError());
      },
      { once: true },
    );
  });
}

async function pollUntilTerminal(
  pending: PendingUpload,
  options: ManagedUploadOptions,
) {
  const deadline = Date.now() + 10 * 60_000;
  while (Date.now() < deadline) {
    const current = await status(pending.sessionId, options.signal);
    if (!current.response.ok) {
      if (current.response.status === 404) {
        removePending(pending.sessionId);
        return jsonResponse(
          { ok: false, code: "session_lost", message: "جلسه آپلود پیدا نشد." },
          404,
        );
      }
      if ([401, 403].includes(current.response.status) || current.body.retryable === true) {
        return jsonResponse(current.body, current.response.status);
      }
      await wait(1500, options.signal);
      continue;
    }
    const phase = String(current.body.status || "queued") as ManagedUploadPhase;
    updatePhase(pending, phase, options);
    if (phase === "completed") {
      removePending(pending.sessionId);
      return jsonResponse(current.body, 200);
    }
    if (phase === "rejected" || phase === "failed") {
      removePending(pending.sessionId);
      return jsonResponse(
        {
          ok: false,
          code: current.body.code ?? phase,
          message:
            current.body.message ??
            (phase === "rejected"
              ? "فایل با سیاست امنیتی سازگار نبود."
              : "پردازش فایل ناموفق بود."),
        },
        422,
      );
    }
    await wait(phase === "processing" ? 1500 : 2000, options.signal);
  }
  return jsonResponse(
    {
      ok: false,
      code: "processing_timeout",
      message: "پردازش هنوز ادامه دارد؛ وضعیت آپلود حفظ شده و بعداً قابل پیگیری است.",
      sessionId: pending.sessionId,
    },
    202,
  );
}

async function finalizeUpload(
  pending: PendingUpload,
  deviceId: string,
  options: ManagedUploadOptions,
) {
  let response: Response | null = null;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (options.signal?.aborted) throw abortError();
    response = await fetch("/api/upload/finalize", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        "x-upload-device-id": deviceId,
      },
      body: JSON.stringify({ sessionId: pending.sessionId }),
      signal: options.signal,
    });
    if (response.ok) {
      if (response.status === 202) {
        updatePhase(pending, "queued", options);
        return pollUntilTerminal(pending, options);
      }
      updatePhase(pending, "completed", options);
      removePending(pending.sessionId);
      return response;
    }
    if (response.status !== 409 && response.status < 500) return response;
    const retryAfter = Number(response.headers.get("Retry-After"));
    await wait(
      Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(5000, retryAfter * 1000)
        : 600 * (attempt + 1),
      options.signal,
    );
  }
  return (
    response ??
    jsonResponse(
      { ok: false, code: "network", message: "تکمیل آپلود پس از چند تلاش ناموفق بود." },
      503,
    )
  );
}

function uploadSupabaseSignedUrl(
  signedUrl: string,
  file: File,
  signal: AbortSignal,
  onProgress: (loaded: number, total: number) => void,
) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let settled = false;
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      signal.removeEventListener("abort", abort);
      if (error) reject(error);
      else resolve();
    };
    const abort = () => xhr.abort();

    xhr.open("PUT", signedUrl, true);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.setRequestHeader("x-upsert", "false");
    const supabaseApiKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (supabaseApiKey) {
      xhr.setRequestHeader("apikey", supabaseApiKey);
      xhr.setRequestHeader("Authorization", `Bearer ${supabaseApiKey}`);
    }
    xhr.upload.addEventListener("progress", (event) => {
      onProgress(event.loaded, event.lengthComputable ? event.total : file.size);
    });
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) finish();
      else finish(new Error(`Supabase Storage upload failed (${xhr.status}).`));
    };
    xhr.onerror = () => finish(new Error("Supabase Storage upload network error."));
    xhr.onabort = () => finish(new DOMException("Upload aborted", "AbortError"));
    if (signal.aborted) {
      xhr.abort();
      return;
    }
    signal.addEventListener("abort", abort, { once: true });
    xhr.send(file);
  });
}

export async function uploadManagedMedia(
  form: FormData,
  options: ManagedUploadOptions = {},
): Promise<Response> {
  const file = form.get("file");
  if (!(file instanceof File)) {
    return jsonResponse({ ok: false, code: "invalid_file", message: "فایلی ارسال نشد." }, 400);
  }

  let serverCapabilities: MediaUploadCapabilities;
  try {
    serverCapabilities = await capabilities();
  } catch (error) {
    return jsonResponse(
      {
        ok: false,
        code: "capabilities_unavailable",
        message: error instanceof Error ? error.message : "سرویس آپلود در دسترس نیست.",
      },
      503,
    );
  }
  const requestedKind = value(form, "kind");
  const policy = policyForMime(file.type);
  if (
    !serverCapabilities.uploads ||
    (policy?.kind === "image" && !serverCapabilities.images) ||
    (policy?.kind === "video" && !serverCapabilities.videos)
  ) {
    return jsonResponse(
      {
        ok: false,
        code: "capability_disabled",
        message:
          policy?.kind === "video"
            ? "آپلود ویدیو فعلاً فعال نیست."
            : serverCapabilities.reason ?? "آپلود رسانه فعلاً فعال نیست.",
      },
      503,
    );
  }

  if (process.env.NODE_ENV !== "production") {
    options.onStatus?.("uploading");
    const response = await fetch("/api/upload", {
      method: "POST",
      credentials: "include",
      body: form,
      signal: options.signal,
    });
    options.onStatus?.(response.ok ? "completed" : "failed");
    return response;
  }

  const policyError = mediaUploadPolicyError({
    mimeType: file.type,
    bytes: file.size,
    kind: requestedKind,
    usage: value(form, "usage", "usageContext"),
    production: true,
    videoEnabled: serverCapabilities.videos,
  });
  if (policyError) {
    return jsonResponse({ ok: false, code: "policy", message: policyError }, 400);
  }
  if (!policy) {
    return jsonResponse({ ok: false, code: "mime", message: "فرمت فایل مجاز نیست." }, 400);
  }

  const fileFingerprint = fingerprint(file);
  const previous = pendingUploads().find(
    (item) => item.fingerprint === fileFingerprint,
  );
  const sessionId = previous?.sessionId ?? crypto.randomUUID();
  const pending: PendingUpload = previous ?? {
    sessionId,
    fingerprint: fileFingerprint,
    fileName: file.name,
    fileSize: file.size,
    mimeType: file.type,
    phase: "reserved",
    updatedAt: new Date().toISOString(),
  };
  savePending(pending);
  options.onStatus?.(pending.phase);
  const controller = new AbortController();
  activeControllers.set(sessionId, controller);
  retryPayloads.set(sessionId, { form, options });
  const signal = options.signal
    ? AbortSignal.any([options.signal, controller.signal])
    : controller.signal;
  const effectiveOptions = { ...options, signal };

  try {
    if (previous) {
      const current = await status(sessionId, signal);
      if (current.response.ok) {
        const phase = String(current.body.status || previous.phase) as ManagedUploadPhase;
        updatePhase(pending, phase, options);
        if (phase === "completed") {
          removePending(sessionId);
          retryPayloads.delete(sessionId);
          return jsonResponse(current.body, 200);
        }
        if (["uploaded", "queued", "processing", "uploading"].includes(phase)) {
          const finalized = await finalizeUpload(
            pending,
            uploadDeviceId(),
            effectiveOptions,
          );
          const canRetryMissingIncomingObject =
            phase === "uploading" &&
            finalized.status === 409 &&
            String(finalized.body?.code ?? "") === "upload_not_visible";
          if (!canRetryMissingIncomingObject) {
            if (finalized.ok && finalized.status !== 202) {
              activeControllers.delete(sessionId);
              retryPayloads.delete(sessionId);
            }
            return finalized;
          }
        }
        if (["rejected", "failed"].includes(phase)) {
          removePending(sessionId);
          return jsonResponse(
            {
              ok: false,
              code: current.body.code ?? phase,
              message: current.body.message ?? "آپلود قبلی قابل ادامه نیست.",
            },
            422,
          );
        }
      } else if (current.response.status !== 404) {
        return jsonResponse(
          {
            ok: false,
            code: "status_unavailable",
            message: "وضعیت آپلود قبلی قابل بررسی نیست.",
            retryable: true,
            ...current.body,
          },
          current.response.status,
        );
      }
    }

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

    updatePhase(pending, "uploading", effectiveOptions);
    const startedAt = performance.now();
    const reportProgress = (loaded: number, total: number) => {
      const elapsed = Math.max(0.25, (performance.now() - startedAt) / 1000);
      const progress = {
        sessionId,
        phase: "uploading",
        loaded,
        total,
        percentage: total > 0 ? Math.round((loaded / total) * 100) : 0,
        bytesPerSecond: Math.round(loaded / elapsed),
      } satisfies ManagedUploadProgress;
      effectiveOptions.onProgress?.(progress);
      emitUploadEvent({ ...progress, fileName: file.name });
    };

    if (serverCapabilities.storageProvider === "supabase-storage") {
      const signedResponse = await fetch("/api/upload/client", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "x-upload-device-id": deviceId,
        },
        body: JSON.stringify({
          type: "supabase.generate-signed-upload-url",
          pathname,
          clientPayload,
        }),
        signal,
      });
      const signedBody = (await signedResponse.json().catch(() => ({}))) as {
        signedUrl?: unknown;
        error?: unknown;
      };
      if (!signedResponse.ok || typeof signedBody.signedUrl !== "string") {
        throw new Error(
          typeof signedBody.error === "string"
            ? signedBody.error
            : "صدور لینک امن آپلود ناموفق بود.",
        );
      }
      await uploadSupabaseSignedUrl(
        signedBody.signedUrl,
        file,
        signal,
        reportProgress,
      );
    } else {
      await uploadPresigned(pathname, file, {
        access: "private",
        handleUploadUrl: "/api/upload/client",
        clientPayload,
        contentType: file.type,
        multipart: file.size >= 8 * 1024 * 1024,
        headers: { "x-upload-device-id": deviceId },
        abortSignal: signal,
        onUploadProgress: ({ loaded, total }) => reportProgress(loaded, total),
      });
    }
    updatePhase(pending, "uploaded", effectiveOptions);
    const finalized = await finalizeUpload(pending, deviceId, effectiveOptions);
    if (finalized.ok && finalized.status !== 202) {
      activeControllers.delete(sessionId);
      retryPayloads.delete(sessionId);
    }
    return finalized;
  } catch (error) {
    if (signal.aborted || (error instanceof DOMException && error.name === "AbortError")) {
      await cancelManagedMediaUpload(sessionId).catch(() => undefined);
      return jsonResponse(
        { ok: false, code: "canceled", message: "آپلود لغو شد." },
        499,
      );
    }
    // Keep the durable session so retry uses the same reservation and can
    // finalize an upload that reached Blob just before a network interruption.
    savePending(pending);
    activeControllers.delete(sessionId);
    emitUploadEvent({
      sessionId,
      fileName: file.name,
      phase: "failed",
      retryable: true,
      message: "ارتباط آپلود قطع شد؛ می‌توانی دوباره تلاش کنی.",
    });
    return jsonResponse(
      {
        ok: false,
        code: "network",
        sessionId,
        retryable: true,
        message:
          error instanceof Error && error.message
            ? error.message
            : "ارتباط آپلود قطع شد؛ تلاش دوباره از همین Session ادامه می‌یابد.",
      },
      503,
    );
  } finally {
    activeControllers.delete(sessionId);
  }
}
