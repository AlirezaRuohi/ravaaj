import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (file) => readFile(file, "utf8");

test("draft resume uses the first incomplete step and keeps review blockers visible", async () => {
  const source = await read("components/creator/ProductSubmitForm.tsx");
  assert.match(source, /return issues\.reduce\(\(first, issue\) => Math\.min\(first, issue\.step\), STEPS\.length - 1\)/);
  assert.match(source, /onClick=\{isFinal \? onSubmit : onNext\}\s+disabled=\{loading\}/);
  assert.match(source, /missingFields\.map\(\(message, index\)/);
  assert.match(source, /پیش‌نویس ذخیره شد؛ هنوز ارسال نشده/);
  assert.ok(source.includes('/creator/products/${encodeURIComponent(draftSlug)}/edit'));
});

test("draft metrics contain only validator field codes and stop at the successful status transition", async () => {
  const source = await read("lib/data/products.ts");
  assert.match(source, /firstSavedAsDraftAt: new Date\(\)\.toISOString\(\)/);
  assert.match(source, /draftPublicationBlockers:[\s\S]{0,200}\.map\(\(\{ field \}\) => field\)/);
  assert.match(source, /data\.status = ReviewStatus\.pending_review;\s+if \(p\.status === ReviewStatus\.draft\) \{\s+meta\.submittedFromDraftAt/);
  assert.match(source, /delete meta\.draftPublicationBlockers;/);
});

test("first in-app detail open is scoped, idempotent, and distinct from marking read", async () => {
  const panel = await read("app/(dashboard)/me/_components/NotificationCenterPanel.tsx");
  const route = await read("app/api/me/notifications/route.ts");
  const db = await read("lib/data/notifications.ts");
  assert.match(panel, /entry\.intersectionRatio >= 0\.5/);
  assert.match(panel, /document\.visibilityState !== "visible"/);
  assert.match(panel, /\}, 750\);/);
  assert.match(panel, /action: "detail-opened", notificationId: detailId/);
  assert.match(panel, /JSON\.stringify\(\{ all: true \}\)/);
  assert.ok(route.indexOf("await dbRecordNotificationDetailOpen(userId, id)") < route.indexOf("await dbMarkNotificationsRead("));
  assert.match(db, /where: \{ userId, id, firstDetailOpenedAt: null \}/);
  assert.match(db, /data: \{ firstDetailOpenedAt: new Date\(\) \}/);
});
