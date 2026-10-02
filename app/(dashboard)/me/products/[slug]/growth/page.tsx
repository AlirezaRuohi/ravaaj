import Link from "next/link";
import { LockKeyhole, TriangleAlert } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { getGrowthToolsForManager, GrowthToolError } from "@/lib/revenue/growth-tools";
import GrowthToolsClient from "./GrowthToolsClient";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function withWorkspace(href: string, workspaceId: string) {
  if (!workspaceId) return href;
  const url = new URL(href, "https://ravaj.local");
  url.searchParams.set("workspace", workspaceId);
  return url.pathname + url.search;
}

export default async function ProductGrowthToolsPage({ params, searchParams }: Props) {
  const userId = await getSessionUserId();
  const { slug: rawSlug } = await params;
  const query = await searchParams;
  const workspaceId = firstValue(query.workspace)?.trim() || "";
  const slug = decodeURIComponent(rawSlug);

  if (!userId) {
    const next = withWorkspace(
      `/me/products/${encodeURIComponent(slug)}/growth`,
      workspaceId,
    );
    redirect(`/auth?next=${encodeURIComponent(next)}`);
  }

  let data: Awaited<ReturnType<typeof getGrowthToolsForManager>> | null = null;
  let accessError: GrowthToolError | null = null;

  try {
    data = await getGrowthToolsForManager(userId, slug, workspaceId || null);
  } catch (error) {
    if (error instanceof GrowthToolError && error.status === 404) notFound();
    if (
      error instanceof GrowthToolError
      && (error.status === 403 || error.code === "WORKSPACE_MISMATCH")
    ) {
      accessError = error;
    } else {
      throw error;
    }
  }

  if (data) {
    return <GrowthToolsClient initial={data} />;
  }

  if (!accessError) {
    throw new Error("Growth tools access resolution failed without data or a handled access error.");
  }

  const backHref = withWorkspace("/me?view=products", workspaceId);
  const roleDenied = accessError.status === 403;

  return (
    <main dir="rtl" className="min-h-dvh bg-[#fbf9ff] px-4 py-8 sm:px-6">
      <section className="mx-auto max-w-2xl rounded-[28px] border border-violet-100 bg-white p-6 text-center sm:p-8">
        {roleDenied ? (
          <LockKeyhole className="mx-auto h-9 w-9 text-violet-500" />
        ) : (
          <TriangleAlert className="mx-auto h-9 w-9 text-amber-500" />
        )}
        <h1 className="mt-4 text-lg font-black text-slate-900">
          {roleDenied ? "دسترسی مدیریت ابزارهای رشد نداری" : "این محصول در هویت انتخاب‌شده نیست"}
        </h1>
        <p className="mx-auto mt-2 max-w-lg text-sm font-bold leading-7 text-slate-500">
          {roleDenied
            ? "مدیریت این بخش در اختیار مالک، مدیر یا نقش محتوای مجاز همین هویت است. ارتقای پلن جایگزین مجوز دسترسی نیست."
            : "برای جلوگیری از آمیختگی داده بین هویت‌ها، ابزارهای رشد فقط در فضای مالک همان محصول باز می‌شوند."}
        </p>
        <Link
          href={backHref}
          className="mt-5 inline-flex h-11 items-center justify-center rounded-2xl bg-violet-700 px-5 text-sm font-black text-white no-underline"
        >
          بازگشت به محصولات
        </Link>
      </section>
    </main>
  );
}
