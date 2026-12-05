import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge, Button, Card, PageHeader } from "../_components/AdminPrimitives";
import { ModerationForm } from "../_components/ModerationForm";
import { MONITORING_PAGE_SIZE, readSecurityActivity, readUserProductEvents, readVoteAlerts } from "@/lib/admin/monitoring";
import { engagementLabels, isEngagementKind } from "@/lib/admin/product-engagement";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasEveryPermission, hasPermission } from "@/lib/auth/admin-rbac";
import { activityLabels } from "@/lib/observability/security-activity";
import { ACTIVITY_RETENTION_DAYS, VOTE_BURST_MAX_ACCOUNT_HOURS, VOTE_BURST_MIN_USERS, VOTE_BURST_WINDOW_MINUTES } from "@/lib/observability/security-policy";

const dates = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tehran" });
const number = new Intl.NumberFormat("fa-IR");
const transitionLabels: Record<string, string> = { added: "ثبت شد", removed: "برداشته شد", created: "ایجاد شد" };

function date(value: Date | string) {
  return dates.format(new Date(value));
}

function link(input: Record<string, string>) {
  return `/admin/monitoring?${new URLSearchParams(input)}`;
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await getAdminSession();
  if (!hasPermission(session, "monitoring.view")) redirect("/403");
  const search = await searchParams;
  const q = typeof search.q === "string" ? search.q.trim().slice(0, 160) : "";
  const user = typeof search.user === "string" ? search.user.trim().slice(0, 80) : "";
  const page = Math.max(1, Math.min(500, Number.parseInt(String(search.page), 10) || 1));
  const tab = search.tab === "activity" ? "activity" : search.tab === "interactions" && user ? "interactions" : "alerts";
  const status = search.status === "reviewed" ? "reviewed" : "open";
  const canSeeIp = hasPermission(session, "monitoring.view_ip");
  const canReview = hasPermission(session, "monitoring.review");
  const canSeeProduct = hasPermission(session, "products.view");
  const canSeeEngagement = hasEveryPermission(session, ["products.view", "view.audience.products"]);

  const [alerts, activity, interactions] = await Promise.all([
    tab === "alerts" ? readVoteAlerts(status, page) : [],
    tab === "activity" ? readSecurityActivity(page, canSeeIp, q || undefined) : [],
    tab === "interactions" ? readUserProductEvents(user, page) : [],
  ]);
  const size = alerts.length + activity.length + interactions.length;
  const paginate = (nextPage: number) => link({ tab, status, q, user, page: String(nextPage) });

  return (
    <div dir="rtl" className="space-y-4">
      <PageHeader title="مانیتورینگ و هشدار تقلب"
        action={hasPermission(session, "system_status.view") ? <Link className="admin-soft-link" href="/admin/system-status">وضعیت سرویس‌ها و خطاها</Link> : undefined}
      />
      <nav aria-label="نماهای مانیتورینگ" className="flex flex-wrap gap-2">
        <Link className="admin-soft-link" aria-current={tab === "alerts" ? "page" : undefined} href={link({ tab: "alerts" })}>هشدارهای رأی‌گیری</Link>
        <Link className="admin-soft-link" aria-current={tab === "activity" ? "page" : undefined} href={link({ tab: "activity", ...(user ? { q: user } : {}) })}>فعالیت کاربران</Link>
        {user ? <Link className="admin-soft-link" aria-current={tab === "interactions" ? "page" : undefined} href={link({ tab: "interactions", user })}>سابقه تعامل کاربر</Link> : null}
      </nav>
      {tab === "alerts" ? (
        <Card className="space-y-3">
          <h2 className="text-base font-black text-slate-950">رأی‌گیری مشکوک</h2>
          <p className="text-sm text-slate-600">با رأی حداقل {number.format(VOTE_BURST_MIN_USERS)} حساب با عمر حداکثر {number.format(VOTE_BURST_MAX_ACCOUNT_HOURS)} ساعت به یک محصول در {number.format(VOTE_BURST_WINDOW_MINUTES)} دقیقه، هشدار بررسی ثبت می‌شود.</p>
          <nav aria-label="وضعیت هشدار" className="flex flex-wrap gap-2">
            <Link className="admin-soft-link" aria-current={status === "open" ? "page" : undefined} href={link({ tab, status: "open" })}>باز</Link>
            <Link className="admin-soft-link" aria-current={status === "reviewed" ? "page" : undefined} href={link({ tab, status: "reviewed" })}>بررسی‌شده</Link>
          </nav>
          {alerts.length ? <ul className="divide-y divide-slate-200">
            {alerts.slice(0, MONITORING_PAGE_SIZE).map((alert) => (
              <li key={alert.recordId} className="grid gap-3 py-3 md:grid-cols-[minmax(0,1fr)_minmax(8rem,16rem)]">
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="break-words text-sm font-black">{alert.productTitle ?? "محصول حذف‌شده"}</span>
                    <Badge tone={status === "open" ? "amber" : "emerald"}>{number.format(alert.userCount)} رأی‌دهنده تازه‌ثبت‌نام‌شده</Badge>
                  </div>
                  <p className="text-xs text-slate-600">{date(alert.firstVoteAt)} تا {date(alert.lastVoteAt)}</p>
                  <div className="flex flex-wrap gap-2">
                    {alert.productTitle && canSeeEngagement ? <Link className="admin-soft-link" href={`/admin/products/${encodeURIComponent(alert.productId)}/engagement`}>بررسی رأی‌ها</Link> : null}
                    {alert.sampleUserIds.map((userId) => (
                      <Link key={userId} href={link({ tab: "interactions", user: userId })} className="admin-soft-link max-w-full" title={userId}><bdi className="truncate">{userId}</bdi></Link>
                    ))}
                  </div>
                </div>
                {canReview && status === "open" ? <div className="md:justify-self-end">
                  <ModerationForm method="PATCH" endpoint={`/api/admin/monitoring/alerts/${encodeURIComponent(alert.recordId)}`}
                    label="ثبت نتیجه بررسی" fieldLabel="نتیجه بررسی" />
                </div> : null}
              </li>
            ))}
          </ul> : <p className="py-3 text-sm text-slate-600">هشداری در این وضعیت ثبت نشده است.</p>}
        </Card>
      ) : null}

      {tab === "activity" ? (
        <Card className="space-y-3">
          <h2 className="text-base font-black text-slate-950">ثبت‌نام، ورود و ارسال درخواست</h2>
          <p className="text-sm text-slate-600">{q ? `نتایج جست‌وجو در ${number.format(ACTIVITY_RETENTION_DAYS)} روز اخیر` : "رویدادهای ۲۴ ساعت اخیر"} به وقت تهران</p>
          <form action="/admin/monitoring" method="get" className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="tab" value="activity" />
            <label className="min-w-0 flex-1 space-y-1 text-xs font-bold sm:max-w-96">
              <span>{canSeeIp ? "شناسه کاربر، شناسه درخواست یا IP" : "شناسه کاربر یا شناسه درخواست"}</span>
              <input name="q" defaultValue={q} maxLength={160} dir="ltr" className="admin-input w-full" />
            </label>
            <Button type="submit" variant="secondary">جست‌وجو</Button>
            {q ? <Link className="admin-soft-link" href={link({ tab })}>پاک کردن فیلتر</Link> : null}
          </form>
          {activity.length ? <ul className="divide-y divide-slate-200">
            {activity.slice(0, MONITORING_PAGE_SIZE).map((event) => (
              <li key={event.requestId} className="grid min-w-0 gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm font-black">
                    {activityLabels[event.kind as keyof typeof activityLabels] ?? event.kind}
                    <Badge tone={Number(event.status) >= 400 ? "rose" : "emerald"}><bdi>{event.status}</bdi></Badge>
                  </div>
                  <p className="break-all text-xs text-slate-600"><bdi>{event.method} {event.path}</bdi></p>
                  <p className="text-xs text-slate-600"><time dateTime={event.createdAt.toISOString()}>{date(event.createdAt)}</time></p>
                  {event.target ? <p className="break-all text-xs text-slate-600">مورد <bdi>{event.target}</bdi></p> : null}
                </div>
                <div className="min-w-0 space-y-1 break-all text-xs text-slate-600">
                  <p>درخواست <bdi>{event.requestId}</bdi></p>
                  {canSeeIp && event.ipAddress ? <p>IP <bdi>{event.ipAddress}</bdi></p> : null}
                  {event.userId ? <Link className="inline-block underline underline-offset-4" href={link({ tab: "interactions", user: event.userId })}>تعاملات <bdi>{event.userId}</bdi></Link> : null}
                </div>
              </li>
            ))}
          </ul> : <p className="py-3 text-sm text-slate-600">رویدادی در این بازه پیدا نشد.</p>}
        </Card>
      ) : null}

      {tab === "interactions" ? (
        <Card className="space-y-3">
          <h2 className="text-base font-black text-slate-950">سابقه ثبت‌شده تعامل کاربر</h2>
          <p className="break-all text-xs text-slate-600"><bdi>{user}</bdi></p>
          {interactions.length ? <ul className="divide-y divide-slate-200">
            {interactions.slice(0, MONITORING_PAGE_SIZE).map((event) => (
              <li key={event.eventId} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <div className="min-w-0 space-y-1">
                  <p className="break-words text-sm font-black">
                    {isEngagementKind(event.interactionType) ? engagementLabels[event.interactionType] : event.interactionType}
                    {" · "}{transitionLabels[event.transition] ?? event.transition}
                  </p>
                  {canSeeProduct ? <Link href={`/admin/products/${encodeURIComponent(event.product.id)}`} className="text-sm underline underline-offset-4">{event.product.title}</Link> : <p className="text-sm">{event.product.title}</p>}
                </div>
                <div className="min-w-0 space-y-1 text-xs text-slate-600">
                  <p><time dateTime={event.occurredAt.toISOString()}>{date(event.occurredAt)}</time></p>
                  <p className="break-all">درخواست <bdi>{event.requestId}</bdi></p>
                </div>
              </li>
            ))}
          </ul> : <p className="py-3 text-sm text-slate-600">در ۳۰ روز اخیر تعاملی برای این کاربر ثبت نشده است.</p>}
        </Card>
      ) : null}
      {page > 1 || size > MONITORING_PAGE_SIZE ? <nav aria-label="صفحه‌بندی" className="flex flex-wrap items-center gap-2">
        {page > 1 ? <Link className="admin-soft-link" href={paginate(page - 1)}>قبلی</Link> : null}
        <span className="text-xs text-slate-500">صفحه {number.format(page)}</span>
        {size > MONITORING_PAGE_SIZE && page < 500 ? <Link className="admin-soft-link" href={paginate(page + 1)}>بعدی</Link> : null}
      </nav> : null}
    </div>
  );
}
