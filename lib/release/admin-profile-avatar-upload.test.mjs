import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (file) => readFile(new URL(`../../${file}`, import.meta.url), "utf8");

test("admin avatar upload validates PNG and WebP, enforces 2 MB and uses authenticated media API", async () => {
  const uploader = await read("app/admin/_components/AdminAvatarUploadField.tsx");
  const policy = await read("lib/media/upload-policy.ts");
  assert.match(uploader, /image\/png,image\/webp/);
  assert.match(uploader, /\["image\/png", "image\/webp"\]\.includes\(file\.type\)/);
  assert.match(uploader, /maxBytes: 2 \* 1024 \* 1024/);
  assert.match(uploader, /form\.append\("usage", "public_avatar"\)/);
  assert.match(uploader, /fetch\("\/api\/admin\/upload"/);
  assert.match(uploader, /credentials: "include"/);
  assert.match(uploader, /UploadRulesDialog/);
  assert.match(uploader, /ResilientImage/);
  assert.match(uploader, /onBusyChange\?\.\(true\)/);
  assert.match(uploader, /onBusyChange\?\.\(false\)/);
  assert.match(policy, /PUBLIC_PROFILE_AVATAR_MAX_BYTES = 2 \* 1024 \* 1024/);
  assert.match(policy, /clean\(input\.usage\) === "public_avatar"/);
});

test("existing user forms and product owner creation both include avatar upload and save guards", async () => {
  const user = await read("app/admin/_components/UserAdminClient.tsx");
  const detail = await read("app/admin/_components/UserDetailClient.tsx");
  const product = await read("app/admin/_components/ProductAdminClient.tsx");
  const provision = await read("lib/admin/provisional-owners.ts");
  assert.match(user, /<AdminAvatarUploadField value=\{form\.avatarUrl\}/);
  assert.match(user, /onBusyChange=\{onAvatarBusyChange\}/);
  assert.match(user, /saving \|\| avatarUploading/);
  assert.match(detail, /<UserFormFields.*onAvatarBusyChange=\{setAvatarUploading\}/);
  assert.match(product, /<AdminAvatarUploadField label="تصویر صاحب محصول"/);
  assert.match(product, /saveInFlight\.current \|\| ownerAvatarUploading/);
  assert.match(product, /newOwner: draft\.ownerMode === "new"/);
  assert.match(provision, /avatar: data\.avatar/);
  assert.match(provision, /avatarRef: data\.avatar/);
});
