import { isProductionRuntime } from "@/lib/media/public-url";

function value(name: string) {
  return process.env[name]?.trim() ?? "";
}

export function privateBlobToken() {
  return value("BLOB_PRIVATE_READ_WRITE_TOKEN");
}

export function publicBlobToken() {
  return value("BLOB_PUBLIC_READ_WRITE_TOKEN") || value("BLOB_READ_WRITE_TOKEN");
}

export function requirePrivateBlobToken() {
  const token = privateBlobToken();
  if (!token) {
    throw new Error(
      "BLOB_PRIVATE_READ_WRITE_TOKEN تنظیم نشده است؛ فضای قرنطینه خصوصی قابل استفاده نیست.",
    );
  }
  return token;
}

export function requirePublicBlobToken() {
  const token = publicBlobToken();
  if (!token) {
    throw new Error(
      "BLOB_PUBLIC_READ_WRITE_TOKEN یا BLOB_READ_WRITE_TOKEN تنظیم نشده است.",
    );
  }
  return token;
}

export function secureClientUploadsEnabled() {
  if (!isProductionRuntime()) {
    return Boolean(privateBlobToken() && publicBlobToken());
  }
  return Boolean(privateBlobToken() && publicBlobToken());
}
