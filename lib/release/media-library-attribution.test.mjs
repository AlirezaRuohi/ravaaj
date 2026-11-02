import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("media editor keeps its save and cancel actions visible while the form body scrolls", async () => {
  const source = await read("app/admin/_components/MediaAdminClient.tsx");
  assert.match(source, /h-\[calc\(100dvh-2rem\)\] max-h-\[56rem\][^\n]*flex-col/);
  assert.match(source, /grid min-h-0 flex-1 gap-4 overflow-y-auto overscroll-contain/);
  assert.match(source, /flex shrink-0 justify-end gap-2 border-t[^\n]*bg-white/);
});

test("media cards show the usage section, attached entity, content owner and uploader", async () => {
  const source = await read("app/admin/_components/MediaAdminClient.tsx");
  const management = await read("lib/admin/media-management.ts");
  assert.match(source, /بخش: \{usageLabel\(row\.usageContext\)\}/);
  assert.match(source, /اتصال به: \{ownerLabel\(row\)\}/);
  assert.match(source, /مالک محتوا: <UserReference userId=\{row\.ownerUserId\} name=\{row\.ownerUserName\} \/>/);
  assert.match(source, /بارگذاری توسط:/);
  assert.match(source, /function UserReference/);
  assert.match(source, /AdminUserIdTooltip userId=\{userId\} knownName=\{name\}/);
  assert.match(management, /export async function enrichAdminMediaRows/);
  assert.match(management, /ownerTitle,/);
  assert.match(management, /ownerUserName,/);
  assert.match(management, /ownerWorkspaceName,/);
  assert.match(management, /uploaderName,/);
});

test("media uploader name tooltip is authorized for admins who can read media", async () => {
  const route = await read("app/api/admin/user-display-name/route.ts");
  const tooltip = await read("app/admin/_components/AdminUserIdTooltip.tsx");
  assert.match(route, /"campaigns", "media"/);
  assert.match(tooltip, /onPointerEnter=\{open\}/);
  assert.match(tooltip, /role="tooltip"/);
  assert.match(tooltip, /tooltipHeight = 72/);
});

test("media list reloads enriched owner and uploader labels after upload or edit", async () => {
  const source = await read("app/admin/_components/MediaAdminClient.tsx");
  assert.match(source, /onUploaded=\{\(row\) => \{ setRows\(\(current\) => \[row, \.\.\.current\.filter\(\(x\) => x\.id !== row\.id\)\]\); void load\(\); \}\}/);
  assert.match(source, /onSaved=\{\(\) => \{ void load\(\); \}\}/);
});
