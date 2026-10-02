import { withApiErrors } from "@/lib/http/api-errors";
import { NextResponse } from "next/server";
import { ReviewStatus } from "@prisma/client";
import { dbCountProducts, dbCreateProduct, dbListProducts, dbUpdateProduct, type ProductSubmission } from "@/lib/data/products";
import { getCurrentUser } from "@/lib/auth/session";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { resolveContentWorkspaceForUser } from "@/lib/workspaces/service";
import { productMutationFailure } from "@/lib/products/mutation-errors";
import { productSubmissionSchema } from "@/lib/products/submission-schema";
import { resolvePublisherIdentity } from "@/lib/public-profiles/publisher-identity";
import { isProductSubmissionCategory, isProductSubmissionStage } from "@/lib/products/submission-policy";

export const dynamic = "force-dynamic";

const PRODUCT_CATEGORY_TITLES: Record<string, string> = {
  ai: "هوش مصنوعی",
  web: "وب‌سایت و SaaS",
  development: "ابزار توسعه",
  marketing: "بازاریابی",
  design: "طراحی",
  productivity: "بهره‌وری",
  finance: "مالی",
  education: "آموزش",
};

function resolveProductCategoryQuery(value?: string | null) {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return PRODUCT_CATEGORY_TITLES[trimmed.toLowerCase()] ?? trimmed;
}

function getCategoryFromSameOriginReferrer(request: Request) {
  const referrer = request.headers.get("referer");
  if (!referrer) return undefined;

  try {
    const requestUrl = new URL(request.url);
    const referrerUrl = new URL(referrer);
    if (requestUrl.origin !== referrerUrl.origin) return undefined;
    return referrerUrl.searchParams.get("category")?.trim() || undefined;
  } catch {
    return undefined;
  }
}

export async function GET(request: Request) {
  return withApiErrors("app/api/products/route.ts:GET", "دریافت محصول", async () => {
    const search = new URL(request.url).searchParams;
    const page = Math.max(1, Number(search.get("page")) || 1);
    const pageSize = Math.min(60, Math.max(1, Number(search.get("pageSize")) || 24));
    const query = search.get("q")?.trim() || undefined;
    const explicitCategory = search.get("category")?.trim() || undefined;
    const referrerCategory = explicitCategory ? undefined : getCategoryFromSameOriginReferrer(request);
    const category = resolveProductCategoryQuery(explicitCategory ?? referrerCategory);
    const kindValue = search.get("kind");
    const kindGroup = kindValue === "website" || kindValue === "app" || kindValue === "digital" || kindValue === "physical" ? kindValue : undefined;
    const allowedStatus = new Set(["ready", "sale", "beta", "building"] as const);
    const statusGroups = (search.get("status") || "").split(",").filter((value): value is "ready" | "sale" | "beta" | "building" => allowedStatus.has(value as "ready" | "sale" | "beta" | "building"));
    const sortValue = search.get("sort");
    const sort = sortValue === "oldest" || sortValue === "popular" || sortValue === "support" ? sortValue : "newest";
    const options = { page, pageSize, query, category, kindGroup, statusGroups, sort } as const;
    const [products, total] = await Promise.all([dbListProducts(options), dbCountProducts(options)]);
    return NextResponse.json(
      {
        products,
        pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)), hasMore: page * pageSize < total },
      },
      {
        headers: {
          "Cache-Control": referrerCategory
            ? "private, no-store"
            : "public, s-maxage=60, stale-while-revalidate=300",
        },
      },
    );
  });
}

export async function POST(request: Request) {
  try {
    return await createProduct(request);
  } catch (error) {
    return productMutationFailure(error, "create");
  }
}

async function createProduct(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ message: "برای ثبت محصول ابتدا وارد شو." }, { status: 401 });
  }
  const limit = await consumeRateLimit({ namespace: "product-create", identifier: user.id, limit: 12, windowSeconds: 60 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const textFields: Record<string, string> = { name: "نام محصول", tagline: "شعار محصول", shortDescription: "توضیح کوتاه", description: "توضیحات", category: "دسته‌بندی", stage: "مرحله محصول", draftSlug: "شناسه پیش‌نویس" };
  const parsed = productSubmissionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const field = String(parsed.error.issues[0]?.path[0] ?? "");
    const message = textFields[field] ? textFields[field] + " باید به‌صورت متن وارد شود." : "اطلاعات ارسالی محصول معتبر نیست. فرم را بررسی کن.";
    return NextResponse.json({ message, fields: field ? [field] : [] }, { status: 400 });
  }
  const body = parsed.data;
  const activeMembership = await resolveContentWorkspaceForUser(user.id, body.ownerWorkspaceId);
  const activeWorkspace = activeMembership.workspace;
  const publisher = await resolvePublisherIdentity(activeWorkspace.id);
  const isDraft = body.publishMode === "draft";

  const requiredFields = ["name", "tagline", "shortDescription", "description", "category"] as const;
  const missingFields = requiredFields.filter((field) => !body[field]?.trim());
  if (!isDraft && missingFields.length) {
    return NextResponse.json({ message: "این بخش‌ها را کامل کن: " + missingFields.map((field) => textFields[field]).join("، ") + ".", fields: missingFields }, { status: 400 });
  }
  if (!isDraft && !isProductSubmissionCategory(body.category)) {
    return NextResponse.json({ message: "دسته‌بندی محصول معتبر نیست.", fields: ["category"] }, { status: 400 });
  }
  if (!isDraft && !isProductSubmissionStage(body.stage)) {
    return NextResponse.json({ message: "مرحله محصول معتبر نیست.", fields: ["stage"] }, { status: 400 });
  }
  if (!isDraft && body.acceptedTerms !== true) {
    return NextResponse.json({ message: "برای ارسال محصول باید قوانین و شرایط انتشار را تأیید کنی.", fields: ["acceptedTerms"] }, { status: 400 });
  }

  const submission = {
    ...body,
    name: body.name?.trim() || "پیش‌نویس بدون عنوان",
    tagline: body.tagline?.trim() || "پیش‌نویس محصول",
    shortDescription: body.shortDescription?.trim() || body.tagline?.trim() || "پیش‌نویس محصول",
    description: body.description?.trim() || body.tagline?.trim() || "پیش‌نویس محصول",
    category: body.category?.trim() || "وب‌سایت و SaaS",
    stage: body.stage?.trim() || "ایده اولیه",
    tags: Array.isArray(body.tags) ? body.tags : [],
  } satisfies ProductSubmission;

  const draftSlug = body.draftSlug?.trim();
  if (draftSlug) {
    const updated = await dbUpdateProduct(draftSlug, user.id, { ...submission, publishMode: body.publishMode });
    if (updated.ok) {
      return NextResponse.json(
        { ok: true, slug: draftSlug, message: isDraft ? "پیش‌نویس ذخیره شد." : "محصول برای بررسی ارسال شد." },
        { status: 200 },
      );
    }
    if (updated.status !== 404) {
      return NextResponse.json({ message: updated.error }, { status: updated.status });
    }
  }

  const product = await dbCreateProduct(
    submission,
    { id: user.id, name: publisher.displayName, avatar: publisher.image, bio: publisher.bio, workspaceId: activeWorkspace.id, workspaceName: publisher.displayName },
    { status: isDraft ? ReviewStatus.draft : ReviewStatus.pending_review },
  );
  return NextResponse.json(
    { ok: true, slug: product.slug, message: isDraft ? "پیش‌نویس ذخیره شد." : "محصول ثبت شد و برای بررسی ارسال شد." },
    { status: 201 }
  );
}
