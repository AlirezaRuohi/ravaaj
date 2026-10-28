import assert from "node:assert/strict";
import test from "node:test";
import { adminProductCreatorName, selectedProductPublisher } from "./product-attribution";

test("legacy admin products retain explicitly recorded maker names", () => {
  const metadata = { creator: { name: "فرجاد سامانه شریف", bio: "محصول توسط ادمین رواج به نام این کاربر ثبت/ویرایش شده است." } };
  assert.equal(adminProductCreatorName("فرجاد سامانه شریف", metadata), "فرجاد سامانه شریف");
  assert.equal(adminProductCreatorName(null, metadata), "فرجاد سامانه شریف");
});
test("new admin product attribution works without legacy markers", () => {
  assert.equal(adminProductCreatorName(null, { adminCreatorAttribution: { source: "admin", displayName: "سازنده نمونه" } }), "سازنده نمونه");
});
test("private user product names never fall back from generic metadata", () => {
  assert.equal(adminProductCreatorName("نام خصوصی حساب", { _userCreated: true, creator: { name: "نام خصوصی حساب" } }), null);
  assert.equal(adminProductCreatorName("سازنده رواج", { adminCreatorAttribution: { source: "admin" } }), null);
});

test("owner-selected product identity preserves the saved dark Rawag avatar without publishing a private account", () => {
  assert.deepEqual(selectedProductPublisher({
    publicProductMakerIdentity: { source: "owner_selected", displayName: "ریپلو", avatarRef: "ravaj2" },
  }), { displayName: "ریپلو", image: "ravaj2" });
  assert.equal(selectedProductPublisher({ creator: { name: "نام خصوصی حساب", avatarUrl: "ravaj2" } }), null);
  assert.equal(selectedProductPublisher({
    publicProductMakerIdentity: { source: "account", displayName: "نام خصوصی حساب", avatarRef: "ravag" },
  }), null);
});
