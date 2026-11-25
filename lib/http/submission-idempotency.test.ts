import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { NextResponse } from "next/server";
import { readSubmissionReceipt, submissionReplay } from "./submission-idempotency";

test("normalizes JSON ordering but distinguishes payload, owner, workspace, and form", () => {
  const request = new Request("http://fixture.test", { headers: { "Idempotency-Key": randomUUID() } });
  const scope = ["product", "user-a", "workspace-a"];
  const a = readSubmissionReceipt(request, scope, { b: [2, 3], a: 1 }).receipt!;
  const b = readSubmissionReceipt(request, scope, { a: 1, b: [2, 3] }).receipt!;
  const changed = readSubmissionReceipt(request, scope, { a: 1, b: [3, 2] }).receipt!;
  assert.deepEqual(a, b);
  assert.equal(changed.submissionKey, a.submissionKey);
  assert.notEqual(changed.submissionPayloadHash, a.submissionPayloadHash);

  for (const [index, value] of ["campaign", "user-b", "workspace-b"].entries()) {
    const other = scope.map((entry, at) => at === index ? value : entry);
    assert.notEqual(readSubmissionReceipt(request, other, {}).receipt?.submissionKey, a.submissionKey);
  }
  const saved = () => NextResponse.json({ ok: true });
  assert.equal(submissionReplay(a, b, saved).status, 200);
  assert.equal(submissionReplay(a, changed, saved).status, 409);
});

test("keeps clients without a submission key compatible and rejects malformed keys", () => {
  assert.equal(readSubmissionReceipt(new Request("http://fixture.test"), [], {}).receipt, undefined);
  const invalid = new Request("http://fixture.test", { headers: { "Idempotency-Key": "invalid" } });
  assert.equal(readSubmissionReceipt(invalid, [], {}).error?.status, 400);
});
