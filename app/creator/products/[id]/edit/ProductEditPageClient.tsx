"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, BarChart3, Loader2, Sparkles } from "lucide-react";
import ProductSubmitForm, { type ProductCategory, type ProductKind, type ProductStage, type ProductSubmitInitialData } from "@/components/creator/ProductSubmitForm";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { isProductSubmissionCategory, resolveProductSubmissionKind } from "@/lib/products/submission-policy";

const PRODUCT_STAGE_VALUES: ProductStage[] = [
  "ایده اولیه",
  "در حال ساخت",
  "نسخه آزمایشی",
  "آماده عرضه",
  "عرضه شده",
];

type ProductEditApiItem = {
  slug: string;
  title: string;
  tagline?: string;
  shortDescription?: string;
  description?: string;
  kind?: string | null;
  category?: string | null;
  stage?: string | null;
  status?: string;
  updatedAt?: string;
  rejectionReason?: string;
  needsEditNote?: string;
  tags?: unknown;
  badges?: unknown;
  relatedProducts?: unknown;
  features?: unknown;
  suitableFor?: unknown;
  website?: string;
  demoUrl?: string;
  platform?: string;
  language?: string;
  accessModel?: string;
  launchAt?: string;
  scheduledAt?: string;
  iconImageName?: string;
  iconImageUrl?: string;
  icon?: string;
  coverImageName?: string;
  coverImageUrl?: string;
  cover?: string;
  gallery?: unknown;
  galleryUrls?: unknown;
  galleryNames?: unknown;
  videoUrl?: string;
  videoFileUrl?: string;
  documents?: unknown;
  contactMethods?: unknown;
  email?: string;
  telegram?: string;
  phone?: string;
  purchaseUrl?: string;
  price?: string;
  priceNote?: string;
  problem?: string;
  solution?: string;
  competitiveAdvantage?: string;
  businessModel?: string;
  targetMarkets?: string;
  faq?: unknown;
  relatedLinks?: string;
  allowVotes?: boolean;
  allowDiscussions?: boolean;
  allowSupport?: boolean;
};

type ProductEditApiResponse = {
  loggedIn?: boolean;
  products?: ProductEditApiItem[];
};

function textValue(value: unknown) {
  return typeof value === "string" ? value : "";
}

function listValue(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => (typeof item === "string" ? item.trim() : String(item ?? "").trim())).filter(Boolean);
}

function objectListValue<T extends Record<string, unknown>>(value: unknown, mapper: (item: Record<string, unknown>) => T | null): T[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (item && typeof item === "object" && !Array.isArray(item) ? mapper(item as Record<string, unknown>) : null))
    .filter((item): item is T => item !== null);
}

function categoryValue(value: unknown): ProductCategory {
  const raw = textValue(value).trim();
  return isProductSubmissionCategory(raw) ? raw as ProductCategory : "";
}
function kindValue(value: unknown, legacyCategory?: unknown): ProductKind {
  return resolveProductSubmissionKind(value, legacyCategory) ?? "";
}

function stageValue(value: unknown, status?: string): ProductStage {
  const raw = textValue(value).trim();
  if (PRODUCT_STAGE_VALUES.includes(raw as ProductStage)) return raw as ProductStage;
  if (status === "published" || status === "approved") return "آماده عرضه";
  if (status === "pending_review") return "نسخه آزمایشی";
  if (status === "draft") return "ایده اولیه";
  return "در حال ساخت";
}

function galleryUrlsFromProduct(product: ProductEditApiItem) {
  const explicit = listValue(product.galleryUrls);
  if (explicit.length) return explicit;
  if (!Array.isArray(product.gallery)) return [];
  return product.gallery
    .map((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return "";
      const record = item as Record<string, unknown>;
      return textValue(record.src ?? record.url).trim();
    })
    .filter(Boolean);
}

function galleryNamesFromProduct(product: ProductEditApiItem) {
  const explicit = listValue(product.galleryNames);
  if (explicit.length) return explicit;
  if (!Array.isArray(product.gallery)) return [];
  return product.gallery
    .map((item, index) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return `تصویر ${index + 1}`;
      const record = item as Record<string, unknown>;
      return textValue(record.title ?? record.name).trim() || `تصویر ${index + 1}`;
    });
}

function mapProductToInitialData(product: ProductEditApiItem): ProductSubmitInitialData {
  const coverImageUrl = textValue(product.coverImageUrl || product.cover).trim();
  const galleryUrls = galleryUrlsFromProduct(product);
  const galleryNames = galleryNamesFromProduct(product);
  const galleryImages = galleryUrls
    .map((url, index) => ({ url, name: galleryNames[index] || `تصویر ${index + 1}` }))
    .filter(({ url }) => url !== coverImageUrl);
  return {
    name: product.title ?? "",
    slug: product.slug,
    kind: kindValue(product.kind, product.category),
    category: categoryValue(product.category),
    stage: stageValue(product.stage, product.status),
    tagline: textValue(product.tagline),
    shortDescription: textValue(product.shortDescription),
    description: textValue(product.description),
    tags: listValue(product.tags),
    badges: objectListValue(product.badges, (badge) => {
      const title = textValue(badge.title ?? badge.name ?? badge.label).trim();
      if (!title) return null;
      return {
        title,
        type: textValue(badge.type).trim() || "مجوز",
        description: textValue(badge.description ?? badge.desc).trim(),
        link: textValue(badge.link ?? badge.href).trim(),
        imageUrl: textValue(badge.imageUrl ?? badge.image ?? badge.src ?? badge.url).trim(),
      };
    }),
    relatedProducts: listValue(product.relatedProducts),
    features: listValue(product.features),
    suitableFor: listValue(product.suitableFor),
    website: textValue(product.website),
    demoUrl: textValue(product.demoUrl),
    platform: textValue(product.platform),
    language: textValue(product.language),
    accessModel: textValue(product.accessModel),
    launchAt: textValue(product.launchAt),
    scheduledAt: textValue(product.scheduledAt),
    iconImageName: textValue(product.iconImageName),
    iconImageUrl: textValue(product.iconImageUrl || product.icon),
    coverImageName: textValue(product.coverImageName),
    coverImageUrl,
    galleryUrls: galleryImages.map((item) => item.url),
    galleryNames: galleryImages.map((item) => item.name),
    videoUrl: textValue(product.videoUrl),
    videoFileUrl: textValue(product.videoFileUrl || product.videoUrl),
    documents: objectListValue(product.documents, (doc) => {
      const url = textValue(doc.url ?? doc.src ?? doc.href).trim();
      const name = textValue(doc.name ?? doc.title).trim() || url;
      if (!url) return null;
      return { name, url };
    }),
    contactMethods: listValue(product.contactMethods),
    email: textValue(product.email),
    telegram: textValue(product.telegram),
    phone: textValue(product.phone),
    purchaseUrl: textValue(product.purchaseUrl),
    price: textValue(product.price),
    priceNote: textValue(product.priceNote),
    problem: textValue(product.problem),
    solution: textValue(product.solution),
    competitiveAdvantage: textValue(product.competitiveAdvantage),
    businessModel: textValue(product.businessModel),
    targetMarkets: textValue(product.targetMarkets),
    faq: objectListValue(product.faq, (faq) => {
      const question = textValue(faq.question ?? faq.q ?? faq.title).trim();
      const answer = textValue(faq.answer ?? faq.a ?? faq.description ?? faq.text).trim();
      if (!question || !answer) return null;
      return { question, answer };
    }),
    relatedLinks: textValue(product.relatedLinks),
    allowVotes: typeof product.allowVotes === "boolean" ? product.allowVotes : true,
    allowDiscussions: typeof product.allowDiscussions === "boolean" ? product.allowDiscussions : true,
    allowSupport: typeof product.allowSupport === "boolean" ? product.allowSupport : false,
    acceptedTerms: product.status !== "draft",
  };
}

export default function ProductEditPageClient({ slug }: { slug: string }) {
  const decodedSlug = useMemo(() => decodeURIComponent(slug), [slug]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [product, setProduct] = useState<ProductEditApiItem | null>(null);

  useEffect(() => {
    let active = true;
    const cancelInitialState = scheduleEffectTask(() => {
      setLoading(true);
      setError("");
    });
    const source = new URLSearchParams(window.location.search);
    const query = new URLSearchParams({ slug: decodedSlug });
    const workspaceId = source.get("workspaceId");
    if (workspaceId) query.set("workspaceId", workspaceId);
    fetch("/api/me/products?" + query, { credentials: "include" })
      .then((res) => res.json() as Promise<ProductEditApiResponse>)
      .then((data) => {
        if (!active) return;
        if (data.loggedIn === false) {
          setError("برای ویرایش محصول باید وارد حساب کاربری شوی.");
          setProduct(null);
          return;
        }
        const found = (data.products ?? []).find((item) => item.slug === decodedSlug || item.slug === slug);
        if (!found) {
          setError("محصولی برای ویرایش پیدا نشد.");
          setProduct(null);
          return;
        }
        setProduct(found);
      })
      .catch(() => {
        if (!active) return;
        setError("بارگذاری اطلاعات محصول ناموفق بود.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      cancelInitialState();
    };
  }, [decodedSlug, slug]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 px-4 py-20" dir="rtl">
        <div className="mx-auto flex max-w-md items-center justify-center gap-3 rounded-[2rem] border border-slate-200 bg-white p-8 text-sm font-black text-slate-500 shadow-[0_24px_80px_rgba(15,23,42,0.06)]">
          <Loader2 className="h-5 w-5 animate-spin text-violet-600" />
          در حال بارگذاری محصول…
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="min-h-screen bg-slate-50 px-4 py-20" dir="rtl">
        <div className="mx-auto max-w-md rounded-[2rem] border border-slate-200 bg-white p-8 text-center shadow-[0_24px_80px_rgba(15,23,42,0.06)]">
          <h1 className="text-xl font-black text-slate-950">ویرایش محصول در دسترس نیست</h1>
          <p className="mt-3 text-sm font-bold leading-7 text-slate-500">{error || "محصولی برای ویرایش پیدا نشد."}</p>
          <div className="mt-6 flex justify-start">
            <Link href="/me?view=products" className="ravaj-back-link ravaj-back-link--wide">
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
              بازگشت به محصولات من
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (product.status === "rejected") {
    return (
      <div className="min-h-screen bg-slate-50 px-4 py-20" dir="rtl">
        <div className="mx-auto max-w-xl rounded-[2rem] border border-rose-100 bg-white p-7 text-right shadow-[0_24px_70px_rgba(15,23,42,.07)]">
          <h1 className="text-xl font-black text-rose-800">ویرایش این محصول مسدود شده است</h1>
          <p className="mt-3 text-sm font-bold leading-8 text-slate-700">
            این محصول توسط تیم بررسی رواج رد شده است و امکان ویرایش یا ارسال مجدد آن وجود ندارد.
          </p>
          <p className="mt-4 whitespace-pre-wrap rounded-xl bg-rose-50 p-4 text-sm leading-7 text-slate-800">
            {product.rejectionReason || product.needsEditNote || "دلیل رد برای این محصول ثبت نشده است."}
          </p>
          <Link href="/me?view=products" className="mt-6 inline-flex rounded-xl bg-violet-700 px-5 py-3 text-sm font-black text-white">
            بازگشت به محصولات من (برای حذف محصول)
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <div dir="rtl" className="bg-slate-50 px-4 pt-5">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-end gap-2">
          <Link
            href={`/me/products/${encodeURIComponent(product.slug)}/analytics`}
            className="inline-flex h-11 items-center gap-2 rounded-2xl border border-violet-100 bg-white px-4 text-xs font-black text-violet-700 no-underline shadow-sm transition hover:bg-violet-50"
          >
            <BarChart3 className="h-4 w-4" />
            تحلیل محصول
          </Link>
          <Link
            href={`/me/products/${encodeURIComponent(product.slug)}/growth`}
            className="inline-flex h-11 items-center gap-2 rounded-2xl border border-violet-100 bg-white px-4 text-xs font-black text-violet-700 no-underline shadow-sm transition hover:bg-violet-50"
          >
            <Sparkles className="h-4 w-4" />
            ابزارهای رشد
          </Link>
        </div>
      </div>
      <ProductSubmitForm
        mode="edit"
        editingDraft={product.status === "draft"}
        editingCorrection={product.status === "needs_edit"}
        initialVersion={product.updatedAt}
        correctionNote={product.needsEditNote}
        productSlug={product.slug}
        initialData={mapProductToInitialData(product)}
        backHref="/me?view=products"
      />
    </>
  );
}
