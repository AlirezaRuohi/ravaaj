import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import test from "node:test";

const load = async (file, imports, names) => {
  const source = (await readFile(file, "utf8")).replace(/^import .*;\r?\n/gm, "").replace(/^export /gm, "");
  const script = stripTypeScriptTypes(source);
  return new Function(...Object.keys(imports), script + "\nreturn { " + names.join(",") + " };")(...Object.values(imports));
};

async function model() {
  const records = [
    { id: "alice-note", userId: "alice", read: false, targetHref: "/me?view=products", dedupeKey: "notification-delivery:accepted" },
    { id: "alice-old", userId: "alice", read: true, targetHref: null, dedupeKey: "notification-delivery:legacy" },
    { id: "other-note", userId: "bob", read: false, targetHref: "/me", dedupeKey: "notification-delivery:foreign" },
    { id: "unsafe-link", userId: "alice", read: false, targetHref: "/\\outside.test", dedupeKey: "notification-delivery:unsafe" },
  ];
  const receipts = new Map();
  let batches = 0;
  const prisma = {
    notification: {
      findFirst: async ({ where }) => records.find((row) => row.id === where.id && row.userId === where.userId) ?? null,
      findMany: async ({ where }) => records.filter((row) => where.dedupeKey.in.includes(row.dedupeKey)),
      updateManyAndReturn: async ({ where }) => {
        const updated = records.filter((row) => row.userId === where.userId && !row.read && (!where.id || where.id.in.includes(row.id)));
        for (const row of updated) row.read = true;
        return updated.map(({ id }) => ({ id }));
      },
    },
    analyticsEvent: {
      createMany: async ({ data, skipDuplicates }) => {
        assert.equal(skipDuplicates, true);
        for (const row of data) if (!receipts.has(row.id)) receipts.set(row.id, row);
      },
      findMany: async ({ where }) => {
        batches += 1;
        assert.ok(where.id.in.length <= 240);
        return [...receipts.values()].filter((row) => where.id.in.includes(row.id));
      },
    },
    $transaction: (fn) => fn(prisma),
  };
  const { safeNotificationActionHref } = await load("lib/notifications/action-href.ts", {}, ["safeNotificationActionHref"]);
  const functions = await load("lib/data/notifications.ts", { prisma, safeNotificationActionHref }, [
    "dbMarkNotificationsRead", "dbRecordNotificationDetailOpen", "dbRecordNotificationActionClick", "dbReadUserDeliveryObservations",
  ]);
  return { ...functions, records, receipts, batches: () => batches };
}

test("first-party notifications use distinct, first-only receipts and check the recipient", async () => {
  const db = await model();
  await db.dbRecordNotificationDetailOpen("bob", "alice-note");
  await db.dbRecordNotificationActionClick("alice", "other-note");
  await db.dbRecordNotificationActionClick("alice", "unsafe-link");
  assert.equal(db.receipts.size, 0);
  await db.dbRecordNotificationDetailOpen("alice", "alice-note");
  const opened = [...db.receipts.values()][0];
  await db.dbRecordNotificationDetailOpen("alice", "alice-note");
  assert.equal([...db.receipts.values()][0], opened);
  assert.equal(db.records[0].read, false);
  await db.dbRecordNotificationActionClick("alice", "alice-note");
  assert.equal(db.records[0].read, false);
  await db.dbMarkNotificationsRead("alice", []);
  assert.equal(db.records[0].read, false);
  await db.dbMarkNotificationsRead("alice", ["alice-note", "other-note"]);
  await db.dbMarkNotificationsRead("alice", ["alice-note"]);
  assert.equal(db.records[0].read, true);
  assert.equal(db.records[2].read, false);
  assert.equal(db.receipts.size, 3);
  assert.ok([...db.receipts.values()].every((row) =>
    Object.keys(row).sort().join(",") === "actorUserId,createdAt,entityId,entityType,eventType,id,source"));
});

test("admin observation batch preserves legacy unknowns and ignores wrong recipient rows", async () => {
  const db = await model();
  await db.dbRecordNotificationActionClick("alice", "alice-note");
  db.receipts.set("notification-first:NOTIFICATION_FIRST_DETAIL_OPENED:alice-note", {
    id: "notification-first:NOTIFICATION_FIRST_DETAIL_OPENED:alice-note", entityId: "alice-note",
    eventType: "NOTIFICATION_FIRST_DETAIL_OPENED", actorUserId: "bob", createdAt: new Date(0),
  });
  const observations = await db.dbReadUserDeliveryObservations([
    { id: "accepted", userId: "alice" },
    { id: "legacy", userId: "alice" },
    { id: "foreign", userId: "alice" },
  ]);
  assert.equal(db.batches(), 1);
  assert.ok(observations.get("accepted").actionClickedAt);
  assert.equal(observations.get("accepted").markedRead, false);
  assert.equal(observations.get("accepted").detailOpenedAt, null);
  assert.deepEqual(observations.get("legacy"), {
    markedRead: true, markedReadAt: null, detailOpenedAt: null, actionClickedAt: null,
  });
  assert.equal(observations.has("foreign"), false);
});

test("notification POST is authenticated, separates receipt modes and rejects accidental bulk marking", async () => {
  let user = null;
  const calls = [];
  const { POST } = await load("app/api/me/notifications/route.ts", {
    NextResponse: { json: (data, init) => Response.json(data, init) },
    getSessionUserId: async () => user,
    authenticatedWriteRateLimit: async () => null,
    dbRecordNotificationDetailOpen: async (...params) => { calls.push(["open", ...params]); },
    dbRecordNotificationActionClick: async (...params) => { calls.push(["click", ...params]); },
    dbMarkNotificationsRead: async (...params) => { calls.push(["mark", ...params]); },
    dbListNotifications: async () => ({ unread: 2, notifications: [] }),
  }, ["POST"]);
  const post = (body) => POST(new Request("https://example.test/api/me/notifications", {
    method: "POST", body: JSON.stringify(body),
  }));
  assert.equal((await post({ all: true })).status, 401);
  user = "alice";
  for (const body of [{}, { ids: [] }, { ids: [123] }, { action: "unknown", notificationId: "id" },
    { action: "action-clicked", notificationId: "id", all: true }]) {
    assert.equal((await post(body)).status, 400);
  }
  assert.deepEqual(calls, []);
  assert.equal((await post({ action: "detail-opened", notificationId: "alice-note" })).status, 204);
  assert.equal((await post({ action: "action-clicked", notificationId: "alice-note" })).status, 204);
  assert.equal((await post({ ids: ["alice-note"] })).status, 200);
  assert.equal((await post({ all: true })).status, 200);
  assert.deepEqual(calls, [["open", "alice", "alice-note"], ["click", "alice", "alice-note"],
    ["mark", "alice", ["alice-note"]], ["mark", "alice", undefined]]);
});

test("the first view requires 750 ms in an active viewport; opening does not mark the item", async () => {
  const panel = await readFile("app/(dashboard)/me/_components/NotificationCenterPanel.tsx", "utf8");
  assert.match(panel, /entry\.intersectionRatio >= 0\.5/);
  assert.match(panel, /document\.visibilityState !== "visible"/);
  assert.match(panel, /\}, 750\);/);
  assert.match(panel, /const openNotification = \(item: NotificationItem\) => \{\s*setSelected\(item\);\s*\};/);
  assert.match(panel, /onClick=\{\(\) => recordNotificationActionClick\(selected\.id\)\}/);
  assert.match(panel, /علامت‌گذاری به‌عنوان خوانده‌شده/);
});

test("only the existing notification manager can receive in-app observation details", async () => {
  const route = await readFile("app/api/admin/notification-system/route.ts", "utf8");
  const panel = await readFile("app/admin/_components/NotificationPhase4AdminPanel.tsx", "utf8");
  assert.match(route, /const session=await requireManager\(\);[\s\S]{0,170}status:403/);
  assert.match(route, /row\.channel === "in_app" && row\.recipientType === "USER" && row\.userId/);
  for (const label of ["تحویل داخل رواج", "علامت‌گذاری به‌عنوان خوانده‌شده", "باز شدن جزئیات", "کلیک روی اقدام", "مشاهده ثبت نشده"]) {
    assert.ok(panel.includes(label));
  }
});
