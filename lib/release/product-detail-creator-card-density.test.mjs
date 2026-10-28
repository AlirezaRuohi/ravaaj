import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFile(path.join(root, file), "utf8");

test("product creator card keeps typography and actions compact", async () => {
  const page = await read("components/products/RavajProductDetailPage.tsx");

  assert.match(page, /<IdentityAvatar[\s\S]*?className="relative h-16 w-16"[\s\S]*?avatarClassName="rounded-\[1\.2rem\] text-xl/);
  assert.match(page, /break-words text-lg font-black leading-7[^\n]*sm:text-xl/);
  assert.match(page, /line-clamp-3[^\n]*text-\[13px\][^\n]*sm:text-sm/);
  assert.match(page, /group\/creatorBtn relative mt-3 inline-flex h-12[^\n]*sm:h-\[3\.125rem\] sm:text-sm/);
  assert.match(page, /grid h-8 w-8 place-items-center rounded-xl/);

  assert.doesNotMatch(page, /className="relative h-\[4\.75rem\] w-\[4\.75rem\]/);
  assert.doesNotMatch(page, /break-words text-xl font-black leading-8[^\n]*sm:text-2xl/);
  assert.doesNotMatch(page, /group\/creatorBtn relative mt-4 inline-flex h-\[3\.25rem\][^\n]*sm:h-14 sm:text-base/);
});


test("product hero keeps icon and title on one row and moves tagline below the row", async () => {
  const page = await read("components/products/RavajProductDetailPage.tsx");

  assert.match(page, /<div className="mt-6 flex items-center gap-3 sm:mt-8 sm:gap-4">[\s\S]*?<ProductFallbackIcon[\s\S]*?<h1 className="min-w-0 flex-1 text-right/);
  assert.match(page, /<\/div>\s*\n\s*<p className="mt-4 max-w-full text-\[14px\] font-black[\s\S]*?\{product\.tagline\}/);
  assert.match(page, /product\.shortDescription\.trim\(\) !== product\.tagline\.trim\(\)/);
});


test("product hero uses natural height and keeps actions close to product facts", async () => {
  const page = await read("components/products/RavajProductDetailPage.tsx");

  assert.match(page, /grid items-start gap-4 lg:grid-cols-\[minmax\(0,1\.38fr\)_430px\]/);
  assert.doesNotMatch(page, /lg:auto-rows-fr/);
  assert.match(page, /<div className="mt-0 grid grid-cols-1 gap-3 sm:mt-1 sm:grid-cols-2 lg:mt-4">/);
  assert.doesNotMatch(page, /تصویر محصول را اینجا قرار بده/);
  assert.match(page, /هنوز تصویری برای این محصول منتشر نشده/);
  assert.match(page, /هر زمان تصویر یا ویدیوی معرفی اضافه شود، همین‌جا نمایش داده می‌شود/);
  assert.doesNotMatch(page, />بدون تصویر<\/p>/);
});


test("product creator identity uses public profile data without exposing private legacy account fields", async () => {
  const data = await read("lib/data/products.ts");
  const page = await read("components/products/RavajProductDetailPage.tsx");

  assert.match(data, /getPublicPersonProfileByUsername/);
  assert.match(data, /!p\.ownerWorkspaceId && p\.creator\?\.username/);
  assert.match(data, /const isPrivateLegacyOwner = Boolean\(p\.creatorId\) && !p\.ownerWorkspaceId && !legacyPersonIdentity/);
  assert.match(data, /name: NEUTRAL_CREATOR_NAME/);
  assert.match(data, /profileHref: undefined/);
  assert.doesNotMatch(data, /isPrivateLegacyOwner[\s\S]{0,500}p\.creator\?\.name/);
  assert.match(page, /const displayIdentity = resolveCreatorDisplayIdentity\(product\.creator\.name, product\.creator\.profileHref\)/);
  assert.match(page, /const creatorHref = displayIdentity\.profileHref/);
  assert.match(page, /اطلاعات عمومی بیشتری از سازنده این محصول فعلاً در دسترس نیست/);
});


test("product detail prioritizes core content on mobile without changing desktop hierarchy", async () => {
  const page = await read("components/products/RavajProductDetailPage.tsx");

  assert.match(page, /function ProductFactsGrid/);
  assert.match(page, /<ProductFactsGrid product=\{product\} className="hidden lg:grid" \/>/);
  assert.match(page, /<div className="mt-4 lg:hidden" dir="rtl">\s*<ProductFactsGrid product=\{product\} \/>/);
  assert.match(page, /className="order-1 lg:order-3">\s*<Tabs/);
  assert.match(page, /className="order-2 lg:order-4">\s*\{tabsContent\}/);
  assert.match(page, /className="hidden lg:order-1 lg:block">\s*<StatsStrip/);
  assert.match(page, /className="order-4 lg:order-2">\s*<ReactionsBar/);
  assert.match(page, /<StatsStrip[\s\S]*?live=\{interaction\.counts\}[\s\S]*?extraDiscussions=\{extraDiscussions\}[\s\S]*?embedded/);
  assert.match(page, /<div className="hidden lg:block">\s*<ShareCard product=\{product\} \/>/);
  assert.match(page, /<div className="mt-4 lg:hidden" dir="rtl">\s*<ShareCard product=\{product\} \/>/);
});

test("product media and hero cards stay equal height on desktop even without media", async () => {
  const page = await read("components/products/RavajProductDetailPage.tsx");

  assert.match(page, /lg:items-stretch/);
  assert.match(page, /order-2 min-w-0 lg:order-1 lg:h-full/);
  assert.match(page, /order-1 min-w-0 lg:order-2 lg:h-full/);
  assert.match(page, /sm:shadow-\[0_18px_55px_rgba\(88,28,135,0\.08\)\] lg:h-full/);
  assert.match(page, /hasVideo \|\| hasImages[\s\S]*?aspect-\[16\/9\][\s\S]*?lg:flex-1[\s\S]*?: "h-\[170px\] min-h-0 sm:h-\[190px\] md:h-\[210px\] lg:h-auto lg:flex-1"/);
  assert.doesNotMatch(page, /hasProductMedia \? "lg:items-stretch" : "lg:items-start"/);
});

test("incomplete creator display identity is not linked from product cards", async () => {
  const data = await read("lib/data/products.ts");
  const page = await read("components/products/RavajProductDetailPage.tsx");
  const publisher = await read("lib/public-profiles/publisher-identity.ts");

  assert.match(data, /publicPublisherIdentity\?\.profileHref/);
  assert.match(data, /profileHref: undefined/);
  assert.match(publisher, /profileHref: displayIdentity\.profileHref/);
  assert.match(page, /creatorHref \? \(/);
  assert.match(page, /const creatorName = displayIdentity\.name/);
});


test("personal workspace display identity restores existing public creator names", async () => {
  const publisher = await read("lib/public-profiles/publisher-identity.ts");
  assert.match(publisher, /const workspaceIdentity = resolveCreatorDisplayIdentity\(/);
  assert.match(publisher, /workspace\.displayName/);
  assert.match(publisher, /const displayIdentity = publicPersonIdentity\.isComplete \? publicPersonIdentity : workspaceIdentity/);
  assert.match(publisher, /profileHref: displayIdentity\.profileHref/);
});


test("product creator image uses public profile photo before workspace fallback", async () => {
  const publisher = await read("lib/public-profiles/publisher-identity.ts");
  const resolver = await read("lib/public-profiles/creator-avatar.ts");
  assert.match(publisher, /image: resolveCreatorAvatar\(\{/);
  assert.match(publisher, /publicProfileAvatar: profile\?\.avatarRef/);
  assert.match(publisher, /workspaceAvatar: workspace\.avatar/);
  assert.match(resolver, /personProfileVisible/);
  assert.match(resolver, /normalizePublicAvatarRef\(input\.workspaceAvatar\)/);
});
