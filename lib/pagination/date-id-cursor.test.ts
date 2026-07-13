import assert from "node:assert/strict";
import test from "node:test";
import {
  ascDateIdWhere,
  decodeDateIdCursor,
  descDateIdWhere,
  encodeDateIdCursor,
} from "./date-id-cursor";

test("date/id cursors round-trip without losing ordering precision", () => {
  const createdAt = new Date("2026-07-13T12:34:56.789Z");
  const encoded = encodeDateIdCursor({ createdAt, id: "row-123" });
  assert.deepEqual(decodeDateIdCursor(encoded), { createdAt, id: "row-123" });
});

test("descending pagination excludes the cursor and keeps equal-date rows stable", () => {
  const createdAt = new Date("2026-07-13T12:34:56.789Z");
  assert.deepEqual(descDateIdWhere({ createdAt, id: "row-b" }), {
    OR: [
      { createdAt: { lt: createdAt } },
      { createdAt, id: { lt: "row-b" } },
    ],
  });
});


test("ascending pagination excludes the cursor and keeps equal-date rows stable", () => {
  const createdAt = new Date("2026-07-13T12:34:56.789Z");
  assert.deepEqual(ascDateIdWhere({ createdAt, id: "row-b" }), {
    OR: [
      { createdAt: { gt: createdAt } },
      { createdAt, id: { gt: "row-b" } },
    ],
  });
});

test("invalid cursors are rejected instead of silently changing pagination", () => {
  assert.equal(decodeDateIdCursor("not-a-cursor"), null);
  assert.equal(decodeDateIdCursor(""), null);
});
