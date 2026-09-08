import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("public product and need discussions only expose published rows", () => {
  const source = readFileSync(new URL("./products.ts", import.meta.url), "utf8");
  assert.match(source, /productId: p\.id, moderationStatus: "published", deletedAt: null/);
  assert.match(source, /needId: need\.id, moderationStatus: "published", deletedAt: null/);
});

test("discussion badges use public contributor consent while moderation keeps private workspace authorization", () => {
  const products = readFileSync(new URL("./products.ts", import.meta.url), "utf8");
  const campaigns = readFileSync(new URL("./campaigns.ts", import.meta.url), "utf8");

  assert.match(
    products,
    /isPublicEntityContributorUser\(\{[\s\S]*entityType: "product",[\s\S]*entitySlug: slug,[\s\S]*userId: input\.userId!/[\s\S]*userRole: isMaker \? "سازنده" : "کاربر"/,
  );
  assert.match(
    products,
    /isPublicEntityContributorUser\(\{[\s\S]*entityType: "need",[\s\S]*entitySlug: slug,[\s\S]*userId: input\.userId!/[\s\S]*userRole: isMaker \? "سازنده" : "کاربر"/,
  );
  assert.match(
    products,
    /const canManageEntity = await userCanManageOwnedEntity\(\{[\s\S]*ownerWorkspaceId,[\s\S]*legacyOwnerUserId,[\s\S]*\}\);[\s\S]*const isMaker = await isPublicEntityContributorUser/,
  );
  assert.match(campaigns, /const actorCanManage = input\.userId \? await canManageCampaignEntity/);
  assert.match(campaigns, /const isPublicContributor = input\.userId[\s\S]*isPublicEntityContributorUser/);
  assert.match(campaigns, /userRole: input\.isAdmin \? "ادمین" : isPublicContributor \? "سازنده" : "کاربر"/);

  assert.doesNotMatch(products, /userRole: input\.role\?\.trim\(\)/);
  assert.doesNotMatch(campaigns, /userRole: cleanText\(input\.role\)/);
});

