import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFile(path.join(root, file), "utf8");

test("supported campaigns provide persistent grid and list views", async () => {
  const panel = await read("app/(dashboard)/me/_components/CampaignTrackingDashboardPanel.tsx");
  const controls = await read("app/(dashboard)/me/_components/DashboardCollectionUi.tsx");
  const data = await read("lib/data/campaign-tracking.ts");
  assert.match(panel, /usePersistentCollectionView\("rawag-supported-campaign-layout"\)/);
  assert.match(controls, /export type DashboardCollectionView = "grid" \| "list"/);
  assert.match(controls, /aria-pressed=\{view === "grid"\}/);
  assert.match(controls, /aria-pressed=\{view === "list"\}/);
  assert.match(panel, /campaign\.detailHref/);
  assert.match(panel, /<article className="group dashboard-card relative/);
  assert.match(panel, /className="absolute inset-0 z-10/);
  assert.match(panel, /جزئیات حمایت/);
  assert.match(panel, /مشاهده جزئیات/);
  assert.match(data, /detailHref: `\/me\/campaign-tracking\/\$\{campaign\.slug\}`/);
  assert.match(panel, /مجموع حمایت من/);
  assert.match(panel, /وضعیت تحویل/);
});

test("supported campaign detail is protected and belongs to the signed-in supporter", async () => {
  const page = await read("app/(dashboard)/me/campaign-tracking/[slug]/page.tsx");
  const data = await read("lib/data/campaign-tracking.ts");
  assert.match(page, /getSessionUserId\(\)/);
  assert.match(page, /redirect\(`\/auth2\?next=/);
  assert.match(page, /getUserTrackedCampaign\(userId, slug\)/);
  assert.match(page, /if \(!campaign\) notFound\(\)/);
  assert.match(data, /where: \{\s*userId,/);
  assert.match(data, /allSlugs\.has\(normalizedSlug\)/);
  assert.match(data, /campaignPaymentContributionAmount/);
  assert.match(data, /campaignPaymentShippingAmount/);
});

test("supported campaign detail covers payments gifts delivery roadmap and updates", async () => {
  const client = await read("app/(dashboard)/me/campaign-tracking/[slug]/SupportedCampaignDetailClient.tsx");
  assert.match(client, /پرداخت‌ها و هدیه‌های من/);
  assert.match(client, /مسیر ساخت همراهی/);
  assert.match(client, /آپدیت‌های سازنده/);
  assert.match(client, /کد رهگیری/);
  assert.match(client, /مقصد تحویل/);
  assert.match(client, /صفحه عمومی همراهی/);
  assert.match(client, /همه پرداخت‌ها/);
});

test("creator campaign dashboard quick links and card actions share the authorized management view", async () => {
  const dashboard = await read("app/(dashboard)/me/MeDashboardClient.tsx");
  const page = await read("app/(dashboard)/me/hamrahi/[slug]/page.tsx");
  const panel = await read("app/(dashboard)/me/_components/CampaignsDashboardPanel.tsx");
  const api = await read("app/api/me/campaigns/route.ts");
  assert.match(dashboard, /`\/me\?view=campaigns&manage=\$\{encodeURIComponent\(item\.slug\)\}`/);
  assert.match(panel, /new URLSearchParams\(\{ view: "campaigns", manage: slug \}\)/);
  assert.match(panel, /<CampaignManageDetail/);
  assert.match(api, /canManageWorkspaceContent\(activeMembership\.role\)/);
  assert.match(page, /redirect\(\`\/me\?\$\{destination\.toString\(\)\}\`\)/);
});
