import Link from "next/link";
import { redirect } from "next/navigation";
import { Activity, ChevronDown, CircleAlert, ListFilter, ShieldAlert, Vote } from "lucide-react";
import type { ReactNode } from "react";
import { Badge, Card, EmptyState, PageHeader } from "../_components/AdminPrimitives";
import { ModerationForm } from "../_components/ModerationForm";
import { MonitoringFilters, RefreshMonitoring } from "./MonitoringFilters";
import {
  MONITORING_PAGE_SIZE, readProductEvents, readSecurityActivity, readVoteAlerts, type MonitoringDays,
} from "@/lib/admin/monitoring";
import { engagementLabels } from "@/lib/admin/product-engagement";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasEveryPermission, hasPermission } from "@/lib/auth/admin-rbac";
import { logServerWarning } from "@/lib/observability/safe-log";
import { activityLabels } from "@/lib/observability/security-activity";
import {
  VOTE_BURST_MAX_ACCOUNT_HOURS, VOTE_BURST_MIN_USERS, VOTE_BURST_WINDOW_MINUTES,
} from "@/lib/observability/security-policy";

const root = "/admin/monitoring";
const dates = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "medium", timeZone: "Asia/Tehran" });
const numbers = new Intl.NumberFormat("fa-IR");
const rangeLabels = { 1: "۲۴ ساعت", 7: "۷ روز", 30: "۳۰ روز" } as const;
const ranges = [1, 7, 30] as const;
const tabs = [
  { id: "activity", label: "لاگ درخواست‌ها", short: "درخواست‌ها", icon: Activity },
  { id: "interactions", label: "سابقه تعاملات محصول", short: "تعاملات", icon: Vote },
  { id: "alerts", label: "هشدارهای رأی‌گیری", short: "هشدارها", icon: ShieldAlert },
] as const;
const interactionLabels: Record<string, string> = engagementLabels;
const transitions: Record<string, string> = { added: "ثبت شد", removed: "برداشته شد", created: "ایجاد شد" };

type View = (typeof tabs)[number]["id"];
type RawParams = Record<string, string | string[] | undefined>;
type LogEntry = {
  id: string;
  title: string;
  at: Date;
  description: ReactNode;
  result?: string | null;
  tone?: "emerald" | "amber" | "rose" | "slate";
  fields: Array<{ label: string; value: string | null | undefined }>;
  actions?: ReactNode;
};

function href(params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  return `${root}?${search}`;
}

function filtersFrom(search: RawParams) {
  const tab: View = search.tab === "alerts" || search.tab === "interactions" ? search.tab : "activity";
  const query = typeof search.q === "string" ? search.q.trim().slice(0, 160) : "";
  const user = tab === "interactions" && typeof search.user === "string" ? search.user.trim().slice(0, 80) : "";
  const days: MonitoringDays = ranges.find((range) => String(range) === search.days) ?? (query || user ? 30 : 7);
  const page = Math.max(1, Math.min(500, Number.parseInt(String(search.page), 10) || 1));
  const status = search.status === "reviewed" ? "reviewed" as const : "open" as const;
  const labels = tab === "interactions" ? interactionLabels : activityLabels;
  const kind = typeof search.kind === "string" && Object.hasOwn(labels, search.kind) ? search.kind : "";
  return { tab, query, user, days, page, status, kind };
}

function Timestamp({ value }: { value: Date }) {
  if (!Number.isFinite(value.getTime())) return <span>زمان نامشخص</span>;
  return <time dateTime={value.toISOString()}>{dates.format(value)}</time>;
}

function Timeline({ rows }: { rows: LogEntry[] }) {
  return (
    <ul className="overflow-hidden rounded-xl border border-slate-200 divide-y divide-slate-100">
      {rows.map((row) => (
        <li key={row.id} className="min-w-0 bg-white">
          <details className="group">
            <summary className="grid min-w-0 cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-lg px-3 py-3 text-right hover:bg-violet-50/50 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-violet-600 sm:px-4 lg:grid-cols-[minmax(0,1fr)_auto_auto] [&::-webkit-details-marker]:hidden">
              <div className="min-w-0 space-y-1">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="break-words text-sm font-black text-slate-950">{row.title}</span>
                  {row.result ? <Badge tone={row.tone}>{row.result}</Badge> : null}
                </div>
                <div className="min-w-0 text-xs leading-5 text-slate-600 [overflow-wrap:anywhere]">{row.description}</div>
              </div>
              <span className="col-start-1 row-start-2 text-xs font-medium text-slate-600 lg:col-start-2 lg:row-start-1">
                <Timestamp value={row.at} />
              </span>
              <span aria-label="جزئیات رویداد" className="col-start-2 row-span-2 row-start-1 flex items-center gap-1 rounded-lg border border-violet-100 px-2 py-1.5 text-xs font-bold text-violet-700 lg:col-start-3 lg:row-span-1">
                جزئیات <ChevronDown className="h-4 w-4 motion-safe:transition-transform group-open:rotate-180" aria-hidden="true" />
              </span>
            </summary>
            <div className="border-t border-violet-100 bg-violet-50/35 px-3 py-3 sm:px-4">
              <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {row.fields.filter(({ value }) => Boolean(value)).map(({ label, value }) => (
                  <div key={label} className="min-w-0">
                    <dt className="mb-1 text-xs font-bold text-slate-600">{label}</dt>
                    <dd className="select-text break-all text-sm text-slate-900"><bdi>{value}</bdi></dd>
                  </div>
                ))}
              </dl>
              {row.actions ? <div className="mt-3 flex flex-wrap gap-2">{row.actions}</div> : null}
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}

function httpResult(status: string | null): Pick<LogEntry, "result" | "tone"> {
  if (!status) return {};
  const code = Number(status);
  if (code >= 400) return { result: `ناموفق · ${status}`, tone: "rose" };
  if (code >= 200 && code < 300) return { result: `موفق · ${status}`, tone: "emerald" };
  return { result: status, tone: "slate" };
}

export default async function Page({ searchParams }: { searchParams: Promise<RawParams> }) {
  const session = await getAdminSession();
  if (!hasPermission(session, "monitoring.view")) redirect("/403");

  const { tab, query, user, days, page, status, kind } = filtersFrom(await searchParams);
  const canSeeIp = hasPermission(session, "monitoring.view_ip");
  const canReview = hasPermission(session, "monitoring.review");
  const canSeeProduct = hasPermission(session, "products.view");
  const canSeeEngagement = hasEveryPermission(session, ["products.view", "view.audience.products"]);
  const canSeeUsers = hasPermission(session, "users.view");
  const current = { tab, q: query, user, days, kind, status: tab === "alerts" ? status : undefined };
  const hasFilters = Boolean(query || kind || user);
  const labels = tab === "interactions" ? interactionLabels : activityLabels;

  let rows: LogEntry[] = [];
  let alerts: Awaited<ReturnType<typeof readVoteAlerts>> = [];
  let readFailed = false;

  try {
    if (tab === "activity") {
      const activity = await readSecurityActivity(page, canSeeIp, query || undefined, { days, kind: kind || undefined });
      rows = activity.map((event) => ({
        id: event.requestId,
        title: event.kind && Object.hasOwn(activityLabels, event.kind)
          ? activityLabels[event.kind as keyof typeof activityLabels] : event.kind || "رویداد درخواست",
        at: event.createdAt,
        description: <bdi dir="ltr">{event.method} {event.path}</bdi>,
        ...httpResult(event.status),
        fields: [
          { label: "شناسه درخواست", value: event.requestId },
          { label: "شناسه کاربر", value: event.userId },
          { label: "مورد ثبت‌شده", value: event.target },
          ...(canSeeIp ? [{ label: "نشانی IP", value: event.ipAddress }] : []),
        ],
        actions: event.userId ? <>
          {!query || query !== event.userId ? <Link className="admin-soft-link" href={href({ tab, q: event.userId, days: 30 })}>سایر لاگ‌های کاربر</Link> : null}
          <Link className="admin-soft-link" href={href({ tab: "interactions", user: event.userId, days: 30 })}>تعاملات کاربر</Link>
          {canSeeUsers ? <Link className="admin-soft-link" href={`/admin/users/${encodeURIComponent(event.userId)}`}>پرونده کاربر</Link> : null}
        </> : undefined,
      }));
    } else if (tab === "interactions") {
      const events = await readProductEvents(page, { days, kind: kind || undefined, userId: user || undefined, query: query || undefined });
      rows = events.map((event) => ({
        id: event.eventId,
        title: Object.hasOwn(interactionLabels, event.interactionType) ? interactionLabels[event.interactionType] : event.interactionType,
        at: event.occurredAt,
        description: event.product.title,
        result: Object.hasOwn(transitions, event.transition) ? transitions[event.transition] : event.transition,
        tone: event.transition === "removed" ? "amber" : "emerald",
        fields: [
          { label: "شناسه کاربر", value: event.userId },
          { label: "شناسه درخواست", value: event.requestId },
          { label: "شناسه محصول", value: event.product.id },
        ],
        actions: <>
          <Link className="admin-soft-link" href={href({ tab: "activity", q: event.userId, days: 30 })}>لاگ درخواست‌های کاربر</Link>
          {canSeeProduct ? <Link className="admin-soft-link" href={`/admin/products/${encodeURIComponent(event.product.id)}`}>پرونده محصول</Link> : null}
          {canSeeEngagement ? <Link className="admin-soft-link" href={`/admin/products/${encodeURIComponent(event.product.id)}/engagement`}>مدیریت تعاملات</Link> : null}
        </>,
      }));
    } else {
      alerts = await readVoteAlerts(status, page);
    }
  } catch {
    logServerWarning("[admin:monitoring] read failed", { tab });
    readFailed = true;
  }

  const hasNext = rows.length + alerts.length > MONITORING_PAGE_SIZE;
  const title = tabs.find((item) => item.id === tab)?.label;

  return (
    <div dir="rtl" className="min-w-0 space-y-4">
      <PageHeader title="مانیتورینگ"
        action={hasPermission(session, "system_status.view")
          ? <Link className="admin-soft-link" href="/admin/system-status">وضعیت سرویس‌ها و خطاها</Link>
          : undefined}
      />
      <nav aria-label="بخش‌های مانیتورینگ" className="grid grid-cols-3 gap-1 rounded-2xl border border-violet-100 bg-white p-1.5 sm:gap-2 sm:p-2">
        {tabs.map(({ id, label, short, icon: Icon }) => (
          <Link
            key={id}
            href={href({ tab: id })}
            prefetch={false}
            aria-label={label}
            aria-current={tab === id ? "page" : undefined}
            className="flex min-h-11 min-w-0 items-center justify-center gap-1 rounded-xl border border-transparent px-1.5 py-2 text-xs font-bold sm:justify-start sm:gap-2 sm:px-3 sm:text-sm text-slate-700 hover:bg-violet-50/70 focus-visible:outline-2 focus-visible:outline-violet-600 aria-[current=page]:border-violet-200 aria-[current=page]:bg-violet-50 aria-[current=page]:text-violet-800"
          >
            <Icon className="hidden h-4 w-4 shrink-0 min-[360px]:block" aria-hidden="true" />
            <span className="sm:hidden">{short}</span>
            <span className="hidden sm:inline">{label}</span>
          </Link>
        ))}
      </nav>

      {tab !== "alerts" ? (
        <Card className="min-w-0 space-y-4 p-3 sm:p-4">
          <div className="flex flex-wrap items-center gap-2">
            <ListFilter className="h-4 w-4 text-violet-700" aria-hidden="true" />
            <nav aria-label="بازه زمانی لاگ" className="flex flex-wrap gap-2">
              {ranges.map((range) => <Link key={range} href={href({ ...current, days: range })}
                prefetch={false} className="admin-soft-link" aria-current={days === range ? "page" : undefined}>
                {rangeLabels[range]}
              </Link>)}
            </nav>
            {user ? <p className="min-w-0 break-all text-xs font-bold text-slate-600">کاربر <bdi>{user}</bdi></p> : null}
          </div>
          <MonitoringFilters key={`${tab}|${query}|${kind}|${user}`}
            tab={tab} days={days} query={query} user={user} initialKind={kind}
            queryHint={tab === "activity"
              ? (canSeeIp ? "شناسه کاربر، درخواست یا IP" : "شناسه کاربر یا درخواست")
              : "شناسه کاربر، درخواست یا محصول"}
            options={[{ value: "", label: "همه رویدادها" }, ...Object.entries(labels).map(([value, label]) => ({ value, label }))]}
            clearHref={hasFilters ? href({ tab, days }) : undefined}
          />
        </Card>
      ) : null}

      <Card className="min-w-0 space-y-4 p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-black text-slate-950">{title}</h2>
            {tab !== "alerts" ? <p className="mt-1 text-xs text-slate-600">به وقت تهران · جدیدترین رویدادها در ابتدا</p> : null}
          </div>
          <RefreshMonitoring />
        </div>
        {tab === "alerts" ? (
          <>
            <div className="flex flex-wrap gap-2" aria-label="وضعیت هشدار">
              <Link className="admin-soft-link" aria-current={status === "open" ? "page" : undefined} href={href({ tab, status: "open" })}>در انتظار بررسی</Link>
              <Link className="admin-soft-link" aria-current={status === "reviewed" ? "page" : undefined} href={href({ tab, status: "reviewed" })}>بررسی‌شده</Link>
            </div>
            {!readFailed ? <p className="flex items-start gap-2 text-xs leading-6 text-slate-600">
              <CircleAlert className="mt-1 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              با رأی حداقل {numbers.format(VOTE_BURST_MIN_USERS)} حساب با عمر حداکثر {numbers.format(VOTE_BURST_MAX_ACCOUNT_HOURS)} ساعت به یک محصول در {numbers.format(VOTE_BURST_WINDOW_MINUTES)} دقیقه، هشدار بررسی ثبت می‌شود.
            </p> : null}
          </>
        ) : null}

        {readFailed ? (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm leading-7 text-rose-800">دریافت اطلاعات این بخش با خطا روبه‌رو شد. دوباره به‌روزرسانی کن.</div>
        ) : tab === "alerts" ? (
          alerts.length ? <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200">
            {alerts.slice(0, MONITORING_PAGE_SIZE).map((alert) => (
              <li key={alert.recordId} className="grid min-w-0 gap-3 p-3 md:grid-cols-[minmax(0,1fr)_auto] sm:p-4">
                <div className="min-w-0 space-y-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className="break-words text-sm font-black text-slate-950">{alert.productTitle ?? "محصول حذف‌شده"}</span>
                    <Badge tone={status === "open" ? "amber" : "emerald"}>{numbers.format(alert.userCount)} رأی‌دهنده تازه‌ثبت‌نام‌شده</Badge>
                  </div>
                  <div className="text-xs leading-6 text-slate-600"><Timestamp value={new Date(alert.firstVoteAt)} /> تا <Timestamp value={new Date(alert.lastVoteAt)} /></div>
                  <div className="flex flex-wrap gap-2">
                    {alert.productTitle && canSeeEngagement ? <Link className="admin-soft-link" href={`/admin/products/${encodeURIComponent(alert.productId)}/engagement`}>بررسی رأی‌ها</Link> : null}
                    {alert.sampleUserIds.map((id) => <Link key={id} href={href({ tab: "interactions", user: id, days: 30 })} className="admin-soft-link max-w-full" title={id}><bdi className="truncate">{id}</bdi></Link>)}
                  </div>
                </div>
                {canReview && status === "open" ? <div className="min-w-0 md:max-w-60">
                  <ModerationForm method="PATCH" endpoint={`/api/admin/monitoring/alerts/${encodeURIComponent(alert.recordId)}`}
                    label="ثبت نتیجه بررسی" fieldLabel="نتیجه بررسی" />
                </div> : null}
              </li>
            ))}
          </ul> : <EmptyState title={page > 1 ? "این صفحه هشداری ندارد" : "هشداری در این وضعیت ثبت نشده است"} />
        ) : rows.length ? (
          <Timeline rows={rows.slice(0, MONITORING_PAGE_SIZE)} />
        ) : (
          <EmptyState title={page > 1 ? "این صفحه رویدادی ندارد" : "رویدادی پیدا نشد"}
            description={page > 1 ? undefined : hasFilters ? "فیلترها یا شناسه را بررسی کن." : `در بازهٔ ${rangeLabels[days]} رویدادی ثبت نشده است.`} />
        )}
        {!readFailed && (page > 1 || hasNext) ? <nav aria-label="صفحه‌بندی نتایج" className="flex flex-wrap items-center justify-end gap-2">
          {page > 1 ? <Link className="admin-soft-link" href={href({ ...current, page: page - 1 })}>صفحه قبل</Link> : null}
          <span className="text-xs text-slate-600">صفحه {numbers.format(page)}</span>
          {hasNext && page < 500 ? <Link className="admin-soft-link" href={href({ ...current, page: page + 1 })}>صفحه بعد</Link> : null}
        </nav> : null}
      </Card>
    </div>
  );
}
