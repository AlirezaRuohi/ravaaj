import { isUniqueSubmissionError, readSubmissionReceipt, submissionReplay } from "@/lib/http/submission-idempotency";
import { userCanManageOwnedEntity } from "@/lib/workspaces/service";
import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { withApiErrors } from "@/lib/http/api-errors";
import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { dbGetProductBySlug, dbUpdateProduct, dbDeleteProduct } from "@/lib/data/products";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { productMutationFailure } from "@/lib/products/mutation-errors";
import { productSubmissionSchema } from "@/lib/products/submission-schema";
import { productSubmissionFieldErrors, validateProductSubmission } from "@/lib/products/submission-validation";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return withApiErrors("app/api/products/[slug]/route.ts:GET", "دریافت محصول", async () => {
    const { slug } = await params;
    // Allow the authenticated owner/team to view draft and pending-review
    // products while preserving the public visibility rules for other users.
    const userId = await getSessionUserId();
    const product = await dbGetProductBySlug(slug, userId ?? undefined);

    if (!product) {
      const existing = await prisma.product.findUnique({ where: { slug }, select: { status: true } });
      if (existing?.status === "removed") {
        return NextResponse.json({ error: "این محصول حذف شده است.", code: "removed" }, { status: 410 });
      }
      return NextResponse.json({ error: "محصول انتخاب‌شده پیدا نشد." }, { status: 404 });
    }

    return NextResponse.json({ product });
  });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  try {
    return await updateProduct(request, params);
  } catch (error) {
    return productMutationFailure(error, "update");
  }

  });
}

async function updateProduct(request: Request, params: Promise<{ slug: string }>) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
  const limited = await authenticatedWriteRateLimit("product-update", userId, { limit: 30 });
  if (limited) return limited;
  const bodyResult = await readBoundedJsonObject(request, 128 * 1024);
  if (!bodyResult.ok) return NextResponse.json({ message: bodyResult.message }, { status: bodyResult.status });
  const rawBody = bodyResult.value;
  const parsed = productSubmissionSchema.safeParse(rawBody);
  if (!parsed.success) {
    const fieldErrors = Object.fromEntries(parsed.error.issues.flatMap((issue) => {
      const field = String(issue.path[0] ?? "");
      if (!field) return [];
      return [[field, issue.code === "custom" ? issue.message : "مقدار این فیلد معتبر نیست."]];
    }));
    const fields = Object.keys(fieldErrors);
    return NextResponse.json({
      message: fields.length ? fieldErrors[fields[0]!] : "اطلاعات فرم معتبر نیست. فرم را بررسی و دوباره ارسال کن.",
      fields, fieldErrors,
    }, { status: 400 });
  }
  const body = rawBody as {
    name?: string;
    tagline?: string;
    shortDescription?: string;
    description?: string;
    kind?: string;
    category?: string;
    stage?: string;
    tags?: unknown;
    iconUrl?: string;
    coverUrl?: string;
    videoUrl?: string;
    videoFileUrl?: string;
    demoUrl?: string;
    gallery?: unknown;
    galleryUrls?: unknown;
    galleryNames?: unknown;
    documents?: unknown;
    badges?: unknown;
    relatedProducts?: unknown;
    updates?: unknown;
    features?: unknown;
    suitableFor?: unknown;
    problem?: string;
    solution?: string;
    competitiveAdvantage?: string;
    faq?: unknown;
    relatedLinks?: string;
    price?: string;
    priceLabel?: string;
    priceNote?: string;
    website?: string;
    contactMethods?: unknown;
    email?: string;
    telegram?: string;
    socialNetwork?: string;
    socialUrl?: string;
    phone?: string;
    purchaseUrl?: string;
    businessModel?: string;
    targetMarkets?: string;
    allowVotes?: boolean;
    allowDiscussions?: boolean;
    allowSupport?: boolean;
    scheduledAt?: string;
    platform?: string;
    language?: string;
    accessModel?: string;
    launchAt?: string;
    iconImageUrl?: string;
    iconImageName?: string;
    coverImageUrl?: string;
    coverImageName?: string;
    publishMode?: "draft" | "review" | "scheduled";
    acceptedTerms?: boolean;
    expectedUpdatedAt?: string;
  };
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ message: "اطلاعات فرم معتبر نیست. فرم را بررسی و دوباره ارسال کن." }, { status: 400 });
  const issues = validateProductSubmission(body as Record<string, unknown>, {
    requirePublicationFields: body.publishMode === "review" || body.publishMode === "scheduled",
  });
  if (issues.length) {
    const fieldErrors = productSubmissionFieldErrors(issues);
    return NextResponse.json({ message: issues[0].message, fields: Object.keys(fieldErrors), fieldErrors }, { status: 400 });
  }
  const readReceipt = readSubmissionReceipt(request, ["product-edit", userId, slug], parsed.data);
  if (readReceipt.error) return readReceipt.error;
  const receipt = readReceipt.receipt;
  const replay = async () => {
    if (!receipt) return null;
    const previous = await prisma.productDraftMutationReceipt.findUnique({
      where: { submissionKey: receipt.submissionKey },
      select: {
        submissionPayloadHash: true,
        createdAt: true,
        product: { select: { ownerWorkspaceId: true, creatorId: true } },
      },
    });
    if (!previous) return null;
    if (!(await userCanManageOwnedEntity({
      userId,
      ownerWorkspaceId: previous.product.ownerWorkspaceId,
      legacyOwnerUserId: previous.product.creatorId,
    }))) return NextResponse.json({ message: "به این محصول دسترسی نداری." }, { status: 403 });
    return submissionReplay(receipt, previous, (value) => NextResponse.json({
      ok: true,
      updatedAt: value.createdAt.toISOString(),
      message: "این نسخه قبلاً ذخیره شده است.",
    }));
  };
  const previous = await replay();
  if (previous) return previous;
  try {
    const result = await dbUpdateProduct(slug, userId, body, {
      expectedUpdatedAt: body.expectedUpdatedAt,
      editReceipt: receipt,
    });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({
      ok: true,
      pendingReview: result.pendingReview,
      requestId: result.requestId,
      updatedAt: "updatedAt" in result ? result.updatedAt : undefined,
      message: result.pendingReview ? "تغییرات برای بررسی ادمین ارسال شد." : body.publishMode === "review" ? "محصول برای بررسی ارسال شد." : "تغییرات محصول ذخیره شد.",
    });
  } catch (error) {
    if (receipt && isUniqueSubmissionError(error)) {
      const concurrent = await replay();
      if (concurrent) return concurrent;
    }
    throw error;
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  return withApiErrors("app/api/products/[slug]/route.ts:DELETE", "حذف محصول", async () => {
    const { slug } = await params;
    const userId = await getSessionUserId();
    if (!userId) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
    const limited = await authenticatedWriteRateLimit("product-delete", userId, { limit: 10, windowSeconds: 60 * 60 });
    if (limited) return limited;
    const result = await dbDeleteProduct(slug, userId);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true });
  });

  });
}
