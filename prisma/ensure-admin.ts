/**
 * Production-safe admin bootstrap.
 *
 * This is intentionally NOT the full demo seed. It verifies that Production
 * has a usable admin account and only creates/rotates the configured account
 * when the corresponding environment variables explicitly allow it.
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_SEED_EMAIL?.trim().toLowerCase() ?? "";
  const password = process.env.ADMIN_SEED_PASSWORD;

  if (!email && !password) {
    const activeAdmins = await prisma.adminUser.count({ where: { status: "active" } });
    if (activeAdmins > 0) {
      console.log(`✓ active production admins verified: ${activeAdmins}`);
      return;
    }
    throw new Error(
      "No active admin exists. Configure ADMIN_SEED_EMAIL and ADMIN_SEED_PASSWORD, then run admin:ensure.",
    );
  }

  if (!email || !password) {
    throw new Error(
      "ADMIN_SEED_EMAIL and ADMIN_SEED_PASSWORD must either both be configured or both be omitted.",
    );
  }

  const name = process.env.ADMIN_SEED_NAME?.trim() || "سوپر ادمین";
  const existing = await prisma.adminUser.findUnique({ where: { email } });
  if (!existing) {
    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.adminUser.create({
      data: { email, passwordHash, name, role: "super_admin", permissions: ["*"], status: "active" },
    });
    console.log(`✓ production admin created: ${email}`);
    return;
  }

  if (existing.status !== "active") {
    throw new Error(`Configured production admin is not active: ${email}`);
  }

  const passwordMatches = await bcrypt.compare(password, existing.passwordHash);
  if (passwordMatches) {
    console.log(`✓ production admin credentials verified: ${email}`);
    return;
  }

  // انتشار عادی نباید رمز، نقش یا وضعیت مدیری را که قبلاً ساخته شده بازنشانی کند.
  // چرخش اضطراری رمز فقط با فلگ صریح و موقت انجام می‌شود.
  if (process.env.ADMIN_ROTATE_PASSWORD === "true") {
    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.adminUser.update({ where: { id: existing.id }, data: { passwordHash } });
    console.log(`✓ production admin password rotated: ${email}`);
    return;
  }

  throw new Error(
    "ADMIN_SEED_PASSWORD does not match the stored admin password. Run once with ADMIN_ROTATE_PASSWORD=true to rotate it, then disable the flag.",
  );
}

main()
  .catch((error) => {
    console.error("Failed to ensure production admin user:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
