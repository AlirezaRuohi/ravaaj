import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { stageDeletion } from "@/lib/admin/deletion-archive";
import { z } from "zod";
import { databaseFailure } from "@/lib/db/error-policy";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { getClientIp } from "@/lib/security/rate-limit";
import {
  CONTENT_CATEGORY_SCOPES,
  createContentCategory,
  listContentCategoriesWithUsage,
  updateContentCategory,
} from "@/lib/data/content-categories";

export const dynamic = "force-dynamic";

const READ_PERMISSIONS = [
  "products.view",
  "needs.view",
  "ideas.view",
  "campaigns.view",
  "growth.manage",
  "tags.manage",
];

const WRITE_PERMISSIONS = [
  "products.edit_review",
  "needs.approve",
  "ideas.approve",
  "campaigns.manage_status",
  "growth.manage",
  "tags.manage",
];

const categoryInputSchema = z.object({
  slug: z.string().trim().min(2).max(80),
  title: z.string().trim().min(2).max(100),
  description: z.string().trim().max(600).optional().default(""),
  image: z.string().trim().max(500).optional().default(""),
  aliases: z.array(z.string().trim().min(1).max(80)).max(20).optional().default([]),
  scopes: z.array(z.enum(CONTENT_CATEGORY_SCOPES)).min(1).max(CONTENT_CATEGORY_SCOPES.length),
  sortOrder: z.number().int().min(0).max(10_000).optional().default(100),
  isActive: z.boolean().optional().default(true),
}).strict();

const updateSchema = categoryInputSchema.partial().extend({
  id: z.string().trim().min(1).max(120),
}).strict();

const deleteSchema = z.object({
  id: z.string().trim().min(1).max(120),
}).strict();

function json(data: unknown, init?: ResponseInit) {
  return NextResponse.json(data, {
    ...init,
    headers: {
      "Cache-Control": "no-store",
      ...(init?.headers ?? {}),
    },
  });
}

async function requirePermission(mode: "read" | "write") {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false as const, response: json({ error: "برای ادامه باید وارد پنل ادمین شوید." }, { status: 401 }) };
  }
  const permissions = mode === "read" ? READ_PERMISSIONS : WRITE_PERMISSIONS;
  if (!hasPermission(session, permissions)) {
    return {
      ok: false as const,
      response: json({
        error: "دسترسی مدیریت دسته‌بندی‌ها برای این حساب فعال نیست.",
        required_permissions: permissions,
      }, { status: 403 }),
    };
  }
  return { ok: true as const, session };
}

function auditContext(request: Request, session: NonNullable<Awaited<ReturnType<typeof getAdminSession>>>) {
  return {
    actorAdminId: session.adminId,
    actorEmail: session.email,
    ipAddress: getClientIp(request),
    userAgent: request.headers.get("user-agent") ?? undefined,
  };
}

const SAFE_CATEGORY_ERRORS = new Map<string, number>([
  ["اسلاگ دسته‌بندی باید حداقل ۲ کاراکتر باشد.", 400],
  ["عنوان دسته‌بندی باید حداقل ۲ کاراکتر باشد.", 400],
  ["حداقل یک نوع محتوا باید برای دسته‌بندی انتخاب شود.", 400],
  ["این اسلاگ قبلاً برای یک دسته‌بندی دیگر استفاده شده است.", 409],
  ["دسته‌بندی پیدا نشد.", 404],
]);

function parseError(error: unknown) {
  if (error instanceof z.ZodError) {
    return {
      status: 400,
      body: {
        error: "اطلاعات دسته‌بندی کامل یا معتبر نیست.",
        fields: error.flatten().fieldErrors,
      },
    };
  }
  const maybe = error as Error & { code?: string; usage?: unknown };
  if (maybe?.code === "CATEGORY_IN_USE") {
    return {
      status: 409,
      body: { error: maybe.message, code: maybe.code, usage: maybe.usage },
    };
  }

  const requestId = crypto.randomUUID().slice(0, 8).toUpperCase();
  const failure = databaseFailure(error);
  if (failure) {
    console.error("[admin:content-categories] database failure", {
      requestId,
      code: failure.body.code,
      message: error instanceof Error ? error.message : String(error),
    });
    return {
      status: failure.status,
      body: { error: failure.body.message, request_id: requestId },
    };
  }

  const message = error instanceof Error ? error.message : "";
  const safeStatus = SAFE_CATEGORY_ERRORS.get(message);
  if (safeStatus) return { status: safeStatus, body: { error: message } };

  console.error("[admin:content-categories] unexpected failure", {
    requestId,
    message: error instanceof Error ? error.message : String(error),
  });
  return {
    status: 500,
    body: {
      error: "عملیات مدیریت دسته‌بندی انجام نشد. دوباره تلاش کنید.",
      request_id: requestId,
    },
  };
}

export async function GET() {
  const auth = await requirePermission("read");
  if (!auth.ok) return auth.response;
  try {
    const categories = await listContentCategoriesWithUsage({ includeInactive: true });
    return json({
      data: categories,
      scopes: CONTENT_CATEGORY_SCOPES,
      total: categories.length,
      active: categories.filter((item) => item.isActive).length,
    });
  } catch (error) {
    const parsed = parseError(error);
    return json(parsed.body, { status: parsed.status });
  }
}

export async function POST(request: Request) {
  return withPublicDiscoveryMutation(async () => {
  const auth = await requirePermission("write");
  if (!auth.ok) return auth.response;
  try {
    const body = categoryInputSchema.parse(await request.json());
    const category = await createContentCategory(body, auditContext(request, auth.session));
    return json({ data: category, message: "دسته‌بندی ساخته شد." }, { status: 201 });
  } catch (error) {
    const parsed = parseError(error);
    return json(parsed.body, { status: parsed.status });
  }

  });
}

export async function PATCH(request: Request) {
  return withPublicDiscoveryMutation(async () => {
  const auth = await requirePermission("write");
  if (!auth.ok) return auth.response;
  try {
    const body = updateSchema.parse(await request.json());
    const { id, ...changes } = body;
    const category = await updateContentCategory(id, changes, auditContext(request, auth.session));
    return json({ data: category, message: "تغییرات دسته‌بندی ذخیره شد." });
  } catch (error) {
    const parsed = parseError(error);
    return json(parsed.body, { status: parsed.status });
  }

  });
}

export async function DELETE(request: Request) {
  return withPublicDiscoveryMutation(async () => {
  const auth = await requirePermission("write");
  if (!auth.ok) return auth.response;
  try {
    const body = deleteSchema.parse(await request.json());
    const result = await stageDeletion("categories", body.id, auditContext(request, auth.session), "حذف دسته‌بندی محتوا از پنل مدیریت");
    if (!result.ok) return json({ error: result.error }, { status: result.status });
    return json({ data: result.data, message: result.message });
  } catch (error) {
    const parsed = parseError(error);
    return json(parsed.body, { status: parsed.status });
  }

  });
}
