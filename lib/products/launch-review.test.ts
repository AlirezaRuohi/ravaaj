import assert from "node:assert/strict";
import test from "node:test";
import { isAdminApprovedScheduledLaunch, readRequestedLaunchDate } from "./launch-review";

const now = new Date("2026-11-17T12:00:00.000Z");
const future = "2026-12-01T10:30:00.000Z";
const metadata = {
  launchAt: future,
  scheduledApprovalAt: future,
  launchDecision: "scheduled",
  launchApprovedAt: now.toISOString(),
};

test("creator-selected publication date is readable but does not by itself approve a launch", () => {
  assert.equal(readRequestedLaunchDate({ launchAt: future })?.toISOString(), future);
  assert.equal(isAdminApprovedScheduledLaunch("pending_review", { launchAt: future }, now), false);
  assert.equal(readRequestedLaunchDate({ launchAt: "broken" }), null);
});

test("only a reviewed and scheduled pending product appears in upcoming launches", () => {
  assert.equal(isAdminApprovedScheduledLaunch("pending_review", metadata, now), true);
  assert.equal(isAdminApprovedScheduledLaunch("draft", metadata, now), false);
  assert.equal(isAdminApprovedScheduledLaunch("needs_edit", metadata, now), false);
  assert.equal(isAdminApprovedScheduledLaunch("rejected", metadata, now), false);
});

test("missing, mismatched or expired scheduled dates cannot count as approved previews", () => {
  assert.equal(isAdminApprovedScheduledLaunch("pending_review", { ...metadata, scheduledApprovalAt: "" }, now), false);
  assert.equal(isAdminApprovedScheduledLaunch("pending_review", { ...metadata, scheduledApprovalAt: "2026-12-02T10:30:00.000Z" }, now), false);
  assert.equal(isAdminApprovedScheduledLaunch("pending_review", { ...metadata, launchAt: "broken" }, now), false);
  assert.equal(isAdminApprovedScheduledLaunch("pending_review", { ...metadata, launchDecision: "immediate" }, now), false);
  assert.equal(isAdminApprovedScheduledLaunch("pending_review", metadata, new Date("2026-12-01T10:30:00.000Z")), false);
});

test("original requested date remains available when immediate publication overrides the launch", () => {
  const saved = { requestedLaunchAt: future, launchAt: now.toISOString(), launchDecision: "immediate" };
  assert.equal(readRequestedLaunchDate(saved)?.toISOString(), future);
  assert.equal(isAdminApprovedScheduledLaunch("approved", saved, now), false);
});
