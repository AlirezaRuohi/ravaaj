import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("admin identity uses users and organization workspaces instead of a creator entity", async () => {
  const [config, shell, creatorsPage, creatorDetailPage] = await Promise.all([
    read("app/admin/_lib/admin-config.ts"),
    read("app/admin/_components/AdminShell.tsx"),
    read("app/admin/creators/page.tsx"),
    read("app/admin/creators/[id]/page.tsx"),
  ]);

  assert.match(config, /slug:\s*"organizations"[\s\S]*?title:\s*"سازمان‌ها"/);
  assert.match(config, /همه افراد رواج؛ هر کاربر می‌تواند محصول، نیاز یا همراهی ایجاد کند/);
  assert.doesNotMatch(config, /slug:\s*"creators"/);
  assert.match(shell, /organizations:\s*Building2/);
  assert.doesNotMatch(shell, /creators:\s*UserCircle/);
  assert.match(creatorsPage, /redirect\("\/admin\/organizations"\)/);
  assert.match(creatorDetailPage, /redirect\("\/admin\/organizations"\)/);
});

test("registration no longer asks for a maker or creator role", async () => {
  const [auth, auth2, completeForm, completeRoute, verification] = await Promise.all([
    read("components/auth/AuthFlowClient.tsx"),
    read("app/auth2/AuthFlowClient.tsx"),
    read("components/auth/CompleteProfileForm.tsx"),
    read("app/api/auth/complete-profile/route.ts"),
    read("app/api/me/creator-verification/route.ts"),
  ]);

  for (const source of [auth, auth2, completeForm]) {
    assert.doesNotMatch(source, /نقش شما|نقش تو در رواج/);
    assert.doesNotMatch(source, /setRole\(|role:\s*role\b/);
  }
  assert.doesNotMatch(completeRoute, /validateRole|body\.role/);
  assert.match(completeRoute, /role:\s*"explorer"/);
  assert.doesNotMatch(verification, /user\.update[\s\S]*?role:/);
  assert.doesNotMatch(verification, /select:\s*\{[^}]*role:\s*true/);
});

test("admin user management does not expose or persist the legacy creator role", async () => {
  const [usersUi, userDetail, store, coreQuery] = await Promise.all([
    read("app/admin/_components/UserAdminClient.tsx"),
    read("app/admin/_components/UserDetailClient.tsx"),
    read("lib/admin/store.ts"),
    read("lib/admin/core-entity-query.ts"),
  ]);

  assert.doesNotMatch(usersUi, /ROLE_OPTIONS|QuickRoleButtons|userRole:\s*/);
  assert.doesNotMatch(usersUi, /نقش و وضعیت|نقش، دسترسی و امنیت/);
  assert.doesNotMatch(userDetail, /maker|both|سازنده و همراه/);
  assert.doesNotMatch(store, /function normalizeCoreUserRole|function userRoleLabel/);
  assert.match(store, /role:\s*"explorer"/);
  assert.match(store, /delete data\.userRole/);
  assert.doesNotMatch(coreQuery, /role:\s*row\.role/);
  assert.match(coreQuery, /withoutLegacyUserRole/);
});

test("organization admin operations are backed by Workspace, verification and payout records", async () => {
  const [query, store, rbac] = await Promise.all([
    read("lib/admin/core-entity-query.ts"),
    read("lib/admin/store.ts"),
    read("lib/auth/admin-rbac.ts"),
  ]);

  assert.match(query, /async function organizationPage/);
  assert.match(query, /w\."type"::text = 'organization'/);
  assert.match(query, /organization_profiles/);
  assert.match(query, /workspace_members/);
  assert.match(query, /payout_accounts/);
  assert.match(store, /entity === "organizations" && params\.decisionType === "verify"/);
  assert.match(store, /entity === "organizations" && \["verify_settlement", "reject_settlement"\]/);
  assert.match(store, /entity === "organizations" && \["restrict", "activate"\]/);
  assert.match(rbac, /organizations:\s*\{\s*title:\s*"سازمان‌ها"/);
  assert.match(rbac, /"organizations\.\*"/);
  assert.doesNotMatch(rbac, /^\s*creators:\s*\{/m);
});

test("legacy Creator and UserRole storage remain only for backward-compatible migration", async () => {
  const schema = await read("prisma/schema.prisma");
  assert.match(schema, /Legacy compatibility only\. Product\/campaign creation is no longer gated by this value\.[\s\S]*?enum UserRole \{/);
  assert.match(schema, /role\s+UserRole\?[^\r\n]*legacy profile classification; not an authorization role/);
  assert.match(schema, /model Creator \{/);
  assert.match(schema, /@@map\("creators"\)/);
});
