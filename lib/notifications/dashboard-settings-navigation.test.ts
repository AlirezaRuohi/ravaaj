import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeAccountSettingsTab,
  normalizeLegacyNotificationSettingsParams,
} from "@/lib/notifications/dashboard-settings-navigation";

test("account settings keep only the four valid account tabs", () => {
  assert.equal(normalizeAccountSettingsTab("profile"), "profile");
  assert.equal(normalizeAccountSettingsTab("supplementary"), "supplementary");
  assert.equal(normalizeAccountSettingsTab("security"), "security");
  assert.equal(normalizeAccountSettingsTab("activity"), "activity");
  assert.equal(normalizeAccountSettingsTab("notifications"), "profile");
  assert.equal(normalizeAccountSettingsTab("future-tab"), "profile");
  assert.equal(normalizeAccountSettingsTab(null), "profile");
});

test("legacy account notification URL becomes the canonical settings view and preserves context", () => {
  const source = new URLSearchParams("view=account&accountTab=notifications&workspace=team-42&from=header");
  const normalized = normalizeLegacyNotificationSettingsParams(source);
  assert.equal(normalized.redirected, true);
  assert.equal(normalized.params.get("view"), "notification-settings");
  assert.equal(normalized.params.has("accountTab"), false);
  assert.equal(normalized.params.get("workspace"), "team-42");
  assert.equal(normalized.params.get("from"), "header");
});

test("normal account tab URLs are not rewritten", () => {
  const source = new URLSearchParams("view=account&accountTab=security&workspace=team-42");
  const normalized = normalizeLegacyNotificationSettingsParams(source);
  assert.equal(normalized.redirected, false);
  assert.equal(normalized.params.toString(), source.toString());
});
