import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const url = new URL(process.env.DATABASE_URL);
assert.equal(url.hostname, "127.0.0.1", "Use a local fixture database.");
assert.equal(url.pathname, "/ravaaj_dashboard_qa");
const password = process.env.DASHBOARD_QA_PASSWORD;
assert.ok(typeof password === "string" && password.length >= 12, "Provide a test account password.");
const db = new PrismaClient();
(async () => {
  const passwordHash = await bcrypt.hash(password, 12);
  for (const [id, name] of [["ravaajqaalpha", "Alpha"], ["ravaajqabravo", "Bravo"]]) {
    await db.user.upsert({ where: { id }, update: { passwordCredential: { upsert: { create: { passwordHash }, update: { passwordHash } } } }, create: {
      id, name: "Dashboard QA " + name, username: id, email: id + "@example.test",
      emailVerifiedAt: new Date(), profileCompleted: true,
      passwordCredential: { create: { passwordHash } },
    } });
    for (const scope of ["personal", "organization"]) {
      const ws = id + scope;
      await db.workspace.upsert({ where: { id: ws }, update: {}, create: {
        id: ws, type: scope, displayName: name + " " + scope, slug: ws, createdByUserId: id,
        members: { create: { userId: id, role: "owner" } },
      } });
      await db.product.upsert({ where: { slug: ws }, update: {}, create: {
        slug: ws, title: name + " " + scope + " fixture product", status: "published",
        ownerWorkspaceId: ws, creatorId: id, createdByUserId: id,
      } });
    }
  }
})().finally(() => db.$disconnect()).catch(err => { console.error(err); process.exitCode=1; });
