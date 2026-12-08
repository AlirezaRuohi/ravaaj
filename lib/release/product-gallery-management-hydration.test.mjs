import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const load = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const detailRoute = load("../../app/api/products/[slug]/route.ts");
const dashboard = load("../../app/(dashboard)/me/MeDashboardClient.tsx");
const editor = load("../../app/(dashboard)/me/_components/ProductManagementPanel.tsx");
const ownedList = load("../../app/api/me/products/route.ts");
const productData = load("../data/products.ts");
const submit = load("../../components/creator/ProductSubmitForm.tsx");

const galleryDetailEffect = editor.split('    // وضعیتِ مدیا (ویدیو + تصویر) را از جزئیاتِ محصول می‌خوانیم')[1]?.split("    const cancelRelatedLoading")[0] ?? "";

test("product detail GET allows only an authenticated owner to preview non-public products", () => {
  const getHandler = detailRoute.split("export async function GET(")[1]?.split("export async function PATCH(")[0] ?? "";
  assert.match(getHandler, /const userId = await getSessionUserId\(\)/);
  assert.match(getHandler, /dbGetProductBySlug\(slug, userId \?\? undefined\)/);
  assert.match(productData, /if \(!PUBLIC_REVIEW_STATUSES\.includes\(p\.status\)\) \{\s*if \(!userId \|\| !\(await userCanManageOwnedEntity\(\{[\s\S]*?\}\)\)\) return undefined;/);
  assert.match(productData, /userCanManageOwnedEntity\(\{/);
  assert.doesNotMatch(getHandler, /dbGetProductBySlug\(slug\);/);
});

test("dashboard does not blank saved gallery on a 404 or invalid detail response", () => {
  assert.match(editor, /const \[gallery, setGallery\] = useState<ProductGalleryItem\[\]>\(item\.gallery \?\? \[\]\)/);
  assert.match(galleryDetailEffect, /cache: "no-store"/);
  assert.match(galleryDetailEffect, /if \(!response\.ok\) throw new Error\("PRODUCT_DETAIL_UNAVAILABLE"\)/);
  assert.match(galleryDetailEffect, /if \(!data\?\.product \|\| typeof data\.product !== "object"/);
  assert.match(galleryDetailEffect, /Array\.isArray\(p\.gallery\)\s*\?\s*normalizeProductGallery\(p\.gallery, item\.name\)\s*:\s*\(item\.gallery \?\? \[\]\)/);
  assert.match(galleryDetailEffect, /setGallery\(gallery\)/);
  assert.match(galleryDetailEffect, /\.catch\(\(\) => \{\s*if \(!active\) return;/);
  assert.doesNotMatch(galleryDetailEffect, /\.then\(\(r\) => r\.json\(\)\)/);
  assert.doesNotMatch(galleryDetailEffect, /d\.product \?\? \{\}/);
});

test("gallery persists via product DB and appears in the owned product list", () => {
  assert.match(submit, /galleryUrls: \[\.\.\.current\.galleryUrls, data\.url\]/);
  assert.match(productData, /gallery: detail\.gallery as Prisma\.InputJsonValue/);
  assert.match(productData, /meta\.gallery = nextGallery;/);
  assert.match(productData, /data\.gallery = nextGallery as Prisma\.InputJsonValue/);
  assert.match(ownedList, /gallery: true/);
  assert.match(ownedList, /const gallery = Array\.isArray\(p\.gallery\)/);
  assert.match(ownedList, /\s+gallery,\s+galleryUrls: gallery\.map/);
  assert.match(dashboard, /gallery: normalizeProductGallery\(p\.gallery, p\.title\)/);
});
