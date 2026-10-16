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
import { validateProductSubmission } from "@/lib/products/submission-validation";
import { resolveProductCategoryQuery } from "@/lib/product-categories";
import { readPreviewPublicMirror } from "@/lib/data/preview-public-mirror";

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
    const kindValue = search.get("kind");
    const kindGroup = kindValue === "website" || kindValue === "app" || kindValue === "digital" || kindValue === "physical" || kindValue === "hardware" || kindValue === "service" ? kindValue : undefined;
    const allowedStatus = new Set(["ready", "sale", "beta", "building"] as const);
    const statusGroups = (search.get("status") || "").split(",").filter((value): value is "ready" | "sale" | "beta" | "building" => allowedStatus.has(value as "ready" | "sale" | "beta" | "building"));
    const sortValue = search.get("sort");
    const sort = sortValue === "oldest" || sortValue === "popular" || sortValue === "support" ? sortValue : "newest";
    const options = { page, pageSize, query, category, kindGroup, statusGroups, sort } as const;
    const [products, total] = await Promise.all([dbListProducts(options), dbCountProducts(options)]);
    const snapshot = await readPreviewPublicMirror<{ products: typeof products }>("products");
    const mirrored = (snapshot?.products ?? []).filter((item) => {
      if (products.some((local) => local.slug === item.slug)) return false;
      if (query && ![item.name, item.tagline, item.description, item.category].some((s) => (s ?? "").toLocaleLowerCase("fa-IR").includes(query.toLocaleLowerCase("fa-IR")))) return false;
      if (category && item.category !== category) return false;
      if (kindGroup === "physical" || kindGroup === "hardware") return false;
      if (kindGroup && kindGroup !== "digital" && kindGroup !== item.kind) return false;
      if (statusGroups.length && !statusGroups.includes(item.status as typeof statusGroups[number])) return false;
      return true;
    });
    const displayed = page === 1 ? [...products, ...mirrored].slice(0, pageSize) : products;
    const displayedTotal = total + mirrored.length;
    return NextResponse.json(
      {
        products: displayed,
        pagination: { page, pageSize, total: displayedTotal, totalPages: Math.max(1, Math.ceil(displayedTotal / pageSize)), hasMore: page * pageSize < displayedTotal },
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

  const textFields: Record<string, string> = { name: "نام محصول", tagline: "شعار محصول", shortDescription: "توضیح کوتاه", description: "توضیحات", kind: "نوع عرضه", category: "دسته کاربردی", stage: "مرحله محصول", draftSlug: "شناسه پیش‌نویس" };
  const parsed = productSubmissionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = String(issue?.path[0] ?? "");
    const message = issue?.code === "custom"
      ? issue.message
      : textFields[field]
        ? textFields[field] + " باید به‌صورت متن وارد شود."
        : "اطلاعات ارسالی محصول معتبر نیست. فرم را بررسی کن.";
    return NextResponse.json({ message, fields: field ? [field] : [] }, { status: 400 });
  }
  const body = parsed.data;
  const activeMembership = await resolveContentWorkspaceForUser(user.id, body.ownerWorkspaceId);
  const activeWorkspace = activeMembership.workspace;
  const publisher = await resolvePublisherIdentity(activeWorkspace.id);
  const isDraft = body.publishMode === "draft";

  const publicationIssues = validateProductSubmission(body as Record<string, unknown>, {
    requirePublicationFields: !isDraft,
  });
  if (publicationIssues.length) {
    return NextResponse.json(
      { message: publicationIssues[0].message, fields: publicationIssues.map((issue) => issue.field) },
      { status: 400 },
    );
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
