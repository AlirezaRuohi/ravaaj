import { mediaStorageProvider, supabaseStorageConfigReady } from "@/lib/media/supabase-storage";

export type BlobAuthOptions = {
  token?: string;
  storeId?: string;
};

function value(name: string) {
  return process.env[name]?.trim() ?? "";
}

function authOptions(token: string, storeId: string): BlobAuthOptions | null {
  // An explicitly configured legacy token is useful for local development.
  // New Vercel connections omit it and automatically use OIDC through storeId.
  if (token) return { token };
  if (storeId) return { storeId };
  return null;
}

export function privateBlobToken() {
  return value("BLOB_PRIVATE_READ_WRITE_TOKEN");
}

export function privateBlobStoreId() {
  return value("BLOB_PRIVATE_STORE_ID");
}

export function privateBlobWebhookPublicKey() {
  return value("BLOB_PRIVATE_WEBHOOK_PUBLIC_KEY");
}

export function publicBlobToken() {
  return value("BLOB_PUBLIC_READ_WRITE_TOKEN") || value("BLOB_READ_WRITE_TOKEN");
}

export function publicBlobStoreId() {
  return value("BLOB_PUBLIC_STORE_ID");
}

export function privateBlobCommandOptions(): BlobAuthOptions | null {
  return authOptions(privateBlobToken(), privateBlobStoreId());
}

export function publicBlobCommandOptions(): BlobAuthOptions | null {
  return authOptions(publicBlobToken(), publicBlobStoreId());
}

export function requirePrivateBlobCommandOptions(): BlobAuthOptions {
  const options = privateBlobCommandOptions();
  if (!options) {
    throw new Error(
      "BLOB_PRIVATE_STORE_ID برای اتصال OIDC یا BLOB_PRIVATE_READ_WRITE_TOKEN برای اتصال قدیمی تنظیم نشده است.",
    );
  }
  return options;
}

export function requirePrivateBlobWebhookPublicKey() {
  const key = privateBlobWebhookPublicKey();
  if (!key) {
    throw new Error(
      "BLOB_PRIVATE_WEBHOOK_PUBLIC_KEY تنظیم نشده است؛ Callback آپلود خصوصی قابل اعتبارسنجی نیست.",
    );
  }
  return key;
}

export function requirePublicBlobCommandOptions(): BlobAuthOptions {
  const options = publicBlobCommandOptions();
  if (!options) {
    throw new Error(
      "BLOB_PUBLIC_READ_WRITE_TOKEN، BLOB_READ_WRITE_TOKEN یا BLOB_PUBLIC_STORE_ID تنظیم نشده است.",
    );
  }
  return options;
}

export function secureClientUploadsEnabled() {
  const provider = mediaStorageProvider();
  if (provider === "supabase-storage") return supabaseStorageConfigReady();
  if (provider === "local") return false;
  return Boolean(
    privateBlobCommandOptions() &&
      publicBlobCommandOptions() &&
      privateBlobWebhookPublicKey(),
  );
}
