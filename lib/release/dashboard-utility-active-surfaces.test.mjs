import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";

test("animated dashboard utility tiles fill with their own solid active colors", async () => {
  const shell = await fs.readFile(path.join(process.cwd(), "components/dashboard/DashboardShell.tsx"), "utf8");
  const palettes = [
    { tone: "violet", color: "violet", surface: "#ede9fe", border: "#ddd6fe", view: "account" },
    { tone: "emerald", color: "emerald", surface: "#ecfdf5", border: "#d1fae5", view: "support" },
    { tone: "amber", color: "amber", surface: "#fffbeb", border: "#fef3c7", view: "invite" },
  ];

  for (const palette of palettes) {
    const start = shell.indexOf(`  ${palette.tone}: {`, shell.indexOf("const utilityTones:"));
    const end = shell.indexOf("\n  },", start);
    assert.ok(start >= 0 && end > start, `${palette.tone} palette must exist`);
    const definition = shell.slice(start, end);
    assert.ok(definition.includes(`hoverBg: "hover:border-${palette.color}-200 hover:bg-${palette.color}-100/90"`));
    assert.ok(definition.includes(`activeBg: "is-active border-${palette.color}-${palette.tone === "violet" ? "200" : "100"} bg-${palette.color}-${palette.tone === "violet" ? "100" : "50"} text-${palette.color}-800`));
    assert.ok(definition.includes(`activeSurface: "${palette.surface}"`));
    assert.ok(definition.includes(`activeBorder: "${palette.border}"`));
    assert.ok(shell.includes(`view: "${palette.view}"`));
  }

  const grid = shell.slice(shell.indexOf("function SidebarUtilityGrid({"), shell.indexOf("function SidebarContent({"));
  assert.ok(grid.includes('const active = pathname === "/me" && view === item.view;'));
  assert.ok(grid.includes('aria-current={active ? "page" : undefined}'));
  assert.ok(grid.includes("style={active ? { backgroundColor: tone.activeSurface, borderColor: tone.activeBorder } : undefined}"));
  assert.ok(grid.includes("active && tone.activeBg"));
  assert.ok(grid.includes("<UtilityMotionLayers tone={item.tone} />"));
  assert.ok(grid.includes('className="dashboard-utility-tile group relative flex h-[96px] w-full'), "logout styling must remain independent");
});
