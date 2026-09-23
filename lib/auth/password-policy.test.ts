import assert from "node:assert/strict";
import test from "node:test";
import { validatePasswordPolicy } from "./password-policy";

test("password policy requires lowercase, uppercase, number, and special character", () => {
  assert.equal(validatePasswordPolicy("12345678!").ok, false);
  assert.equal(validatePasswordPolicy("abcdefgh1!").ok, false);
  assert.equal(validatePasswordPolicy("ABCDEFGH1!").ok, false);
  assert.equal(validatePasswordPolicy("Abcdefgh!").ok, false);
  assert.equal(validatePasswordPolicy("Abc12345").ok, false);
  assert.equal(validatePasswordPolicy("Abc12345!").ok, true);
});

test("password policy normalizes compatible unicode input", () => {
  const result = validatePasswordPolicy("Ａbc１２３４５！");
  assert.deepEqual(result, { ok: true, password: "Abc12345!" });
});
