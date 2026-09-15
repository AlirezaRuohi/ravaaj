import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { getClientIp } from "@/lib/security/rate-limit";
import { getAdminBlogArticle, removeBlogArticle, updateBlogArticle } from "@/lib/blog/article-store";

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
  const message = error instanceof Error ? error.message : "عملیات مدیریت مقاله انجام نشد.";
  const status = /پیدا نشد/.test(message) ? 404 : /اسلاگ|عنوان|معتبر|قبلاً|متعلق/.test(message) ? 400 : 500;
  return { status, body: { error: message } };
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
    const result = await removeBlogArticle(id, auditContext(request, auth.session));
    return json({ data: result, message: "مقاله از انتشار خارج و حذف شد." });
  } catch (error) {
    const parsed = parseError(error);
    return json(parsed.body, { status: parsed.status });
  }
}
