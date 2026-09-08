import assert from "node:assert/strict";
import test from "node:test";
import {
  hasEntityContributorConfiguration,
  normalizeEntityContributorInput,
} from "@/lib/public-profiles/entity-contributors";

test("entity contributors support multiple public roles per person", () => {
  const rows = normalizeEntityContributorInput([
    {
      teamMemberId: "tm-1",
      roleTitle: "توسعه‌دهنده و طراح",
      roles: ["برنامه‌نویسی", "طراحی گرافیک", "برنامه‌نویسی"],
      contribution: "پیاده‌سازی محصول و طراحی هویت بصری",
      order: 2,
    },
  ]);

  assert.deepEqual(rows, [
    {
      teamMemberId: "tm-1",
      roleTitle: "توسعه‌دهنده و طراح",
      roles: ["برنامه‌نویسی", "طراحی گرافیک"],
      contribution: "پیاده‌سازی محصول و طراحی هویت بصری",
      order: 2,
    },
  ]);
});

test("entity contributor references never persist copied public identity fields", () => {
  const rows = normalizeEntityContributorInput([
    {
      teamMemberId: "tm-1",
      displayName: "نباید کپی شود",
      email: "private@example.com",
      avatarUrl: "https://example.com/private.png",
      publicTitle: "نباید کپی شود",
      roles: ["طراحی UI/UX"],
    },
  ]);

  assert.equal(rows.length, 1);
  assert.deepEqual(Object.keys(rows[0]).sort(), [
    "contribution",
    "order",
    "roleTitle",
    "roles",
    "teamMemberId",
  ]);
  assert.equal(rows[0].teamMemberId, "tm-1");
  assert.deepEqual(rows[0].roles, ["طراحی UI/UX"]);
});

test("duplicate team members are collapsed and invalid references are ignored", () => {
  const rows = normalizeEntityContributorInput([
    { teamMemberId: "", roles: ["برنامه‌نویسی"] },
    { teamMemberId: "tm-2", roles: ["برنامه‌نویسی"], order: 4 },
    { teamMemberId: "tm-2", roles: ["طراحی گرافیک"], order: 1 },
    null,
  ]);

  assert.equal(rows.length, 1);
  assert.equal(rows[0].teamMemberId, "tm-2");
  assert.deepEqual(rows[0].roles, ["برنامه‌نویسی"]);
  assert.equal(rows[0].order, 4);
});

test("an explicitly empty contributor list differs from an unset list", () => {
  assert.equal(hasEntityContributorConfiguration({}), false);
  assert.equal(hasEntityContributorConfiguration({ contributors: [] }), true);
  assert.equal(normalizeEntityContributorInput([]).length, 0);
});
