import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = async (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("admin shell uses the new accessible operations layout and real route search", async () => {
  const shell = await read("app/admin/_components/AdminShell.tsx");
  const css = await read("app/admin/admin.css");

  assert.match(shell, /href="#admin-main" className="admin-skip-link"/);
  assert.match(shell, /id="admin-main" tabIndex=\{-1\}/);
  assert.match(shell, /className="admin-nav-search"/);
  assert.match(shell, /const resultListId = useId\(\)/);
  assert.match(shell, /aria-controls=\{resultListId\}/);
  assert.match(shell, /aria-expanded=\{expanded\}/);
  assert.match(shell, /routes\.filter\(\(route\)/);
  assert.match(shell, /absolute inset-y-0 right-0/);
  assert.doesNotMatch(shell, /جستجوی سراسری: user_id/);
  assert.doesNotMatch(shell, /<Bell/);

  assert.match(css, /\.admin-surface,\s*\.admin-auth-surface \{/);
  assert.match(css, /\.admin-surface button:focus-visible/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.doesNotMatch(css, /^body\s*\{/m);
});

test("admin dashboard prioritizes real work instead of developer-facing showcase panels", async () => {
  const dashboard = await read("app/admin/_components/DashboardClient.tsx");
  const list = await read("app/admin/_components/EntityListClient.tsx");

  assert.match(dashboard, /اولویت‌های امروز/);
  assert.match(dashboard, /دسترسی سریع/);
  assert.match(dashboard, /تصمیم‌های حساس/);
  assert.match(dashboard, /role="alert"/);
  assert.match(dashboard, /تلاش دوباره/);
  assert.doesNotMatch(dashboard, /Command Center|Production Gates|Queue Health|حس بصری رواج|نقشه صفحات پنل/);

  assert.match(list, /<FilterBar/);
  assert.match(list, /<AdminTable/);
  assert.doesNotMatch(list, /ListWorkbench|Saved View|API فعال|Audit-ready/);
});

test("admin information architecture keeps needs separate from ideas", async () => {
  const config = await read("app/admin/_lib/admin-config.ts");
  assert.match(config, /slug: "needs", entity: "needs", title: "نیازها"/);
  assert.match(config, /مسئله‌های واقعی کاربران، زمینه و تجربه مسئله/);
  assert.doesNotMatch(config, /title: "نیازها و ایده‌ها"|نیاز و ایده یکی هستند/);
});

test("admin-only stylesheet and route loading remain scoped to the admin surface", async () => {
  const css = await read("app/admin/admin.css");
  const loading = await read("app/admin/loading.tsx");
  const layout = await read("app/admin/layout.tsx");

  assert.match(layout, /import "\.\/admin\.css"/);
  assert.match(loading, /در حال آماده‌سازی پنل مدیریت/);
  assert.match(loading, /aria-busy="true"/);
  assert.match(css, /\.admin-surface a\[href\]/);
  assert.match(css, /\.admin-auth-surface button/);
});


test("admin login exposes an accessible password visibility control", async () => {
  const login = await read("app/system/admin-entry/AdminLoginForm.tsx");
  assert.match(login, /const \[showPassword, setShowPassword\] = useState\(false\)/);
  assert.match(login, /type=\{showPassword \? "text" : "password"\}/);
  assert.match(login, /aria-pressed=\{showPassword\}/);
  assert.match(login, /نمایش رمز عبور/);
  assert.match(login, /onSubmit=\{submit\}/);
  assert.match(login, /autoComplete="current-password"/);
});

test("user destructive copy matches soft-delete policy", async () => {
  const primitives = await read("app/admin/_components/AdminPrimitives.tsx");
  assert.match(primitives, /entity === "users"/);
  assert.match(primitives, /حذف نرم/);
  assert.doesNotMatch(primitives, /این عملیات غیرقابل بازگشت است؛ رکورد حذف می‌شود/);
});

test("admin primitives preserve native section attributes and shortcut tones stay narrow", async () => {
  const primitives = await read("app/admin/_components/AdminPrimitives.tsx");
  const dashboard = await read("app/admin/_components/DashboardClient.tsx");

  assert.match(primitives, /HTMLAttributes<HTMLElement>/);
  assert.match(primitives, /<section \{\.\.\.props\} className=\{cn\("admin-card", className\)\}>/);
  assert.match(dashboard, /const items: Shortcut\[\] = \[/);
  assert.match(dashboard, /return items\.filter\(\(item\) => allowedSlugs\.includes\(item\.slug\)\)/);
});
