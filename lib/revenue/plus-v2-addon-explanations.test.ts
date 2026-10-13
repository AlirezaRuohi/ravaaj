import assert from "node:assert/strict";
import test from "node:test";
import { PLUS_ADDONS } from "./plus-v2-addons";
import { PLUS_ADDON_EXPLANATIONS } from "./plus-v2-addon-explanations";

test("each of the 18 real services has unique, complete customer-facing guidance", () => {
  assert.equal(PLUS_ADDONS.length, 18);
  const ids = new Set(PLUS_ADDONS.map(x => x.id));
  assert.equal(ids.size, 18);
  assert.deepEqual(Object.keys(PLUS_ADDON_EXPLANATIONS).sort(), [...ids].sort());
  for (const addon of PLUS_ADDONS) {
    const description = PLUS_ADDON_EXPLANATIONS[addon.id];
    assert.ok(description, `missing ${addon.id}`);
    assert.ok(description.audience.length >= 60, `short audience: ${addon.id}`);
    assert.ok(description.result.length >= 50, `unclear deliverable: ${addon.id}`);
    assert.equal(description.benefits.length, 3, `benefit count: ${addon.id}`);
    for (const benefit of description.benefits) {
      assert.ok(benefit.length >= 35, `short benefit: ${addon.id}`);
    }
    assert.ok(description.steps.length >= 70, `short workflow: ${addon.id}`);
    assert.ok(description.conditions.length >= 85, `short conditions: ${addon.id}`);
    assert.equal(addon.image.endsWith(".webp"), true);
  }
});

test("pending checkout and non-guaranteed outcomes are disclosed appropriately", () => {
  assert.match(PLUS_ADDON_EXPLANATIONS["content-boost"].conditions, /تضمین نمی‌شود/);
  assert.match(PLUS_ADDON_EXPLANATIONS["advanced-analytics-report"].conditions, /تضمین نمی‌شود/);
  assert.match(PLUS_ADDON_EXPLANATIONS["article-with-link"].conditions, /تضمین نمی‌شود/);
  assert.match(PLUS_ADDON_EXPLANATIONS["followers-campaign"].conditions, /رضایت/);
  assert.match(PLUS_ADDON_EXPLANATIONS["prelaunch-chat"].conditions, /سازنده/);
  assert.match(PLUS_ADDON_EXPLANATIONS["message-credit"].conditions, /فعال نیست/);
});
