import { scheduleSecurityActivity } from "@/lib/observability/security-activity";
import { isUniqueSubmissionError, readSubmissionReceipt, submissionReplay } from "@/lib/http/submission-idempotency";
import { prisma } from "@/lib/db/prisma";
import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { withApiErrors } from "@/lib/http/api-errors";
import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { ReviewStatus } from "@prisma/client";
import { dbCountProducts, dbCreateProduct, dbListProducts, dbUpdateProduct, type ProductSubmission } from "@/lib/data/products";
import { getCurrentUser } from "@/lib/auth/session";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { resolveContentWorkspaceForUser } from "@/lib/workspaces/service";
import { productMutationFailure } from "@/lib/products/mutation-errors";
import { productSubmissionSchema } from "@/lib/products/submission-schema";
import { shouldBlockNewProductWithoutDraftChoice } from "@/lib/products/draft-start";
import { resolvePublisherIdentity } from "@/lib/public-profiles/publisher-identity";
import { productSubmissionFieldErrors, validateProductSubmission } from "@/lib/products/submission-validation";
import { resolveProductCategoryQuery } from "@/lib/product-categories";
import { PRODUCT_LANDING_KIND_DB_VALUES, type ProductLandingKind } from "@/lib/products/presentation";

export const dynamic = "force-dynamic";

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
    const requestedPrimaryKind = search.get("primaryKind")?.trim() || "";
    const primaryKind = Object.prototype.hasOwnProperty.call(PRODUCT_LANDING_KIND_DB_VALUES, requestedPrimaryKind)
      ? requestedPrimaryKind as ProductLandingKind : undefined;
    const kindValue = search.get("kind");
    const kindGroup = kindValue === "website" || kindValue === "app" || kindValue === "digital" || kindValue === "physical" || kindValue === "hardware" || kindValue === "service" ? kindValue : undefined;
    const allowedStatus = new Set(["ready", "launched", "sale", "beta", "building"] as const);
    const statusGroups = (search.get("status") || "").split(",").filter((value): value is "ready" | "launched" | "sale" | "beta" | "building" => allowedStatus.has(value as "ready" | "launched" | "sale" | "beta" | "building"));
    const sortValue = search.get("sort");
    const sort = sortValue === "oldest" || sortValue === "popular" || sortValue === "support" ? sortValue : "newest";
    const options = { page, pageSize, query, category, kindGroup, primaryKind, statusGroups, sort } as const;
    const includeTotal = search.get("includeTotal") !== "false";
    const [products, total] = includeTotal
      ? await Promise.all([dbListProducts(options), dbCountProducts(options)])
      : [await dbListProducts(options), null] as const;
    return NextResponse.json(
      {
        products,
        ...(total === null ? {} : {
          pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)), hasMore: page * pageSize < total },
        }),
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      },
    );
  });
}

export async function POST(request: Request) {
  return withPublicDiscoveryMutation(async () => {
  try {
    return await createProduct(request);
  } catch (error) {
    return productMutationFailure(error, "create");
  }

  });
}

async function createProduct(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ message: "برای ثبت محصول ابتدا وارد شو." }, { status: 401 });
  }
  const limit = await consumeRateLimit({ namespace: "product-create", identifier: user.id, limit: 12, windowSeconds: 60 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const textFields: Record<string, string> = { name: "نام محصول", tagline: "شعار محصول", shortDescription: "توضیح کوتاه", description: "توضیحات", kind: "دسته اصلی محصول", category: "حوزه کاربرد", stage: "مرحله محصول", draftSlug: "شناسه پیش‌نویس" };
  const bodyResult = await readBoundedJsonObject(request, 128 * 1024);
  if (!bodyResult.ok) return NextResponse.json({ message: bodyResult.message }, { status: bodyResult.status });
  const parsed = productSubmissionSchema.safeParse(bodyResult.value);
  if (!parsed.success) {
    const fieldErrors = Object.fromEntries(parsed.error.issues.flatMap((issue) => {
      const field = String(issue.path[0] ?? "");
      if (!field) return [];
      const message = issue.code === "custom" ? issue.message :
        textFields[field] ? textFields[field] + " باید به‌صورت متن وارد شود." : "مقدار این فیلد معتبر نیست.";
      return [[field, message]];
    }));
    const fields = Object.keys(fieldErrors);
    const message = fields.length ? fieldErrors[fields[0]!] : "اطلاعات ارسالی محصول معتبر نیست. فرم را بررسی کن.";
    return NextResponse.json({ message, fields, fieldErrors }, { status: 400 });
  }
  const body = parsed.data;
  const activeMembership = await resolveContentWorkspaceForUser(user.id, body.ownerWorkspaceId);
  const activeWorkspace = activeMembership.workspace;
  const publisher = await resolvePublisherIdentity(activeWorkspace.id);
  const isDraft = body.publishMode === "draft";

  if (!body.draftSlug?.trim()) {
    const existingDraftCount = await prisma.product.count({
      where: {
        status: ReviewStatus.draft,
        OR: [
          { ownerWorkspaceId: activeWorkspace.id },
          ...(activeWorkspace.type === "personal" ? [{ ownerWorkspaceId: null, creatorId: user.id }] : []),
        ],
      },
    });
    if (shouldBlockNewProductWithoutDraftChoice({
      draftSlug: body.draftSlug,
      existingDraftCount,
      draftStartConfirmed: body.draftStartConfirmed,
    })) {
      return NextResponse.json({
        code: "PRODUCT_DRAFT_CHOICE_REQUIRED",
        message: "برای این هویت پیش‌نویس قبلی وجود دارد. ابتدا ادامهٔ پیش‌نویس یا شروع محصول جدید را انتخاب کن.",
      }, { status: 409, headers: { "Cache-Control": "no-store" } });
    }
  }

  const publicationIssues = validateProductSubmission(body as Record<string, unknown>, {
    requirePublicationFields: !isDraft,
  });
  if (publicationIssues.length) {
    const fieldErrors = productSubmissionFieldErrors(publicationIssues);
    return NextResponse.json({ message: publicationIssues[0].message, fields: Object.keys(fieldErrors), fieldErrors }, { status: 400 });
  }

  const submission = {
    ...body,
    name: body.name?.trim() || "پیش‌نویس بدون عنوان",
    tagline: body.tagline?.trim() || "پیش‌نویس محصول",
    shortDescription: body.shortDescription?.trim() || body.tagline?.trim() || "پیش‌نویس محصول",
    description: body.description?.trim() || body.tagline?.trim() || "پیش‌نویس محصول",
    kind: body.kind?.trim(),
    category: body.category?.trim() || "",
    stage: body.stage?.trim() || "ایده اولیه",
    tags: Array.isArray(body.tags) ? body.tags : [],
  } satisfies ProductSubmission;

  const parsedReceipt = readSubmissionReceipt(request, ["product", user.id, activeWorkspace.id], body);
  if (parsedReceipt.error) return parsedReceipt.error;
  const receipt = parsedReceipt.receipt;
  const draftSlug = body.draftSlug?.trim();
  const saved = (slug: string, status: number) => NextResponse.json(
    { ok: true, slug, message: isDraft ? "پیش‌نویس ذخیره شد." : "محصول ثبت شد و برای بررسی ارسال شد." },
    { status },
  );
  const belongsToPublisher = (product: { ownerWorkspaceId: string | null; creatorId: string | null }) =>
    product.ownerWorkspaceId === activeWorkspace.id ||
    (activeWorkspace.type === "personal" && !product.ownerWorkspaceId && product.creatorId === user.id);
  const moved = () => NextResponse.json({ message: "پیش‌نویس به هویت دیگری تعلق دارد." }, { status: 403 });
  const replay = async () => {
    if (!receipt) return null;
    const row = await prisma.product.findUnique({
      where: { submissionKey: receipt.submissionKey },
      select: { submissionPayloadHash: true, slug: true, ownerWorkspaceId: true, creatorId: true },
    });
    if (row) return belongsToPublisher(row) ? submissionReplay(receipt, row, (value) => saved(value.slug, 200)) : moved();
    const draft = await prisma.productDraftMutationReceipt.findUnique({
      where: { submissionKey: receipt.submissionKey },
      select: { submissionPayloadHash: true, product: { select: { slug: true, ownerWorkspaceId: true, creatorId: true } } },
    });
    if (!draft) return null;
    return belongsToPublisher(draft.product) ? submissionReplay(receipt, draft, (value) => saved(value.product.slug, 200)) : moved();
  };
  const previous = await replay();
  if (previous) return previous;

  try {
    if (draftSlug) {
      const updated = await dbUpdateProduct(draftSlug, user.id, { ...submission, publishMode: body.publishMode }, {
        draftMutation: { workspaceId: activeWorkspace.id, allowLegacy: activeWorkspace.type === "personal", receipt },
      });
      if (updated.ok && !isDraft) {
        scheduleSecurityActivity(request, "product_submitted", { userId: user.id, target: draftSlug, status: 200 });
      }
      if (updated.ok) return saved(draftSlug, 200);
      return NextResponse.json({ message: updated.error }, { status: updated.status });
    }

    const product = await dbCreateProduct(
      submission,
      { id: user.id, name: publisher.displayName, avatar: publisher.image, bio: publisher.bio, workspaceId: activeWorkspace.id, workspaceName: publisher.displayName },
      { status: isDraft ? ReviewStatus.draft : ReviewStatus.pending_review, receipt },
    );
    if (!isDraft) scheduleSecurityActivity(request, "product_submitted", { userId: user.id, target: product.slug, status: 201 });
    return saved(product.slug, 201);
  } catch (error) {
    if (receipt && isUniqueSubmissionError(error)) {
      const concurrent = await replay();
      if (concurrent) return concurrent;
    }
    throw error;
  }
}
