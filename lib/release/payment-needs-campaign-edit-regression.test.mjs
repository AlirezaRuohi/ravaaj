import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const source = (path) => readFileSync(path, "utf8");

test("receipt uploader is a styled accessible control and uses the server-issued order code", () => {
  const client = source("app/(checkout)/payment/card-to-card/[id]/CardTransferClient.tsx");
  const details = source("app/api/me/wallet/card-to-card/[id]/route.ts");
  const upload = source("app/api/me/wallet/card-to-card/[id]/receipt/route.ts");
  assert.match(client, /cursor-pointer.*hover:border-violet-500/);
  assert.match(client, /aria-label="انتخاب فایل رسید پرداخت"/);
  assert.match(client, /type="file"[^>]*className="sr-only"/);
  assert.match(client, /transfer\.orderCode/);
  assert.doesNotMatch(client, /setReference|body\.append\("reference"/);
  assert.match(details, /orderCode: payment\.orderCode/);
  assert.match(upload, /form\.has\("reference"\)/);
  assert.match(upload, /transferReference: null/);
});

test("wallet editable topup amount uses shared thousands-separator input", () => {
  const wallet = source("app/(dashboard)/me/_components/WalletDashboardPanel.tsx");
  assert.match(wallet, /import MoneyInput from "@\/components\/forms\/MoneyInput"/);
  assert.match(wallet, /<MoneyInput\s+value=\{amountInput\}\s+onValueChange=\{setAmountInput\}/);
});

test("need edits send structured arrays and never require eight solutions", () => {
  const client = source("app/(dashboard)/me/MeDashboardClient.tsx");
  const validation = source("lib/needs/submission-validation.ts");
  assert.match(client, /currentSolutions: needCurrentSolutionsFromText\(normalized\.currentSolutionsText\)/);
  assert.match(client, /relatedProducts: needRelatedProductsFromText\(normalized\.relatedProductsText\)/);
  assert.match(client, /similarNeeds: needSimilarNeedsFromText\(normalized\.similarNeedsText\)/);
  assert.match(client, /timelineSteps: needTimelineFromText\(normalized\.timelineStepsText\)/);
  assert.match(client, /maxRows=\{8\} fields=\{NEED_CURRENT_SOLUTION_EDITOR_FIELDS\}/);
  assert.match(validation, /input\.currentSolutions\.length > 8/);
  assert.doesNotMatch(validation, /input\.currentSolutions\.length < 8/);
});

test("creator campaign management has an edit route and no redirect loop", () => {
  const panel = source("app/(dashboard)/me/_components/CampaignsDashboardPanel.tsx");
  const page = source("app/(dashboard)/me/hamrahi/[slug]/page.tsx");
  const edit = source("components/creator/CampaignSubmitForm.tsx");
  assert.match(panel, /<CampaignManageDetail/);
  assert.match(panel, /\/me\/hamrahi\/\$\{encodeURIComponent\(slug\)\}\/edit/);
  assert.match(source("app/(dashboard)/me/hamrahi/[slug]/edit/page.tsx"), /editSlug=\{slug\}/);
  assert.doesNotMatch(panel, /window\.location\.replace/);
  assert.match(page, /new URLSearchParams\(\{ view: "campaigns" \}\)/);
  assert.match(page, /destination\.set\("manage", slug\.trim\(\)\)/);
  assert.match(page, /redirect\(\`\/me\?\$\{destination\.toString\(\)\}\`\)/);
  assert.match(edit, /method: isEditing \? "PATCH" : "POST"/);
});

test("admin need editor allows previously persisted records without an owner assignment", () => {
  const admin = source("app/admin/_components/ContentAdminClient.tsx");
  assert.match(admin, /ownerId: draft\.id \|\| draft\.ownerId\.trim\(\)/);
  assert.match(admin, /maxRows=\{8\}/);
});