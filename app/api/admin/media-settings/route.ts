import { NextResponse } from "next/server";
import { z } from "zod";
import { writeAdminAudit } from "@/lib/admin/audit-service";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import {
  clearMediaCapabilitiesCache,
  getMediaUploadCapabilities,
} from "@/lib/media/capabilities";
import { prisma } from "@/lib/db/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  uploadsEnabled: z.boolean().optional(),
  imagesEnabled: z.boolean().optional(),
  videosEnabled: z.boolean().optional(),
  maxImageBytes: z.number().int().min(256 * 1024).max(6 * 1024 * 1024).optional(),
  maxVideoBytes: z.number().int().min(1024 * 1024).max(80 * 1024 * 1024).optional(),
  dailySystemBytes: z.number().int().min(1024 * 1024).max(Number.MAX_SAFE_INTEGER).optional(),
  dailySystemFiles: z.number().int().min(1).max(1_000_000).optional(),
  privateIncomingMaxBytes: z.number().int().min(1024 * 1024).max(Number.MAX_SAFE_INTEGER).optional(),
  publicStorageMaxBytes: z.number().int().min(1024 * 1024).max(Number.MAX_SAFE_INTEGER).optional(),
  newAccountDailyFiles: z.number().int().min(0).max(1000).optional(),
}).strict();

async function authorized() {
  const session = await getAdminSession();
  return session && hasPermission(session, "settings.manage") ? session : null;
}

function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  try {
    return Boolean(host && new URL(origin).host === host);
  } catch {
    return false;
  }
}

function serialize(config: Awaited<ReturnType<typeof prisma.mediaRuntimeConfig.findUnique>>) {
  if (!config) return null;
  return {
    ...config,
    dailySystemBytes: Number(config.dailySystemBytes),
    privateIncomingMaxBytes: Number(config.privateIncomingMaxBytes),
    publicStorageMaxBytes: Number(config.publicStorageMaxBytes),
  };
}

export async function GET() {
  const session = await authorized();
  if (!session) return NextResponse.json({ ok: false }, { status: 403 });
  const [config, effective] = await Promise.all([
    prisma.mediaRuntimeConfig.findUnique({ where: { key: "uploads" } }),
    getMediaUploadCapabilities({ fresh: true }),
  ]);
  return NextResponse.json(
    { ok: true, config: serialize(config), effective },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ ok: false }, { status: 403 });
  const session = await authorized();
  if (!session) return NextResponse.json({ ok: false }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, message: "تنظیمات آپلود معتبر نیست." },
      { status: 400 },
    );
  }
  const before = await prisma.mediaRuntimeConfig.findUnique({ where: { key: "uploads" } });
  const data = {
    ...parsed.data,
    ...(parsed.data.dailySystemBytes !== undefined
      ? { dailySystemBytes: BigInt(parsed.data.dailySystemBytes) }
      : {}),
    ...(parsed.data.privateIncomingMaxBytes !== undefined
      ? { privateIncomingMaxBytes: BigInt(parsed.data.privateIncomingMaxBytes) }
      : {}),
    ...(parsed.data.publicStorageMaxBytes !== undefined
      ? { publicStorageMaxBytes: BigInt(parsed.data.publicStorageMaxBytes) }
      : {}),
    updatedByAdminId: session.adminId,
  };
  const config = await prisma.mediaRuntimeConfig.upsert({
    where: { key: "uploads" },
    create: { key: "uploads", ...data },
    update: data,
  });
  clearMediaCapabilitiesCache();
  await writeAdminAudit(
    {
      actorAdminId: session.adminId,
      actorEmail: session.email,
      ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim(),
      userAgent: request.headers.get("user-agent") ?? undefined,
    },
    {
      actionType: "media_runtime_config_update",
      targetEntity: "mediaRuntimeConfig",
      targetId: "uploads",
      before: serialize(before),
      after: serialize(config),
      reason: "تغییر Kill Switch یا سقف‌های آپلود",
    },
  );
  return NextResponse.json(
    {
      ok: true,
      config: serialize(config),
      effective: await getMediaUploadCapabilities({ fresh: true }),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
