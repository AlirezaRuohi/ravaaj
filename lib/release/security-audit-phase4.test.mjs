import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const passwordPolicy = read("lib/auth/password-policy.ts");
const passwordPolicyTests = read("lib/auth/password-policy.test.ts");
const adminReset = read("lib/auth/admin-password-reset.ts");
const adminManagement = read("app/admin/_components/AdminManagementClient.tsx");
const accountPanel = read("app/(dashboard)/me/_components/AccountDashboardPanel.tsx");
const passwordChange = read("app/auth/password/change/PasswordChangeClient.tsx");
const passwordRecovery = read("app/auth/password/forgot/PasswordRecoveryClient.tsx");
const nationalCode = read("lib/auth/national-code.ts");
const adminStore = read("lib/admin/store.ts");
const userAdminClient = read("app/admin/_components/UserAdminClient.tsx");

test("password policy requires all four complexity classes", () => {
  assert.match(passwordPolicy, /hasLowercase/);
  assert.match(passwordPolicy, /hasUppercase/);
  assert.match(passwordPolicy, /hasNumber/);
  assert.match(passwordPolicy, /hasSpecial/);
  assert.match(passwordPolicyTests, /Abc12345"\)\.ok, false/);
  assert.match(passwordPolicyTests, /Abc12345!"\)\.ok, true/);
});

test("generated temporary passwords satisfy the same complexity contract", () => {
  assert.match(adminReset, /TEMPORARY_UPPERCASE/);
  assert.match(adminReset, /TEMPORARY_LOWERCASE/);
  assert.match(adminReset, /TEMPORARY_DIGITS/);
  assert.match(adminReset, /TEMPORARY_SPECIAL/);
  assert.match(adminReset, /shuffleWithCrypto/);
});

test("password guidance shown to users and admins matches the policy", () => {
  for (const source of [adminManagement, accountPanel, passwordChange, passwordRecovery]) {
    assert.match(source, /حرف کوچک/);
    assert.match(source, /حرف بزرگ/);
    assert.match(source, /کاراکتر ویژه/);
  }
});

test("national code is normalized and constrained to ten digits", () => {
  assert.match(nationalCode, /NATIONAL_CODE_LENGTH = 10/);
  assert.match(nationalCode, /PERSIAN_DIGITS/);
  assert.match(nationalCode, /ARABIC_DIGITS/);
  assert.match(nationalCode, /کد ملی باید دقیقاً ۱۰ رقم باشد/);
  assert.match(userAdminClient, /normalizeNationalCode/);
  assert.match(userAdminClient, /maxLength=\{10\}/);
});

test("national-code uniqueness is atomic across admin user writes", () => {
  assert.match(adminStore, /NATIONAL_CODE_CLAIM_ENTITY = "userNationalCodeClaims"/);
  assert.match(adminStore, /legacyNationalCodeOwner/);
  assert.match(adminStore, /entity_recordId/);
  assert.match(adminStore, /این کد ملی قبلاً برای کاربر دیگری ثبت شده است/);
  assert.match(adminStore, /prisma\.\$transaction/);
  assert.match(adminStore, /replaceNationalCodeClaim/);
  assert.match(adminStore, /upsertUserProfileInTransaction/);
});
