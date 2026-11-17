import assert from "node:assert/strict";
import test from "node:test";
import { notificationEventDefinition } from "@/lib/notifications/catalog";
import { buildNotificationCopy } from "@/lib/notifications/templates";
import { persistContentEditSubmittedEvent } from "@/lib/notifications/business-events";

for (const [kind, label] of [
  ["product", "محصول"],
  ["need", "نیاز"],
  ["campaign", "همراهی"],
] as const) {
  test(`admin email is enabled for a user edit of ${kind}`, () => {
    const type = `admin.content.${kind}.edited`;
    const def = notificationEventDefinition(type);
    assert.equal(def.category, "admin_operations");
    assert.equal(def.defaultChannels.ADMIN.email, true);
    assert.equal(def.defaultChannels.ADMIN.in_app, true);
    assert.equal(def.defaultChannels.USER.email, false);
    const copy = buildNotificationCopy(type, {
      title: "نمونه",
      targetHref: "/admin/product-edits/CER-123",
      changedFieldCount: 3,
    }, "ADMIN");
    assert.ok(copy.title.includes(label));
    assert.ok(copy.title.includes("نمونه"));
    assert.ok(copy.body.includes("۳"));
    assert.equal(copy.targetHref, "/admin/product-edits/CER-123");
    assert.equal(copy.ctaLabel, "بررسی درخواست ویرایش");
  });
}

test("edit notification is durably queued only for configured admin recipients", async () => {
  let notification: Record<string, unknown> | null = null;
  let deliveredTo: Array<{ adminId: string | null; channel: string }> = [];
  let jobQueued = false;
  const tx = {
    notificationPolicy: {
      findUnique: async () => ({ settings: { adminRecipientIds: ["admin-1"] } }),
    },
    adminUser: {
      findMany: async () => [{
        id: "admin-1",
        status: "active",
        role: "admin",
        permissions: ["products.edit_review"],
      }],
    },
    notificationEvent: {
      findUnique: async () => null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        notification = { id: "event-1", ...data };
        return notification;
      },
    },
    notificationDelivery: {
      createMany: async ({ data }: { data: Array<{ adminId: string | null; channel: string }> }) => {
        deliveredTo = data;
        return { count: data.length };
      },
    },
    backgroundJob: {
      upsert: async () => { jobQueued = true; return {}; },
    },
  } as unknown as Parameters<typeof persistContentEditSubmittedEvent>[0];

  const result = await persistContentEditSubmittedEvent(tx, {
    kind: "campaign",
    entityId: "campaign-1",
    entitySlug: "test-campaign",
    title: "نمونه همراهی",
    ownerUserId: "user-1",
    actorUserId: "user-1",
    requestId: "CER-123",
    changedFields: ["title", "description"],
  });

  assert.equal(result.created, true);
  const saved = notification as Record<string, unknown> | null;
  assert.ok(saved);
  assert.equal(saved.type, "admin.content.campaign.edited");
  assert.ok(String(saved.eventKey).includes("CER-123"));
  assert.equal((saved.payload as Record<string, unknown>).targetHref, "/admin/product-edits/CER-123");
  assert.equal(deliveredTo.length, 4);
  assert.equal(deliveredTo.filter((row) => row.channel === "email" && row.adminId === "admin-1").length, 1);
  assert.equal(jobQueued, true);
});
