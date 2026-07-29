import crypto from "crypto";
import { del, get, head, issueSignedToken, put } from "@vercel/blob";
import {
  requirePrivateBlobCommandOptions,
  requirePrivateBlobWebhookPublicKey,
} from "@/lib/media/blob-config";

export async function runPrivateBlobOidcSmoke() {
  const auth = requirePrivateBlobCommandOptions();
  requirePrivateBlobWebhookPublicKey();
  const pathname = `uploads/media/smoke/${crypto.randomUUID()}.txt`;
  const validUntil = Date.now() + 60_000;
  const startedAt = Date.now();
  let created = false;
  try {
    const signedToken = await issueSignedToken({
      ...auth,
      pathname,
      operations: ["put"],
      allowedContentTypes: ["text/plain"],
      maximumSizeInBytes: 1,
      validUntil,
    });
    if (!signedToken) throw new Error("signed_token_empty");
    const stored = await put(pathname, "1", {
      ...auth,
      access: "private",
      allowOverwrite: false,
      contentType: "text/plain",
      cacheControlMaxAge: 60,
    });
    created = true;
    const metadata = await head(stored.pathname, {
      ...auth,
      abortSignal: AbortSignal.timeout(8_000),
    });
    const downloaded = await get(stored.pathname, {
      ...auth,
      access: "private",
      useCache: false,
      abortSignal: AbortSignal.timeout(8_000),
    });
    if (
      metadata.pathname !== pathname ||
      metadata.size !== 1 ||
      !downloaded ||
      downloaded.statusCode !== 200 ||
      downloaded.blob.size !== 1
    ) {
      throw new Error("private_blob_roundtrip_mismatch");
    }
    return {
      ok: true,
      signing: true,
      privateWrite: true,
      privateRead: true,
      durationMs: Date.now() - startedAt,
    };
  } finally {
    if (created) await del(pathname, { ...auth }).catch(() => undefined);
  }
}
