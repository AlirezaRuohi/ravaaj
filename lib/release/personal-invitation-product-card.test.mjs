import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const page = fs.readFileSync(path.join(process.cwd(), "app/personal-invitation/[token]/page.tsx"), "utf8");

test("personal invitation product card is fully clickable and has no nested link", () => {
  const start = page.indexOf('<a\n            href={invitation.productUrl}');
  assert.notEqual(start, -1, "product card must be an anchor using the invitation product URL");
  const end = page.indexOf("</a>", start);
  assert.notEqual(end, -1, "product card anchor must close");
  const card = page.slice(start, end + 4);
  assert.ok(card.includes('aria-label={`مشاهده صفحه محصول ${invitation.productName}`}'));
  assert.ok(card.includes('target="_blank"'));
  assert.ok(card.includes("<Package"));
  assert.ok(card.includes("<ExternalLink"));
  assert.equal(card.split("<a").length - 1, 1, "product card must not contain nested anchors");
  assert.ok(card.includes("focus-visible:ring-4"), "the full card link must have a visible keyboard focus state");
});
