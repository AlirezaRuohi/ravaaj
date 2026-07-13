import crypto from "crypto";
import { sessionSigningSecret } from "@/lib/security/runtime-secrets";

function signature(recordId: string) {
  return crypto
    .createHmac("sha256", sessionSigningSecret())
    .update(`launch-reminder-cancel:${recordId}`)
    .digest("base64url");
}

export function createGuestReminderCancelToken(recordId: string) {
  return `${recordId}.${signature(recordId)}`;
}

export function verifyGuestReminderCancelToken(token: string) {
  const separator = token.lastIndexOf(".");
  if (separator <= 0) return null;
  const recordId = token.slice(0, separator);
  const supplied = Buffer.from(token.slice(separator + 1));
  const expected = Buffer.from(signature(recordId));
  return supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected) ? recordId : null;
}

