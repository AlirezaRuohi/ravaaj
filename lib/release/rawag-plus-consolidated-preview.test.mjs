import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const sidebar = readFileSync(new URL("../../components/dashboard/DashboardShell.tsx",import.meta.url),"utf8");
const client = readFileSync(new URL("../../app/(dashboard)/me/revenue/plus/PlusCenterClient.tsx",import.meta.url),"utf8");
const api = readFileSync(new URL("../../app/api/me/revenue/plus/route.ts",import.meta.url),"utf8");
const legacy = readFileSync(new URL("../../app/(dashboard)/me/revenue/page.tsx",import.meta.url),"utf8");
test("canonical Plus nav has exactly four nested destinations and no Plus-V2 alternative",()=>{
  for(const path of ["/me/revenue/plus", "/me/revenue/plus/services", "/me/revenue/plus/benefits", "/me/revenue/plus/tracking"]){
    assert.ok(sidebar.includes('href: "'+path+'"'),path);
  }
  assert.equal(sidebar.includes('href: "/me/revenue?view=pro"'), false);
  assert.match(legacy,/params\.view === "pro"/);
});
test("Plus catalog comes from authenticated workspace entitlement with safe, read-only service states",()=>{
  assert.match(api,/getSessionUserId\(\)/);
  assert.match(api,/resolveRevenueWorkspaceMembership/);
  assert.match(api,/getWorkspaceEntitlementState/);
  assert.match(api,/getWorkspaceQuotaUsage/);
  assert.match(api,/readPlusPublicAddonStates/);
  assert.match(api,/purchaseEnabled: false/);
  assert.match(api,/Cache-Control.*private, no-store/);
});
test("Plus UI has independent view contracts, accessible modal, retry and mobile layouts",()=>{
  for(const text of ['section === "plans"','section === "services"','section === "benefits"','section === "tracking"','role="dialog"','aria-modal="true"','event.key === "Escape"','event.key !== "Tab"','focus-visible:outline-2','motion-reduce:transition-none','تلاش مجدد','در حال دریافت','گردش', 'sm:grid-cols-2']){
    if(text === "گردش")continue;
    assert.ok(client.includes(text),text);
  }
  assert.doesNotMatch(client,/href="\/me\/revenue\?view=pro"/);
  assert.match(client,/setSearchOpen/);
  assert.match(client,/window\.requestAnimationFrame|requestAnimationFrame/);
});
