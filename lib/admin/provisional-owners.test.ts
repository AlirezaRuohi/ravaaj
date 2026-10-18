import assert from "node:assert/strict";
import { test } from "node:test";
import type { Prisma } from "@prisma/client";
import { createProvisionalOwnerInTransaction, validateProvisionalOwner } from "./provisional-owners";

test("contactless owner retains null identities, a name, and no synthetic credentials", () => {
  const owner = validateProvisionalOwner({ name: "فاطمه احمدی" });
  assert.equal(owner.name, "فاطمه احمدی");
  assert.equal(owner.phone, null);
  assert.equal(owner.email, null);
  assert.equal(owner.avatar, null);
  assert.throws(() => validateProvisionalOwner({ name: "فاطمه", email: "invalid" }), /ایمیل/);
  assert.throws(() => validateProvisionalOwner({ name: "" }), /نام/);
});

test("two identical display names create separate unclaimed identities and personal workspaces", async () => {
  const users: Array<{ id: string; name: string; createdAt: Date }> = [];
  const profiles: Array<Record<string, unknown>> = [];
  const identities: Array<Record<string, unknown>> = [];
  const workspaces: Array<Record<string, unknown>> = [];
  const db = {
    user: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const user = { id: `owner-${users.length + 1}`, name: String(data.name), createdAt: new Date("2026-10-18T00:00:00.000Z") };
        assert.equal(data.phone, null);
        assert.equal(data.email, null);
        assert.equal(data.status, "active");
        users.push(user);
        return user;
      },
      findUnique: async ({ where }: { where: { id: string } }) => {
        const user = users.find((entry) => entry.id === where.id);
        return user ? { ...user, username: null, avatar: null, bio: null } : null;
      },
    },
    workspaceMember: { findFirst: async () => null },
    workspace: {
      findUnique: async () => null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        workspaces.push(data);
        return { id: String(data.id), ...data };
      },
    },
    workspaceSlugAlias: { findUnique: async () => null },
    userPublicProfile: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        identities.push(data);
        return data;
      },
    },
    adminRecord: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        profiles.push(data);
        return data;
      },
    },
  } as unknown as Prisma.TransactionClient;

  const a = await createProvisionalOwnerInTransaction(db, { name: "مریم" }, { actorAdminId: "admin-1" });
  const b = await createProvisionalOwnerInTransaction(db, { name: "مریم" }, { actorAdminId: "admin-1" });

  assert.notEqual(a.userId, b.userId);
  assert.notEqual(a.workspaceId, b.workspaceId);
  assert.equal(users.length, 2);
  assert.equal(workspaces.length, 2);
  assert.equal(profiles.length, 2);
  assert.equal(identities.length, 2);
  assert.deepEqual(profiles.map((entry) => (entry.data as Record<string, unknown>).claimStatus), ["unclaimed", "unclaimed"]);
  assert.deepEqual(identities.map((entry) => entry.visibility), ["private", "private"]);
  assert.equal((profiles[0].data as Record<string, unknown>).createdByAdminId, "admin-1");
  assert.equal((profiles[1].data as Record<string, unknown>).phone, null);
});
