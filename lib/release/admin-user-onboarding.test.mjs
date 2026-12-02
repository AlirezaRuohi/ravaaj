import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("user onboarding answers require admin user-read access and remain private while in draft", () => {
  const route = read("app/api/admin/users/[id]/onboarding/route.ts");
  assert.match(route, /await getAdminSession\(\)[\s\S]*?checkSlugAccess\(admin, "users", "read"\)[\s\S]*?await prisma.user.findUnique/);
  assert.match(route, /if \(!profile.completedAt\) return json\(\{ status: "draft" \}\);/);
  assert.match(route, /"Cache-Control": "private, no-store"/);
  assert.match(route, /rows: describeOnboardingAnswers\(state.answers\)/);
});

test("the admin user detail loads answers only inside its separate onboarding tab", () => {
  const detail = read("app/admin/_components/UserDetailClient.tsx");
  assert.match(detail, /id: "onboarding", label: "پاسخ‌های فرم آشنایی"/);
  assert.match(detail, /activeTab === "onboarding" \? <UserOnboardingPanel/);
});
