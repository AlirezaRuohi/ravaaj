import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Badge, Button, Card, PageHeader } from "../../../_components/AdminPrimitives";
import { ModerationForm } from "../../../_components/ModerationForm";
import { countProductEngagement, engagementLabels, isEngagementKind, readProductEngagement } from "@/lib/admin/product-engagement";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasEveryPermission, hasPermission } from "@/lib/auth/admin-rbac";
import { prisma } from "@/lib/db/prisma";

const dates = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tehran" });

export default async function Page({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getAdminSession();
  if (!hasEveryPermission(session, ["products.view", "view.audience.products"])) redirect("/403");

  const [{ id }, search] = await Promise.all([params, searchParams]);
  const kind = isEngagementKind(search.kind) ? search.kind : "vote";
  const page = Math.max(1, Math.min(500, Number.parseInt(String(search.page), 10) || 1));
  const user = typeof search.user === "string" ? search.user.trim().slice(0, 80) : "";
  const product = await prisma.product.findUnique({ where: { id }, select: { id: true, slug: true, title: true } });
  if (!product) notFound();

  const canRemove = hasPermission(session, "products.engagement_moderation");
  const [{ items, hasNextPage }, counts] = await Promise.all([
    readProductEngagement(product, kind, page, user || undefined),
    countProductEngagement(product),
  ]);
  const parent = `/admin/products/${encodeURIComponent(id)}`;
  const href = `${parent}/engagement`;
  const url = (nextKind: string, nextPage: number) => `${href}?${new URLSearchParams({
    kind: nextKind, page: String(nextPage), ...(user ? { user } : {}),
  })}`;

  return (
    <div dir="rtl" className="space-y-4">
      <PageHeader title="مدیریت تعاملات محصول" description={product.title} back={{ href: parent, label: "بازگشت به محصول" }} />
      <Card className="space-y-4">
        <nav aria-label="نوع تعامل" className="flex flex-wrap gap-2">
          {Object.entries(engagementLabels).map(([value, label]) => (
            <Link key={value} href={url(value, 1)} aria-current={kind === value ? "page" : undefined} className="admin-soft-link">
              {label} {Object.hasOwn(counts, value) ? counts[value].toLocaleString("fa-IR") : null}
            </Link>
          ))}
        </nav>
        <form action={href} method="get" className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="kind" value={kind} />
          <label className="min-w-0 flex-1 space-y-1 text-xs font-bold sm:max-w-72">
            <span>شناسه کاربر</span>
            <input name="user" dir="ltr" defaultValue={user} maxLength={80} className="admin-input w-full" />
          </label>
          <Button type="submit" variant="secondary">فیلتر</Button>
          {user ? <Link href={`${href}?kind=${kind}`} className="admin-soft-link">پاک کردن فیلتر</Link> : null}
        </form>
      </Card>
      <Card>
        <h2 className="mb-3 text-base font-black text-slate-950">{engagementLabels[kind]}</h2>
        {items.length ? (
          <ul className="divide-y divide-slate-200">
            {items.map((item) => (
              <li key={item.id} className="grid min-w-0 gap-3 py-3 md:grid-cols-[minmax(0,1fr)_minmax(8rem,16rem)]">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
                    <span>{item.user?.name || item.user?.username || item.user?.id || "حساب حذف‌شده یا مهمان"}</span>
                    {item.user?.status === "banned" ? <Badge tone="rose">مسدود</Badge> : null}
                  </div>
                  {item.user ? <p className="break-all text-xs text-slate-500"><bdi>{item.user.id}</bdi></p> : null}
                  <p className="text-xs text-slate-600"><time dateTime={item.createdAt.toISOString()}>{dates.format(item.createdAt)}</time></p>
                  {item.detail ? <p className="whitespace-pre-wrap break-words text-sm text-slate-700">{item.detail}</p> : null}
                  {item.discussionId && kind !== "discussion" ? <p className="break-all text-xs text-slate-500">گفت‌وگو <bdi>{item.discussionId}</bdi></p> : null}
                </div>
                {canRemove ? <div className="md:justify-self-end">
                  <ModerationForm endpoint={`/api${href}`} method="DELETE" label={`حذف ${engagementLabels[kind]}`}
                    fieldLabel="دلیل حذف" payload={{ kind, interactionId: item.id }}
                    details={kind === "discussion" ? "متن و لایک‌های گفت‌وگو حذف می‌شوند. پاسخ‌ها جداگانه قابل مدیریت‌اند." : undefined} />
                </div> : null}
              </li>
            ))}
          </ul>
        ) : <p className="py-3 text-sm text-slate-600">تعامل فعالی در این فهرست پیدا نشد.</p>}
        {page > 1 || hasNextPage ? <nav aria-label="صفحه‌بندی تعاملات" className="mt-4 flex flex-wrap items-center gap-2">
          {page > 1 ? <Link className="admin-soft-link" href={url(kind, page - 1)}>قبلی</Link> : null}
          <span className="text-xs text-slate-500">صفحه {page.toLocaleString("fa-IR")}</span>
          {hasNextPage && page < 500 ? <Link className="admin-soft-link" href={url(kind, page + 1)}>بعدی</Link> : null}
        </nav> : null}
      </Card>
    </div>
  );
}
