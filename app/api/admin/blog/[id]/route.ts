import { NextResponse } from "next/server";
import { z } from "zod";
import { databaseFailure } from "@/lib/db/error-policy";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { getClientIp } from "@/lib/security/rate-limit";
import { getAdminBlogArticle, updateBlogArticle } from "@/lib/blog/article-store";
import { stageDeletion } from "@/lib/admin/deletion-archive";

export const dynamic = "force-dynamic";

const READ_PERMISSIONS = ["products.view", "growth.manage", "reports.view"];
const WRITE_PERMISSIONS = ["products.edit_review", "growth.manage"];

function json(data: unknown, init?: ResponseInit) {
  return NextResponse.json(data, {
    ...init,
    headers: { "Cache-Control": "no-store", ...(init?.headers ?? {}) },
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
        error: "دسترسی مدیریت مقالات برای این حساب فعال نیست.",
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

const SAFE_ARTICLE_ERRORS = new Map<string, number>([
  ["اسلاگ مقاله معتبر نیست.", 400],
  ["این اسلاگ قبلاً برای مقاله دیگری استفاده شده است.", 409],
  ["این اسلاگ متعلق به یکی از مقاله‌های فعلی مجله است. همان مقاله را از پنل ویرایش کنید.", 409],
  ["مقاله پیدا نشد.", 404],
  ["این مقاله قبلاً وارد مدیریت محتوای پنل شده است. صفحه را تازه‌سازی کنید.", 409],
  ["داده مقاله قابل خواندن نیست.", 409],
]);

function parseError(error: unknown) {
  if (error instanceof z.ZodError) {
    return {
      status: 400,
      body: {
        error: "اطلاعات مقاله کامل یا معتبر نیست.",
        fields: error.flatten().fieldErrors,
      },
    };
  }

  const requestId = crypto.randomUUID().slice(0, 8).toUpperCase();
  const failure = databaseFailure(error);
  if (failure) {
    console.error("[admin:blog] database failure", {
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
  const safeStatus = SAFE_ARTICLE_ERRORS.get(message);
  if (safeStatus) return { status: safeStatus, body: { error: message } };

  console.error("[admin:blog] unexpected failure", {
    requestId,
    message: error instanceof Error ? error.message : String(error),
  });
  return {
    status: 500,
    body: {
      error: "عملیات مدیریت مقاله انجام نشد. دوباره تلاش کنید.",
      request_id: requestId,
    },
  };
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requirePermission("read");
  if (!auth.ok) return auth.response;
  try {
    const { id } = await params;
    const article = await getAdminBlogArticle(id);
    if (!article) return json({ error: "مقاله پیدا نشد." }, { status: 404 });
    return json({ data: article });
  } catch (error) {
    const parsed = parseError(error);
    return json(parsed.body, { status: parsed.status });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requirePermission("write");
  if (!auth.ok) return auth.response;
  try {
    const { id } = await params;
    const article = await updateBlogArticle(id, await request.json(), auditContext(request, auth.session));
    return json({ data: article, message: "تغییرات مقاله ذخیره شد." });
  } catch (error) {
    const parsed = parseError(error);
    return json(parsed.body, { status: parsed.status });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requirePermission("write");
  if (!auth.ok) return auth.response;
  try {
    const { id } = await params;
    const result = await stageDeletion("blog", id, auditContext(request, auth.session), "حذف مقاله از پنل مدیریت");
    if (!result.ok) return json({ error: result.error }, { status: result.status });
    return json({ data: result.data, message: result.message });
  } catch (error) {
    const parsed = parseError(error);
    return json(parsed.body, { status: parsed.status });
  }
}
