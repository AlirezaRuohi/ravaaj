import crypto from "node:crypto";

export type MediaStorageAccess = "public" | "private";
export type MediaStorageProvider = "local" | "vercel-blob" | "supabase-storage";

type StorageObject = {
  pathname: string;
  size: number;
  uploadedAt: Date;
  url: string;
};

function value(name: string) {
  return process.env[name]?.trim() ?? "";
}

function config() {
  const url = (value("SUPABASE_URL") || value("NEXT_PUBLIC_SUPABASE_URL")).replace(/\/+$/, "");
  const key = value("SUPABASE_SECRET_KEY") || value("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) {
    throw new Error("Supabase Storage is not configured on the server.");
  }
  return {
    url,
    key,
    publicBucket: value("SUPABASE_MEDIA_PUBLIC_BUCKET") || "ravaaj-media-public",
    privateBucket: value("SUPABASE_MEDIA_PRIVATE_BUCKET") || "ravaaj-media-private",
  };
}

export function supabaseStorageConfigReady() {
  return Boolean(
    (value("SUPABASE_URL") || value("NEXT_PUBLIC_SUPABASE_URL")) &&
    (value("SUPABASE_SECRET_KEY") || value("SUPABASE_SERVICE_ROLE_KEY")),
  );
}

export function mediaStorageProvider(): MediaStorageProvider {
  const explicit = value("MEDIA_STORAGE_PROVIDER").toLowerCase();
  if (explicit === "supabase-storage") return "supabase-storage";
  if (explicit === "vercel-blob") return "vercel-blob";
  if (explicit === "local") return "local";
  if (process.env.NODE_ENV === "production" || process.env.VERCEL === "1") {
    return "vercel-blob";
  }
  return "local";
}

export function supabaseStorageBucket(access: MediaStorageAccess) {
  const settings = config();
  return access === "private" ? settings.privateBucket : settings.publicBucket;
}

function encodePath(pathname: string) {
  const normalized = pathname.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized || normalized.split("/").some((part) => !part || part === "." || part === "..")) {
    throw new Error("Supabase Storage path is invalid.");
  }
  return normalized.split("/").map(encodeURIComponent).join("/");
}

function headers(extra: Record<string, string> = {}) {
  const { key } = config();
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    ...extra,
  };
}

function objectEndpoint(access: MediaStorageAccess, pathname: string) {
  const settings = config();
  const bucket = access === "private" ? settings.privateBucket : settings.publicBucket;
  return `${settings.url}/storage/v1/object/${encodeURIComponent(bucket)}/${encodePath(pathname)}`;
}

export function supabaseStoragePublicUrl(pathname: string) {
  const settings = config();
  return `${settings.url}/storage/v1/object/public/${encodeURIComponent(settings.publicBucket)}/${encodePath(pathname)}`;
}

export function supabaseStorageObjectUrl(access: MediaStorageAccess, pathname: string) {
  return objectEndpoint(access, pathname);
}

export function supabaseStoragePathFromPublicUrl(valueToParse: string) {
  try {
    const parsed = new URL(valueToParse);
    const settings = config();
    if (parsed.origin !== settings.url) return null;
    const prefix = `/storage/v1/object/public/${settings.publicBucket}/`;
    if (!parsed.pathname.startsWith(prefix)) return null;
    return parsed.pathname
      .slice(prefix.length)
      .split("/")
      .map((part) => decodeURIComponent(part))
      .join("/");
  } catch {
    return null;
  }
}

export async function createSupabaseSignedUploadUrl(
  access: MediaStorageAccess,
  pathname: string,
) {
  const settings = config();
  const bucket = access === "private" ? settings.privateBucket : settings.publicBucket;
  const endpoint = `${settings.url}/storage/v1/object/upload/sign/${encodeURIComponent(bucket)}/${encodePath(pathname)}`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify({}),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const data = (await response.json().catch(() => ({}))) as { url?: unknown };
  if (!response.ok || typeof data.url !== "string" || !data.url) {
    throw new Error(`supabase_storage_sign_upload_failed_${response.status}`);
  }
  const signedUrl = data.url.startsWith("http")
    ? data.url
    : `${settings.url}/storage/v1/${data.url.replace(/^\/+/, "")}`;
  return { bucket, pathname, signedUrl };
}

export async function uploadSupabaseStorageObject(
  access: MediaStorageAccess,
  pathname: string,
  body: Uint8Array | ArrayBuffer | string,
  contentType: string,
  cacheControlSeconds = 3600,
  upsert = true,
) {
  const response = await fetch(objectEndpoint(access, pathname), {
    method: "POST",
    headers: headers({
      "Content-Type": contentType,
      "Cache-Control": `max-age=${Math.max(0, Math.floor(cacheControlSeconds))}`,
      "x-upsert": String(upsert),
    }),
    body: body as BodyInit,
    cache: "no-store",
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) {
    throw new Error(`supabase_storage_upload_failed_${response.status}`);
  }
  return {
    pathname,
    url:
      access === "public"
        ? supabaseStoragePublicUrl(pathname)
        : supabaseStorageObjectUrl("private", pathname),
    contentType,
  };
}

export async function getSupabaseStorageObject(
  access: MediaStorageAccess,
  pathname: string,
): Promise<Response | null> {
  const response = await fetch(objectEndpoint(access, pathname), {
    method: "GET",
    headers: headers(),
    cache: "no-store",
    signal: AbortSignal.timeout(60_000),
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`supabase_storage_download_failed_${response.status}`);
  }
  return response;
}

export async function headSupabaseStorageObject(
  access: MediaStorageAccess,
  pathname: string,
) {
  const response = await fetch(objectEndpoint(access, pathname), {
    method: "HEAD",
    headers: headers(),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (response.status === 404 || response.status === 400) return false;
  if (!response.ok) {
    throw new Error(`supabase_storage_head_failed_${response.status}`);
  }
  return true;
}

export async function deleteSupabaseStorageObject(
  access: MediaStorageAccess,
  pathname: string,
) {
  const settings = config();
  const bucket = access === "private" ? settings.privateBucket : settings.publicBucket;
  const response = await fetch(
    `${settings.url}/storage/v1/object/${encodeURIComponent(bucket)}`,
    {
      method: "DELETE",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ prefixes: [pathname] }),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    },
  );
  if (response.status === 404) return false;
  if (!response.ok) {
    throw new Error(`supabase_storage_delete_failed_${response.status}`);
  }
  return true;
}

export async function listSupabaseStorageObjects(
  access: MediaStorageAccess,
  prefix: string,
  limit: number,
  offset = 0,
): Promise<{ objects: StorageObject[]; hasMore: boolean; nextOffset: number }> {
  const settings = config();
  const bucket = access === "private" ? settings.privateBucket : settings.publicBucket;
  const boundedLimit = Math.min(1000, Math.max(1, Math.floor(limit)));
  const boundedOffset = Math.max(0, Math.floor(offset));
  const response = await fetch(
    `${settings.url}/storage/v1/object/list/${encodeURIComponent(bucket)}`,
    {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        prefix: prefix.replace(/^\/+/, ""),
        limit: boundedLimit,
        offset: boundedOffset,
        sortBy: { column: "name", order: "asc" },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    },
  );
  if (!response.ok) {
    throw new Error(`supabase_storage_list_failed_${response.status}`);
  }
  const rows = (await response.json().catch(() => [])) as Array<Record<string, unknown>>;
  const objects = rows
    .filter((row) => row && typeof row.name === "string" && row.metadata && typeof row.metadata === "object")
    .map((row) => {
      const rawName = String(row.name);
      const pathname = rawName.startsWith(prefix)
        ? rawName
        : `${prefix.replace(/\/+$/, "")}/${rawName.replace(/^\/+/, "")}`;
      const metadata = row.metadata as Record<string, unknown>;
      const size = Number(metadata.size ?? metadata.contentLength ?? metadata.content_length ?? 0);
      const uploadedAtRaw = row.updated_at ?? row.created_at;
      const uploadedAt = new Date(
        typeof uploadedAtRaw === "string" ? uploadedAtRaw : Date.now(),
      );
      return {
        pathname,
        size: Number.isFinite(size) && size >= 0 ? size : 0,
        uploadedAt: Number.isFinite(uploadedAt.getTime()) ? uploadedAt : new Date(),
        url:
          access === "public"
            ? supabaseStoragePublicUrl(pathname)
            : supabaseStorageObjectUrl("private", pathname),
      };
    });
  return {
    objects,
    hasMore: rows.length === boundedLimit,
    nextOffset: boundedOffset + rows.length,
  };
}

export async function runSupabaseStorageSmoke() {
  const id = crypto.randomUUID();
  const publicPath = `uploads/media/health/${id}.webp`;
  const privatePath = `uploads/media/incoming/health/${id}.webp`;
  let publicCreated = false;
  let privateCreated = false;
  try {
    await uploadSupabaseStorageObject("public", publicPath, "ok", "image/webp", 60, false);
    publicCreated = true;
    const publicResponse = await fetch(supabaseStoragePublicUrl(publicPath), {
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!publicResponse.ok || (await publicResponse.text()) !== "ok") {
      throw new Error("supabase_storage_public_read_failed");
    }

    const signed = await createSupabaseSignedUploadUrl("private", privatePath);
    const uploaded = await fetch(signed.signedUrl, {
      method: "PUT",
      headers: headers({
        "Content-Type": "image/webp",
        "x-upsert": "false",
      }),
      body: "ok",
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!uploaded.ok) {
      throw new Error(`supabase_storage_signed_upload_failed_${uploaded.status}`);
    }
    privateCreated = true;
    const privateResponse = await getSupabaseStorageObject("private", privatePath);
    if (!privateResponse || (await privateResponse.text()) !== "ok") {
      throw new Error("supabase_storage_private_read_failed");
    }
    return {
      ok: true,
      publicReadWrite: true,
      privateReadWrite: true,
      signedUpload: true,
    };
  } finally {
    if (privateCreated) {
      await deleteSupabaseStorageObject("private", privatePath).catch(() => undefined);
    }
    if (publicCreated) {
      await deleteSupabaseStorageObject("public", publicPath).catch(() => undefined);
    }
  }
}
