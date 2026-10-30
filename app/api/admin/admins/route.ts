import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { getAdminSession, isMissingAdminLinkColumn, isMissingFirstLoginColumn } from "@/lib/auth/admin-auth";
import {
  adminUniqueViolationField,
  ensureAdminAccountSchema,
  forgetAdminSchemaCapabilities,
  insertAdminUserForSchema,
  readAdminSchemaCapabilities,
  type AdminSchemaCapabilities,
  type NewAdminUserInput,
} from "@/lib/auth/admin-schema";
import { isSuperAdmin } from "@/lib/auth/admin-rbac";
import { prisma } from "@/lib/db/prisma";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { normalizeIranPhone } from "@/lib/auth/phone";
import { validatePasswordPolicy } from "@/lib/auth/password-policy";
import { writeAdminAudit } from "@/lib/admin/audit-service";

function denied() { return NextResponse.json({ error: "فقط سوپرادمین به مدیریت ادمین‌ها دسترسی دارد." }, { status: 403 }); }
function safeAdmin(admin: { id: string; userId?: string | null; email: string; name: string; role: string; permissions: string[]; status: string; mfaEnabled: boolean; mustChangePassword?: boolean; lastSeenAt: Date | null; createdAt: Date }) {
  return { ...admin, userId: admin.userId ?? null, mustChangePassword: admin.mustChangePassword ?? false, lastSeenAt: admin.lastSeenAt?.toISOString() ?? null, createdAt: admin.createdAt.toISOString() };
}

const adminListSelect = {
  id: true, userId: true, email: true, name: true, role: true, permissions: true,
  status: true, mfaEnabled: true, mustChangePassword: true, lastSeenAt: true, createdAt: true,
} as const;

const adminListWithoutFirstLoginSelect = {
  id: true, userId: true, email: true, name: true, role: true, permissions: true,
  status: true, mfaEnabled: true, lastSeenAt: true, createdAt: true,
} as const;

const adminListLegacySelect = {
  id: true, email: true, name: true, role: true, permissions: true,
  status: true, mfaEnabled: true, lastSeenAt: true, createdAt: true,
} as const;

// The columns a database is still missing are dropped from the projection, and
// `safeAdmin` restores their defaults. The wider type is reused so callers stay
// typed; the narrower rows only ever lose fields that `safeAdmin` fills in.
function adminSelectFor(capabilities: AdminSchemaCapabilities): typeof adminListSelect {
  if (!capabilities.linkedUserColumn) return adminListLegacySelect as unknown as typeof adminListSelect;
  if (!capabilities.firstLoginColumn) return adminListWithoutFirstLoginSelect as unknown as typeof adminListSelect;
  return adminListSelect;
}

async function createAdminRecord(input: NewAdminUserInput) {
  const capabilities = await readAdminSchemaCapabilities();
  if (capabilities.linkedUserColumn && capabilities.firstLoginColumn) {
    try {
      return await prisma.adminUser.create({ data: input, select: adminListSelect });
    } catch (error) {
      // The probe can be optimistic (it fails open), so a drift error here just
      // means the cached view of the schema is stale.
      if (!isDatabaseSchemaDriftError(error)) throw error;
      forgetAdminSchemaCapabilities();
    }
  }
  const current = await readAdminSchemaCapabilities();
  const { id } = await insertAdminUserForSchema(input, current);
  const created = await prisma.adminUser.findUnique({ where: { id }, select: adminSelectFor(current) });
  if (!created) throw new Error("Newly created admin row could not be read back");
  return created;
}

const MAX_BODY_BYTES = 16384;

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "ابتدا وارد پنل مدیریت شوید." }, { status: 401 });
  if (!isSuperAdmin(session)) return denied();
  const capabilities = await readAdminSchemaCapabilities();
  try {
    const admins = await prisma.adminUser.findMany({ orderBy: { createdAt: "asc" }, select: adminSelectFor(capabilities) });
    return NextResponse.json({ data: admins.map((admin: unknown) => safeAdmin(admin as Parameters<typeof safeAdmin>[0])) });
  } catch (error) {
    if (!isMissingFirstLoginColumn(error) && !isMissingAdminLinkColumn(error)) throw error;
    forgetAdminSchemaCapabilities();
    const admins = await prisma.adminUser.findMany({ orderBy: { createdAt: "asc" }, select: adminListLegacySelect });
    return NextResponse.json({ data: admins.map((admin: unknown) => safeAdmin({ ...(admin as object), userId: null, mustChangePassword: false } as Parameters<typeof safeAdmin>[0])) });
  }
}

type SourceUser = { id: string; name: string | null; email: string | null; adminAccount?: { id: string } | null };

/**
 * The panel asks a super-admin to type the account they want to promote instead
 * of rendering every user in a dropdown. An operator normally has the id from
 * the /admin/users URL, but accepting the email, phone or username the account
 * was created with costs nothing and each of them is unique in `users`.
 */
async function findUserByIdentifier(identifier: string, withAdminAccount: boolean): Promise<SourceUser | null> {
  const select = withAdminAccount
    ? { id: true, name: true, email: true, adminAccount: { select: { id: true } } }
    : { id: true, name: true, email: true };
  const byId = await prisma.user.findUnique({ where: { id: identifier }, select });
  if (byId) return byId;
  if (identifier.includes("@")) {
    return prisma.user.findUnique({ where: { email: identifier.toLowerCase() }, select });
  }
  const phone = normalizeIranPhone(identifier);
  if (/^09\d{9}$/.test(phone)) {
    const byPhone = await prisma.user.findUnique({ where: { phone }, select });
    if (byPhone) return byPhone;
  }
  return prisma.user.findUnique({ where: { username: identifier }, select });
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "ابتدا وارد پنل مدیریت شوید." }, { status: 401 });
  if (!isSuperAdmin(session)) return denied();
  const bodyResult = await readBoundedJsonObject(request, MAX_BODY_BYTES);
  if (!bodyResult.ok) return NextResponse.json({ error: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value;
  const identifier = String(body.userId ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const name = String(body.name ?? "").trim();
  const role = String(body.role ?? "admin").trim();
  const status = body.status === "disabled" ? "disabled" : "active";
  const mfaEnabled = body.mfaEnabled !== false;
  const passwordResult = validatePasswordPolicy(body.password);
  let linkColumnAvailable = (await readAdminSchemaCapabilities()).linkedUserColumn;
  let sourceUser: SourceUser | null = null;
  if (identifier) {
    try {
      sourceUser = await findUserByIdentifier(identifier, linkColumnAvailable);
    } catch (error) {
      if (!isMissingAdminLinkColumn(error)) throw error;
      forgetAdminSchemaCapabilities();
      linkColumnAvailable = false;
      sourceUser = await findUserByIdentifier(identifier, false);
    }
  }
  const userId = sourceUser?.id ?? null;
  if (identifier && !sourceUser) return NextResponse.json({ error: "کاربری با این شناسه پیدا نشد. شناسه، ایمیل، شماره موبایل یا نام کاربری را بررسی کنید." }, { status: 404 });
  // پایگاه‌داده‌ای که یک migration عقب است ستون پیوند کاربر↔ادمین را ندارد؛
  // همان SQL بی‌خطر migration ترمیم اجرا می‌شود تا ارتقا بی‌دلیل زمین نماند.
  if (identifier && !linkColumnAvailable && (await ensureAdminAccountSchema())) {
    linkColumnAvailable = (await readAdminSchemaCapabilities()).linkedUserColumn;
    if (linkColumnAvailable) {
      // با ستون تازه، وضعیت ادمین‌بودن کاربر باید دوباره خوانده شود.
      const refreshed = await findUserByIdentifier(identifier, true);
      if (refreshed) sourceUser = refreshed;
    }
  }
  if (identifier && !linkColumnAvailable) return NextResponse.json({ error: "ارتقای کاربر به ادمین تا اجرای workflow «Release database» ممکن نیست." }, { status: 503 });
  if (sourceUser?.adminAccount) return NextResponse.json({ error: "این کاربر از قبل ادمین است." }, { status: 409 });
  const finalEmail = email || sourceUser?.email?.trim().toLowerCase() || "";
  const finalName = name || sourceUser?.name?.trim() || "";
  if (!finalEmail || !finalName || !passwordResult.ok) return NextResponse.json({ error: passwordResult.ok ? "ایمیل و نام ادمین الزامی است." : passwordResult.message }, { status: 400 });
  try {
    const admin = await createAdminRecord({ userId, email: finalEmail, name: finalName, role, status, mfaEnabled, mustChangePassword: true, permissions: Array.isArray(body.permissions) ? body.permissions.map(String) : [], passwordHash: await bcrypt.hash(passwordResult.password, 12) });
    await writeAdminAudit({ actorAdminId: session.adminId, actorEmail: session.email, ipAddress: request.headers.get("x-forwarded-for") ?? undefined, userAgent: request.headers.get("user-agent") ?? undefined }, { actionType: "admin_created", targetEntity: "admin_users", targetId: admin.id, after: { userId, email: finalEmail, name: finalName, role, status, mfaEnabled }, reason: userId ? "ارتقای کاربر موجود به ادمین" : "ساخت ادمین جدید" });
    return NextResponse.json({ data: safeAdmin(admin), message: "ادمین جدید ساخته شد. ادمین باید با ایمیل و رمز اولیه وارد پنل شود، رمز اولیه را تغییر دهد و سپس با رمز جدید دوباره وارد شود." }, { status: 201 });
  } catch (error) {
    const duplicate = adminUniqueViolationField(error);
    if (duplicate === "userId") return NextResponse.json({ error: "این کاربر از قبل ادمین است." }, { status: 409 });
    if (duplicate === "email") return NextResponse.json({ error: "این ایمیل قبلاً برای یک ادمین ثبت شده است." }, { status: 409 });
    console.error("Admin creation failed", { actorAdminId: session.adminId, message: error instanceof Error ? error.message : String(error) });
    if (isDatabaseSchemaDriftError(error)) {
      // یک بار ترمیم می‌شود تا تلاش بعدی کاربر با همین دیتابیس جواب بدهد.
      const repaired = await ensureAdminAccountSchema();
      return NextResponse.json(
        {
          error: repaired
            ? "جداول ادمین همین الان به‌روز شد. دوباره تلاش کن."
            : "ساخت ادمین تا اجرای workflow «Release database» ممکن نیست.",
        },
        { status: 503 },
      );
    }
    return NextResponse.json({ error: "ساخت ادمین انجام نشد." }, { status: 500 });
  }
}
