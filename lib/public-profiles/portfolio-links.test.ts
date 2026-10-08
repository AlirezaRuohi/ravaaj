import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizePublicPortfolioLinks,
  normalizePublicSocialUrl,
  parseStrictPublicPortfolioLinks,
  PUBLIC_PROFILE_LIMITS,
} from "./validation";
import { isPublicProfileUsernameReady, validateUsernamePolicy } from "@/lib/auth/username-policy";

test("legacy portfolio is promoted to one stable compatible item", () => {
  assert.deepEqual(normalizePublicPortfolioLinks(null, "https://example.com/work#team"), [
    { id: "legacy", title: "", url: "https://example.com/work" },
  ]);
});

test("explicit empty collection never revives a stale legacy portfolio", () => {
  assert.deepEqual(normalizePublicPortfolioLinks([], "https://example.com/old"), []);
});

test("multiple portfolio items keep stable ids and optional titles", () => {
  const payload = [
    { id: "first", title: "نمونه طراحی", url: "https://example.org/a" },
    { id: "second", title: "", url: "https://example.org/b" },
  ];
  const parsed = parseStrictPublicPortfolioLinks(payload);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.deepEqual(normalizePublicPortfolioLinks(parsed.links, "https://example.com/old"), parsed.links);
  assert.equal(parsed.links.length, 2);
});

test("unsafe, empty and overlong portfolio destinations are rejected, never silently saved", () => {
  for (const url of ["", "javascript:alert(1)", "http://127.0.0.1/", "https://example.com/" + "x".repeat(600)]) {
    const result = parseStrictPublicPortfolioLinks([{ id: "first", title: "", url }]);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.index, 0);
  }
  assert.equal(parseStrictPublicPortfolioLinks(Array.from({ length: PUBLIC_PROFILE_LIMITS.portfolioLinks + 1 }, (_, i) => (
    { id: String(i), title: "", url: "https://example.com" }
  ))).ok, false);
});

test("social link validation uses the same network host rules as public reads", () => {
  assert.equal(normalizePublicSocialUrl("instagram", "https://github.com/brand"), null);
  assert.equal(normalizePublicSocialUrl("github", "github.com/brand"), "https://github.com/brand");
});

test("public URL readiness preserves legacy usernames while registration retains stricter rules", () => {
  assert.equal(isPublicProfileUsernameReady("12345"), true);
  assert.equal(validateUsernamePolicy("12345").ok, false);
  assert.equal(isPublicProfileUsernameReady("username_ok"), true);
  assert.equal(isPublicProfileUsernameReady("invalid space"), false);
});

test("portfolio title failures retain their exact title field location", () => {
  const result = parseStrictPublicPortfolioLinks([
    { id: "valid", title: "ب".repeat(PUBLIC_PROFILE_LIMITS.portfolioTitle + 1), url: "https://example.org/item" },
  ]);
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.index, 0);
  assert.equal(result.field, "title");
});
