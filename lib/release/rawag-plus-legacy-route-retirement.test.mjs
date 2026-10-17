import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
const path=x=>new URL("../../"+x,import.meta.url);
const read=x=>readFileSync(path(x),"utf8");
test("member Plus routes are canonical and the old page tree is removed",()=>{
  for(const name of ["usage","subscriptions","growth","discover","addons","payment"])
    assert.ok(existsSync(path("app/(dashboard)/me/plus/"+name+"/page.tsx")));
  assert.ok(!existsSync(path("app/(dashboard)/me/revenue/plus-v2/page.tsx")));
  assert.ok(!existsSync(path("app/rawag-plus-preview/page.tsx")));
  assert.ok(!existsSync(path("app/plus-v2-preview/page.tsx")));
  assert.ok(!existsSync(path("app/admin/plus-v2/addons/page.tsx")));
  assert.ok(!read("app/(dashboard)/me/plus/PlusDashboardClient.tsx").includes("امکان در پلن شما"));
});
test("old Plus links safely redirect without reintroducing duplicate app pages",()=>{
  const cfg=read("next.config.ts");
  for(const route of ["/rawag-plus-preview","/plus-v2-preview","/me/revenue/plus-v2","/me/revenue/plus-v2/subscriptions","/me/revenue/plus-v2/discover","/me/revenue/plus-v2/growth"])
    assert.ok(cfg.includes('source: "'+route+'"'),"redirect "+route);
  assert.ok(cfg.includes('destination: "/me/plus/usage"'));
  assert.ok(cfg.includes('destination: "/pricing"'));
});
test("new member pages preserve API backed usage and subscription features",()=>{
 assert.ok(read("app/(dashboard)/me/plus/usage/PlusV2UsageClient.tsx").includes("/api/me/revenue/plus-v2/usage"));
 assert.ok(read("app/(dashboard)/me/plus/subscriptions/PlusV2TermQuote.tsx").includes("/api/me/revenue/plus-v2/quote"));
 assert.ok(read("app/(dashboard)/me/plus/growth/GrowthServicesClient.tsx").includes("/api/me/revenue/plus-v2/growth"));
});
