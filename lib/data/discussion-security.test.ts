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

  assert.match(products, /entityType: "product",[\s\S]*entitySlug: slug,[\s\S]*userId: input\.userId!/);
  assert.match(products, /entityType: "need",[\s\S]*entitySlug: slug,[\s\S]*userId: input\.userId!/);
  assert.match(products, /userRole: isMaker \? "سازنده" : "کاربر"/);
  assert.match(
    products,
    /const canManageEntity = await userCanManageOwnedEntity\(\{[\s\S]*ownerWorkspaceId,[\s\S]*legacyOwnerUserId,[\s\S]*\}\);/,
  );
  assert.match(products, /const isMaker = await isPublicEntityContributorUser/);

  assert.match(campaigns, /const actorCanManage = input\.userId \? await canManageCampaignEntity/);
  assert.match(campaigns, /const isPublicContributor = input\.userId[\s\S]*isPublicEntityContributorUser/);
  assert.match(campaigns, /userRole: input\.isAdmin \? "ادمین" : isPublicContributor \? "سازنده" : "کاربر"/);

  assert.doesNotMatch(products, /userRole: input\.role\?\.trim\(\)/);
  assert.doesNotMatch(campaigns, /userRole: cleanText\(input\.role\)/);
});

