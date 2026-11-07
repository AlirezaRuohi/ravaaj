import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

test("ranking page collapses zoom-out whitespace before previous weeks without viewport minimum", () => {
  const ranking = read("app/ranking/RankingClient.tsx");
  const history = read("app/ranking/RankingHistory.tsx");
  assert.doesNotMatch(ranking, /relative min-h-screen w-full overflow-x-hidden/);
  assert.match(ranking, /px-3 pb-3 sm:px-5 sm:pb-5/);
  assert.match(history, /mt-4 border-t border-violet-100 pt-7 sm:mt-6 sm:pt-9/);
});

test("products podium places second and third in swapped positions with second elevated", () => {
  const products = read("app/products/ProductListClient.tsx");
  assert.match(products, /rank === 2\s*\? "lg:order-3 lg:-translate-y-2"\s*:\s*"lg:order-1"/);
  assert.match(products, /rank === 2\s*\? "h-\[220px\] sm:h-\[235px\] lg:h-\[267px\]/);
  assert.match(products, /lg:order-2 lg:-translate-y-5/);
});

test("SEO FAQ contains accessible rotating dropdown chevrons", () => {
  const page = read("app/products/page.tsx");
  assert.match(page, /import \{ ChevronDown \} from "lucide-react"/);
  assert.match(page, /group-open:rotate-180/);
  assert.match(page, /<summary className="flex cursor-pointer list-none/);
  assert.match(page, /focus-visible:ring-2 focus-visible:ring-violet-400/);
});

test("public product and campaign gallery images open the same keyboard accessible large lightbox, not videos", () => {
  const product = read("components/products/RavajProductDetailPage.tsx");
  const campaign = read("app/hamrahi/[slug]/HamrahiDetailClient.tsx");
  const modal = read("components/media/ImageLightbox.tsx");
  // The product lightbox is now split into a non-critical chunk, while the
  // campaign lightbox retains its existing eager import. Both must provide
  // identical keyboard and close behavior through the shared implementation.
  assert.match(product, /import\("@\/components\/media\/ImageLightbox"\)\.then/);
  assert.match(product, /<LazyImageLightbox[\s\S]*?activeIndex=\{lightboxIndex\}/);
  assert.match(product, /lightboxIndex !== null \? \(/);
  assert.match(product, /onClose=\{\(\) => setLightboxIndex\(null\)\}/);
  assert.match(campaign, /import \{ ImageLightbox \} from "@\/components\/media\/ImageLightbox"/);
  assert.match(campaign, /<ImageLightbox[\s\S]*?activeIndex=\{lightboxIndex\}/);
  assert.match(campaign, /onClose=\{\(\) => setLightboxIndex\(null\)\}/);
  assert.match(product, /if \(!showVideo && totalImages > 0/);
  assert.match(product, /skipLightboxClick\.current = true/);
  assert.match(campaign, /if \(isVideo \|\| !activeSrc/);
  assert.match(modal, /createPortal\(/);
  assert.match(modal, /event\.key === "Escape"/);
  assert.match(modal, /aria-modal="true"/);
  assert.match(modal, /onMouseDown=\{\(event\) => \{ if \(event\.target === event\.currentTarget\) onClose\(\); \}\}/);
  assert.match(modal, /document\.body\.style\.overflow = "hidden"/);
  assert.match(modal, /object-contain/);
});

test("image galleries show the hand pointer on clickable pictures and retain grab only during dragging", () => {
  const product = read("components/products/RavajProductDetailPage.tsx");
  const campaign = read("app/hamrahi/[slug]/HamrahiDetailClient.tsx");
  assert.match(product, /!showVideo && totalImages > 0 && "cursor-pointer"/);
  assert.match(product, /isDragging && "cursor-grabbing"/);
  assert.doesNotMatch(product, /cursor-zoom-in|cursor-grab touch-pan-y/);
  assert.match(campaign, /!isVideo && activeSrc && "cursor-pointer"/);
  assert.match(campaign, /ravaj-media-frame h-full w-full cursor-pointer object-cover/);
  assert.doesNotMatch(campaign, /cursor-zoom-in/);
});

test("Escape help text is desktop-only; touch layouts keep visible close button", () => {
  const lightbox = read("components/media/ImageLightbox.tsx");
  assert.match(lightbox, /className="hidden text-center text-xs font-semibold text-white\/60 xl:block">برای بستن از Escape استفاده کن/);
  assert.match(lightbox, /aria-label="بستن تصویر"/);
  assert.match(lightbox, /event\.key === "Escape"/);
});

test("lightbox close, previous and next controls show a pointer cursor on hover for product and campaign galleries", () => {
  const modal = read("components/media/ImageLightbox.tsx");
  assert.match(modal, /aria-label="بستن تصویر"/);
  assert.match(modal, /z-20 grid h-10 w-10 cursor-pointer place-items-center/);
  assert.match(modal, /aria-label="تصویر قبلی" className="[^"]*cursor-pointer/);
  assert.match(modal, /aria-label="تصویر بعدی" className="[^"]*cursor-pointer/);
  assert.equal((modal.match(/cursor-pointer place-items-center/g) ?? []).length, 3);
});
