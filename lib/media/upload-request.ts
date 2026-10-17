import path from "path";
import {
  incomingPathnameFor,
  isValidUploadSessionId,
  mediaUploadPolicyError,
  normalizeSecureUsage,
  policyForMime,
  type SecureMediaKind,
} from "@/lib/media/upload-policy";
import type { UploadMetadata } from "@/lib/media/upload-session";

export type SecureClientUploadPayload = {
  sessionId: string;
  expectedBytes: number;
  mimeType: string;
  originalName: string;
  metadata: UploadMetadata;
};

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function parseObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function parseSecureClientUploadPayload(
  clientPayload: string | null,
):
  | { ok: true; data: SecureClientUploadPayload }
  | { ok: false; status: 400; message: string } {
  if (!clientPayload || clientPayload.length > 8_000) {
    return { ok: false, status: 400, message: "اطلاعات جلسه آپلود نامعتبر است." };
  }

  let raw: Record<string, unknown>;
  try {
    raw = parseObject(JSON.parse(clientPayload));
  } catch {
    return { ok: false, status: 400, message: "اطلاعات جلسه آپلود قابل خواندن نیست." };
  }

  const sessionId = text(raw.sessionId, 64);
  const mimeType = text(raw.mimeType, 100).toLowerCase();
  const expectedBytes = Number(raw.expectedBytes);
  const requestedKind = text(raw.kind, 20).toLowerCase();
  const metadataRaw = parseObject(raw.metadata);
  const policyError = mediaUploadPolicyError({
    mimeType,
    bytes: expectedBytes,
    kind: requestedKind,
    usage: metadataRaw.usage,
    production: process.env.NODE_ENV === "production",
  });
  if (policyError) return { ok: false, status: 400, message: policyError };
  const policy = policyForMime(mimeType);
  if (!policy || !isValidUploadSessionId(sessionId)) {
    return { ok: false, status: 400, message: "شناسه یا فرمت جلسه آپلود نامعتبر است." };
  }
  if (requestedKind && requestedKind !== policy.kind) {
    return { ok: false, status: 400, message: "نوع فایل با فرمت اعلام‌شده سازگار نیست." };
  }

  const originalName = path.basename(text(raw.originalName, 180) || "upload");
  const kind = policy.kind as SecureMediaKind;
  const metadata: UploadMetadata = {
    kind,
    usage: normalizeSecureUsage(metadataRaw.usage, kind),
    entityType: text(metadataRaw.entityType, 32),
    entityId: text(metadataRaw.entityId, 160),
    title: text(metadataRaw.title, 160),
    altText: text(metadataRaw.altText, 300),
    caption: text(metadataRaw.caption, 1_000),
    tags: text(metadataRaw.tags, 500),
  };

  return {
    ok: true,
    data: {
      sessionId,
      expectedBytes: Math.floor(expectedBytes),
      mimeType,
      originalName,
      metadata,
    },
  };
}

export function expectedIncomingPathname(payload: SecureClientUploadPayload) {
  const policy = policyForMime(payload.mimeType);
  return policy ? incomingPathnameFor(payload.sessionId, policy) : "";
}
