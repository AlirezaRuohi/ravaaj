import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../../"+p,import.meta.url),"utf8");
test("public addon settings separate details, sale and execution state",()=>{
 const states=read("lib/revenue/plus-public-addon-controls.ts");
 const admin=read("app/admin/rawag-plus/addons/PlusAddonAdminClient.tsx");
 const route=read("app/api/admin/rawag-plus/addons/route.ts");
 assert.ok(states.includes("standaloneSaleEnabled"));
 assert.ok(states.includes("fulfillmentReady"));
 assert.ok(admin.includes("آماده اجرا"));
 assert.ok(admin.includes("فروش تکی"));
 assert.ok(route.includes("appendAdminAudit"));
});
test("growth route uses reusable async paginated product picker",()=>{
 assert.ok(read("app/(dashboard)/me/revenue/plus-v2/growth/GrowthServicesClient.tsx").includes("<ServiceProductPicker"));
});
