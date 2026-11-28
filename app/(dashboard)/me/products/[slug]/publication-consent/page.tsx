import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { draftPublicationHref, getDraftPublicationForOwner, isDraftPublicationRequestId } from "@/lib/products/draft-publication";
import { isSafeProductExternalUrl } from "@/lib/products/submission-validation";
import PublicationConsentActions from "./PublicationConsentActions";

export const metadata = { title: "اجازهٔ انتشار محصول | رواج", robots: { index: false, follow: false } };

export default async function PublicationConsentPage({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ request?: string }>;
}) {
  const { slug } = await params;
  const { request } = await searchParams;
  if (!isDraftPublicationRequestId(request)) notFound();
  const userId = await getSessionUserId();
  if (!userId) redirect("/auth?next=" + encodeURIComponent(draftPublicationHref(slug, request)));
  const product = await getDraftPublicationForOwner(slug, request, userId);
  if (!product) return (
    <main dir="rtl" className="mx-auto max-w-xl space-y-4 px-4 py-10">
      <h1 className="text-xl font-black">درخواست اجازهٔ انتشار در دسترس نیست</h1>
      <p className="text-sm leading-7 text-slate-600">این درخواست ممکن است به نسخهٔ دیگری یا حساب دیگری مربوط باشد.</p>
      <Link href="/me?view=products" className="font-bold text-violet-700 underline">محصولات من</Link>
    </main>
  );

  return (
    <main dir="rtl" className="mx-auto max-w-2xl px-4 py-10">
      <section className="space-y-5 rounded-2xl border border-violet-100 bg-white p-5 sm:p-8">
        <h1 className="text-2xl font-black">درخواست اجازهٔ انتشار «{product.title}»</h1>
        <p className="text-sm leading-7 text-slate-600">تیم رواج این پیش‌نویس را بررسی کرده است. آیا اجازه می‌دهی همین نسخه در سایت رواج منتشر شود؟</p>
        {product.tagline ? <p className="text-sm font-bold">{product.tagline}</p> : null}
        {product.description ? <p className="whitespace-pre-wrap text-sm leading-7 text-slate-600">{product.description}</p> : null}
        <div className="flex flex-wrap gap-4 text-sm font-bold text-violet-700">
          <Link href={"/creator/products/" + encodeURIComponent(slug) + "/edit"} className="underline">مشاهدهٔ فرم پیش‌نویس</Link>
          {product.demoUrl && isSafeProductExternalUrl(product.demoUrl) ? <a href={product.demoUrl} target="_blank" rel="noreferrer" className="underline">لینک مشاهدهٔ محصول</a> : null}
        </div>
        <PublicationConsentActions slug={slug} requestId={request} initialState={product.state} />
      </section>
    </main>
  );
}
