import crypto from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { writeAdminAudit } from "@/lib/admin/audit-service";
import { getClientIp } from "@/lib/security/rate-limit";
import { CONTENT_CATEGORY_ENTITY, readManagedContentCategories } from "@/lib/data/content-category-registry";
import { normalizeCategoryScopes } from "@/lib/content-category-registry";

export const dynamic = "force-dynamic";

type CategoryInput = {
  id?: unknown;
  title?: unknown;
  description?: unknown;
  image?: unknown;
  scopes?: unknown;
  active?: unknown;
  sortOrder?: unknown;
};

function clean(value: unknown, max: number) {
  return String(value ?? "").trim().slice(0, max);
}

function parseInput(body: CategoryInput) {
  const title = clean(body.title, 100);
  const description = clean(body.description, 500);
  const image = clean(body.image, 500);
  const scopes = normalizeCategoryScopes(body.scopes);
  const sortOrder = Math.max(0, Math.min(100_000, Number(body.sortOrder) || 0));
  if (title.length < 2) return { error: "نام دسته‌بندی را کامل وارد کن." } as const;
  if (!scopes.length) return { error: "حداقل یک نوع محتوا برای این دسته انتخاب کن." } as const;
  if (image && !image.startsWith("/") && !/^https:\/\//i.test(image)) {
    return { error: "آدرس تصویر باید مسیر داخلی یا HTTPS باشد." } as const;
  }
  return {
    data: {
      title,
      description,
      image: image || null,
      scopes,
      active: body.active !== false,
      sortOrder,
    },
  } as const;
}

async function requireAdmin() {
  const session = await getAdminSession();
  if (!session || !hasPermission(session, "settings.manage")) return null;
  return session;
}

function auditContext(request: Request, session: NonNullable<Awaited<ReturnType<typeof requireAdmin>>>) {
  return {
    actorAdminId: session.adminId,
    actorEmail: session.email,
    ipAddress: getClientIp(request),
    userAgent: request.headers.get("user-agent") ?? undefined,
  };
}

function storedData(category: ReturnType<typeof parseInput> extends { data: infer T } ? T : never) {
  return category;
}

export async function GET() {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ message: "دسترسی مدیریت دسته‌بندی‌ها را نداری." }, { status: 403 });
  const categories = await readManagedContentCategories({ includeInactive: true });
  return NextResponse.json({ categories });
}

export async function POST(request: Request) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ message: "دسترسی مدیریت دسته‌بندی‌ها را نداری." }, { status: 403 });
  const parsed = parseInput((await request.json().catch(() => ({}))) as CategoryInput);
  if ("error" in parsed) return NextResponse.json({ message: parsed.error }, { status: 400 });

  const existing = await readManagedContentCategories({ includeInactive: true });
  if (existing.some((category) => category.title.toLocaleLowerCase("fa") === parsed.data.title.toLocaleLowerCase("fa"))) {
    return NextResponse.json({ message: "دسته‌بندی دیگری با همین نام وجود دارد." }, { status: 409 });
  }

  const id = `category-${crypto.randomUUID()}`;
  await prisma.adminRecord.create({
    data: {
      entity: CONTENT_CATEGORY_ENTITY,
      recordId: id,
      status: parsed.data.active ? "active" : "inactive",
      data: storedData(parsed.data),
    },
  });
  await writeAdminAudit(auditContext(request, session), {
    actionType: "content_category_create",
    targetEntity: CONTENT_CATEGORY_ENTITY,
    targetId: id,
    after: parsed.data,
  });
  return NextResponse.json({ ok: true, id }, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ message: "دسترسی مدیریت دسته‌بندی‌ها را نداری." }, { status: 403 });
  const body = (await request.json().catch(() => ({}))) as CategoryInput;
  const id = clean(body.id, 120);
  if (!id) return NextResponse.json({ message: "شناسه دسته‌بندی لازم است." }, { status: 400 });
  const parsed = parseInput(body);
  if ("error" in parsed) return NextResponse.json({ message: parsed.error }, { status: 400 });

  const categories = await readManagedContentCategories({ includeInactive: true });
  const before = categories.find((category) => category.id === id);
  if (!before) return NextResponse.json({ message: "دسته‌بندی پیدا نشد." }, { status: 404 });
  if (categories.some((category) => category.id !== id && category.title.toLocaleLowerCase("fa") === parsed.data.title.toLocaleLowerCase("fa"))) {
    return NextResponse.json({ message: "دسته‌بندی دیگری با همین نام وجود دارد." }, { status: 409 });
  }

  await prisma.adminRecord.upsert({
    where: { entity_recordId: { entity: CONTENT_CATEGORY_ENTITY, recordId: id } },
    create: {
      entity: CONTENT_CATEGORY_ENTITY,
      recordId: id,
      status: parsed.data.active ? "active" : "inactive",
      data: storedData(parsed.data),
    },
    update: {
      status: parsed.data.active ? "active" : "inactive",
      data: storedData(parsed.data),
    },
  });
  await writeAdminAudit(auditContext(request, session), {
    actionType: "content_category_update",
    targetEntity: CONTENT_CATEGORY_ENTITY,
    targetId: id,
    before,
    after: parsed.data,
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ message: "دسترسی مدیریت دسته‌بندی‌ها را نداری." }, { status: 403 });
  const id = clean(new URL(request.url).searchParams.get("id"), 120);
  if (!id) return NextResponse.json({ message: "شناسه دسته‌بندی لازم است." }, { status: 400 });

  const categories = await readManagedContentCategories({ includeInactive: true });
  const before = categories.find((category) => category.id === id);
  if (!before) return NextResponse.json({ message: "دسته‌بندی پیدا نشد." }, { status: 404 });

  await prisma.adminRecord.upsert({
    where: { entity_recordId: { entity: CONTENT_CATEGORY_ENTITY, recordId: id } },
    create: {
      entity: CONTENT_CATEGORY_ENTITY,
      recordId: id,
      status: "inactive",
      data: { ...before, active: false },
    },
    update: {
      status: "inactive",
      data: { ...before, active: false },
    },
  });
  await writeAdminAudit(auditContext(request, session), {
    actionType: "content_category_deactivate",
    targetEntity: CONTENT_CATEGORY_ENTITY,
    targetId: id,
    before,
    after: { ...before, active: false },
  });
  return NextResponse.json({ ok: true });
}
