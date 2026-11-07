import assert from "node:assert/strict";
import test from "node:test";
import { planTicketPurge, purgeArchivedTicket } from "./ticket-purge";

function fixture(config: { messages?: number; archived?: number; preparing?: number; events?: number; status?: string } = {}) {
  const calls: string[] = [];
  const status = config.status ?? "removed";
  const db = {
    supportTicket: {
      findUnique: async () => ({ status, reply: "پاسخ نمونه", _count: { messages: config.messages ?? 3 } }),
      deleteMany: async () => { calls.push("ticket"); return { count: 1 }; },
    },
    supportMessage: { deleteMany: async () => { calls.push("messages"); return { count: 3 }; } },
    adminRecord: {
      findUnique: async (args: { where: { id?: string } }) =>
        args.where.id ? { status: "archived", recordId: "tickets:tk1" } :
          { status, data: { reply: "پاسخ مدیر", messages: [{ id: "msg1" }, { id: "tk1-init" }] } },
      count: async (args: { where: { status: string } }) =>
        args.where.status === "preparing" ? config.preparing ?? 0 : config.archived ?? 2,
      deleteMany: async (args: { where: { entity: string } }) => {
        calls.push(args.where.entity === "tickets" ? "overlay" : "archivedMessages");
        return { count: 1 };
      },
      delete: async () => { calls.push("archive"); return { id: "arch1" }; },
    },
    notificationEvent: {
      count: async () => config.events ?? 2,
      deleteMany: async () => { calls.push("events"); return { count: 2 }; },
    },
    notification: {
      count: async () => 1,
      deleteMany: async () => { calls.push("notifications"); return { count: 1 }; },
    },
  };
  return { db, calls };
}

test("all ticket-owned messages and notifications are automatic, not blockers", async () => {
  const { db } = fixture();
  const plan = await planTicketPurge(db as never, "tk1");
  assert.deepEqual(plan.blockers, []);
  assert.deepEqual(plan.automatic.map((item) => item.code), [
    "messages", "archivedMessages", "overlayMessages", "reply", "overlayReply", "events", "notifications",
  ]);
});

test("permanent ticket purge removes conversation, archived messages, overlays and notifications", async () => {
  const { db, calls } = fixture();
  const removed = await purgeArchivedTicket(db as never, "tk1", "arch1");
  assert.equal(removed, true);
  assert.deepEqual(calls, ["events", "notifications", "archivedMessages", "messages", "ticket", "overlay", "archive"]);
});

test("a pending archive blocks purge before any deletion", async () => {
  const { db, calls } = fixture({ preparing: 1 });
  const plan = await planTicketPurge(db as never, "tk1");
  assert.deepEqual(plan.blockers.map((item) => item.code), ["preparingMessages"]);
  assert.equal(await purgeArchivedTicket(db as never, "tk1", "arch1"), false);
  assert.deepEqual(calls, []);
});

test("a restored ticket blocks purge before any deletion", async () => {
  const { db, calls } = fixture({ status: "open" });
  assert.equal(await purgeArchivedTicket(db as never, "tk1", "arch1"), false);
  assert.deepEqual(calls, []);
});
