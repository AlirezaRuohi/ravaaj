"use client";

import {
  AlertTriangle,
  ArrowLeftRight,
  ClipboardCheck,
  CreditCard,
  FileCheck2,
  FileText,
  Flag,
  FolderKanban,
  History,
  Landmark,
  Layers3,
  MessageSquareText,
  ReceiptText,
  ShieldAlert,
  Gift,
  TimerReset,
  UserCog,
  WalletCards,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import type { EntityKind } from "../_data/ravaj-template-db";
import { entityDisplayName, formatMoney, getRisk, getStatus, mapStatusToFa, operationsFor, type AdminOperation, type AnyRecord } from "../_lib/admin-config";
import { AdminUserIdTooltip } from "./AdminUserIdTooltip";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { Badge, Button, Card, EmptyState, MetricCard, RiskBadge, StatusBadge, cn } from "./AdminPrimitives";
import { AdminInlineComments } from "./AdminInlineComments";

type Props = {
  slug: string;
  entity: EntityKind;
  record: AnyRecord;
  related: Record<string, AnyRecord[]>;
  onAction: (op?: AdminOperation) => void;
};

// نوارِ عملیاتِ اختصاصیِ هر بخش — هر موجودیت عملیاتِ مخصوص خودش را دارد
function OperationsBar({ entity, record, onAction }: { entity: EntityKind; record: AnyRecord; onAction: (op?: AdminOperation) => void }) {
  const ops = operationsFor(entity);
  const toneCls = (tone?: AdminOperation["tone"]) =>
    tone === "approve" ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
      : tone === "reject" ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
      : tone === "warn" ? "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
      : "border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100";
  return (
    <Card className="p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-black text-slate-900">عملیاتِ این بخش</p>
          <p className="mt-0.5 text-xs font-bold text-slate-400">هر عملیات با دلیل و در گزارش ممیزی ثبت می‌شود · وضعیت فعلی: <span className="font-black text-violet-700">{mapStatusToFa(getStatus(record))}</span></p>
        </div>
        <span className="rounded-full bg-slate-50 px-3 py-1 text-[11px] font-black text-slate-500 ring-1 ring-slate-200">{record.id}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {ops.map((op) => (
          <button
            key={op.key}
            type="button"
            onClick={() => onAction(op)}
            className={cn("cursor-pointer rounded-2xl border px-4 py-2.5 text-sm font-black transition", toneCls(op.tone))}
          >
            {op.label}
          </button>
        ))}
      </div>
    </Card>
  );
}

type TabSpec = { id: string; label: string; icon?: ReactNode; content: ReactNode };
type CommentScope = { entityType: "product" | "campaign" | "need" | "idea" | "user"; entityId: string; entityTitle?: string };
const COMMENT_SCOPE_BY_SLUG: Partial<Record<string, CommentScope["entityType"]>> = {
  products: "product",
  campaigns: "campaign",
  needs: "need",
  ideas: "idea",
  users: "user",
};
function commentScopeFor(slug: string, record: AnyRecord): CommentScope | null {
  const entityType = COMMENT_SCOPE_BY_SLUG[slug];
  const entityId = String(record.id ?? "");
  if (!entityType || !entityId) return null;
  return { entityType, entityId, entityTitle: String(record.title ?? record.name ?? entityId) };
}

export function OperationalDetailPanels(props: Props) {
  let panel: ReactNode;
  if (props.slug === "products") panel = <ProductAdminDetail {...props} />;
  else if (props.slug === "campaigns") panel = <CampaignAdminDetail {...props} />;
  else if (["payments", "manual-payments", "refunds", "settlements", "reconciliation", "ledger"].includes(props.slug)) panel = <FinancialAdminDetail {...props} />;
  else if (["complaints", "comments", "messages", "tickets", "evidence", "risks"].includes(props.slug)) panel = <TrustSupportDetail {...props} />;
  else if (props.slug === "users") panel = <User360Detail {...props} />;
  else if (props.slug === "organizations") panel = <Organization360Detail {...props} />;
  else if (["communications", "reports", "today", "banners", "promotions", "tags"].includes(props.slug)) panel = <GrowthOpsDetail {...props} />;
  else panel = <GenericOperationalDetail {...props} />;

  return (
    <div className="space-y-4">
      {panel}
      <OperationsBar entity={props.entity} record={props.record} onAction={props.onAction} />
      <HydratedDetailData detail={(props.related.__detail ?? [])[0]} related={props.related} onAction={props.onAction} />
    </div>
  );
}

function ProductAdminDetail({ record, related, onAction }: Props) {
  const media = related.mediaAssets ?? [];
  const comments = related.comments ?? [];
  const complaints = related.complaints ?? [];
  const signals = related.signals ?? [];
  const versions = related.productVersions ?? [];
  const edits = related.productEditRequests ?? [];
  const tabs: TabSpec[] = [
    { id: "summary", label: "خلاصه", icon: <Layers3 className="h-4 w-4" />, content: <ProductSummary record={record} media={media} comments={comments} complaints={complaints} signals={signals} onAction={onAction} /> },
    { id: "content", label: "محتوا و خرید", icon: <FileText className="h-4 w-4" />, content: <ProductContent record={record} /> },
    { id: "media", label: "رسانه", icon: <FileCheck2 className="h-4 w-4" />, content: <MediaGrid rows={media} /> },
    { id: "checks", label: "بررسی ادمین", icon: <ClipboardCheck className="h-4 w-4" />, content: <ProductChecklist record={record} /> },
    { id: "signals", label: "کامنت/سیگنال", icon: <MessageSquareText className="h-4 w-4" />, content: <SignalsAndComments comments={comments} signals={signals} commentScope={commentScopeFor("products", record) ?? undefined} /> },
    { id: "history", label: "Version / Diff", icon: <History className="h-4 w-4" />, content: <VersionAndDiff versions={versions} edits={edits} /> },
  ];

  return (
    <div className="space-y-4">
      <OperationalHero
        title="جزئیات محصول"
        description="کنترل محتوا، رسانه، روش خرید، پرداخت خارج از رواج، کامنت‌ها، سیگنال‌ها، گزارش‌ها، History و تصمیم ادمین برای محصول."
        record={record}
        onAction={onAction}
        chips={[record.category, record.paymentMode, record.availabilityStatus].filter(Boolean)}
      />
      <MetricStrip
        items={[
          ["بازدید", record.stats?.views ?? "—", "قیف محصول"],
          ["ذخیره/دنبال", record.stats?.saves ?? record.stats?.follows ?? "—", "سیگنال بازار"],
          ["رسانه", media.length, "Media Review"],
          ["گزارش/کامنت", comments.length + complaints.length, "Trust & Safety"],
        ]}
      />
      <TwoColumnLayout main={<TabbedPanel tabs={tabs} />} side={<ProductRightRail record={record} media={media} complaints={complaints} onAction={onAction} />} />
    </div>
  );
}

function CampaignAdminDetail({ record, related, onAction }: Props) {
  const rewards = related.campaignRewards ?? [];
  const milestones = related.campaignMilestones ?? [];
  const supporters = related.supporters ?? [];
  const payments = related.payments ?? [];
  const refunds = related.refunds ?? [];
  const settlements = related.settlements ?? [];
  const complaints = related.complaints ?? [];
  const tabs: TabSpec[] = [
    { id: "summary", label: "خلاصه کمپین", icon: <FolderKanban className="h-4 w-4" />, content: <CampaignSummary record={record} payments={payments} refunds={refunds} settlements={settlements} onAction={onAction} /> },
    { id: "rewards", label: "پاداش‌ها", icon: <Gift className="h-4 w-4" />, content: <RewardGrid rewards={rewards} /> },
    { id: "milestone", label: "Milestone", icon: <TimerReset className="h-4 w-4" />, content: <MilestoneGrid milestones={milestones} settlements={settlements} /> },
    { id: "supporters", label: "همراهان", icon: <UserCog className="h-4 w-4" />, content: <SupporterTable supporters={supporters} /> },
    { id: "finance", label: "پرداخت/Refund/تسویه", icon: <WalletCards className="h-4 w-4" />, content: <FinanceRelated payments={payments} refunds={refunds} settlements={settlements} /> },
    { id: "risk", label: "ریسک و داوری", icon: <ShieldAlert className="h-4 w-4" />, content: <RiskAndLegal record={record} complaints={complaints} /> },
  ];
  return (
    <div className="space-y-4">
      <OperationalHero
        title="جزئیات همراهی"
        description="فعال‌سازی پرداخت، بررسی پاداش، همراهان، Refund، Milestone، تسویه، پیام عمومی و داوری داخلی کمپین."
        record={record}
        onAction={onAction}
        chips={[record.creatorId, record.paymentActive ? "payment_active" : "payment_locked", record.deliveryDate].filter(Boolean)}
      />
      <MetricStrip
        items={[
          ["هدف", formatMoney(record.targetAmount), "target"],
          ["جذب‌شده", formatMoney(record.currentAmount), "current"],
          ["همراهان", record.supporterCount ?? supporters.length, "supporters"],
          ["Refund باز", refunds.filter((r) => ["requested", "in_review", "approved"].includes(String(r.status))).length, "financial risk"],
        ]}
      />
      <TwoColumnLayout main={<TabbedPanel tabs={tabs} />} side={<CampaignRightRail record={record} milestones={milestones} refunds={refunds} settlements={settlements} onAction={onAction} />} />
    </div>
  );
}

function FinancialAdminDetail({ slug, record, related, onAction }: Props) {
  const payments = related.payments ?? [];
  const manualPayments = related.manualPayments ?? [];
  const refunds = related.refunds ?? [];
  const settlements = related.settlements ?? [];
  const ledger = related.ledgerEntries ?? [];
  const evidence = related.evidenceVault ?? [];
  const tabs: TabSpec[] = [
    { id: "summary", label: "خلاصه مالی", icon: <CreditCard className="h-4 w-4" />, content: <FinancialSummary slug={slug} record={record} ledger={ledger} evidence={evidence} onAction={onAction} /> },
    { id: "reconciliation", label: "Reconciliation", icon: <ArrowLeftRight className="h-4 w-4" />, content: <ReconciliationPanel record={record} related={related} /> },
    { id: "ledger", label: "Ledger", icon: <Landmark className="h-4 w-4" />, content: <LedgerTable rows={ledger} /> },
    { id: "evidence", label: "رسید و Evidence", icon: <ReceiptText className="h-4 w-4" />, content: <EvidenceGrid rows={evidence} /> },
    { id: "related", label: "اتصال‌ها", icon: <Layers3 className="h-4 w-4" />, content: <FinanceRelated payments={[...payments, ...manualPayments]} refunds={refunds} settlements={settlements} /> },
  ];
  return (
    <div className="space-y-4">
      <OperationalHero
        title="کنترل مالی"
        description="کنترل پرداخت، کارت‌به‌کارت، Refund، تسویه، مغایرت، Ledger، رسید و تأیید دوم."
        record={record}
        onAction={onAction}
        chips={[record.method, record.reconciliationStatus, record.financialDocumentNumber].filter(Boolean)}
      />
      <MetricStrip
        items={[
          ["مبلغ", formatMoney(record.amount), "amount"],
          ["Ledger", ledger.length, "entries"],
          ["Evidence", evidence.length, "files"],
          ["وضعیت", mapStatusToFa(getStatus(record)), "state"],
        ]}
      />
      <TwoColumnLayout main={<TabbedPanel tabs={tabs} />} side={<FinancialRightRail record={record} evidence={evidence} ledger={ledger} onAction={onAction} />} />
    </div>
  );
}

function TrustSupportDetail({ slug, record, related, onAction }: Props) {
  const evidence = related.evidenceVault ?? [];
  const comments = related.comments ?? [];
  const reports = related.commentReports ?? [];
  const tickets = related.tickets ?? [];
  const decisions = related.adminDecisions ?? [];
  const tabs: TabSpec[] = [
    { id: "case", label: "پرونده", icon: <ShieldAlert className="h-4 w-4" />, content: <CaseSummary slug={slug} record={record} evidence={evidence} tickets={tickets} onAction={onAction} /> },
    { id: "evidence", label: "Evidence", icon: <FileCheck2 className="h-4 w-4" />, content: <EvidenceGrid rows={evidence} /> },
    { id: "messages", label: "کامنت/پیام", icon: <MessageSquareText className="h-4 w-4" />, content: <SignalsAndComments comments={comments.length ? comments : [record]} signals={[]} reports={reports} /> },
    { id: "enforcement", label: "Enforcement", icon: <Flag className="h-4 w-4" />, content: <EnforcementPanel record={record} decisions={decisions} /> },
  ];
  return (
    <div className="space-y-4">
      <OperationalHero
        title="اعتماد و پشتیبانی"
        description="داوری داخلی، Redaction، Hide/Remove، درخواست مدرک، قفل مکالمه، Enforcement و اتصال به Audit."
        record={record}
        onAction={onAction}
        chips={[record.complaintType, record.entityType, record.fieldGroup].filter(Boolean)}
      />
      <MetricStrip items={[["ریسک", mapStatusToFa(getRisk(record)), "risk"], ["Evidence", evidence.length, "files"], ["گزارش", record.reportCount ?? reports.length, "reports"], ["تیکت", tickets.length, "tickets"]]} />
      <TwoColumnLayout main={<TabbedPanel tabs={tabs} />} side={<TrustRightRail record={record} evidence={evidence} tickets={tickets} onAction={onAction} />} />
    </div>
  );
}

function User360Detail({ record, related, onAction }: Props) {
  const payments = related.payments ?? [];
  const refunds = related.refunds ?? [];
  const tickets = related.tickets ?? [];
  const comments = related.comments ?? [];
  const signals = related.signals ?? [];
  const tabs: TabSpec[] = [
    { id: "profile", label: "پروفایل", content: <ProfileSummary record={record} sensitiveFields={["phone", "email", "credit"]} /> },
    { id: "activity", label: "رفتار و فعالیت", content: <UserActivity record={record} comments={comments} signals={signals} /> },
    { id: "finance", label: "پرداخت و Refund", content: <FinanceRelated payments={payments} refunds={refunds} settlements={[]} /> },
    { id: "support", label: "تیکت و ارتباطات", content: <SupportHistory tickets={tickets} /> },
    { id: "risk", label: "ریسک/محدودیت", content: <RestrictionPanel record={record} onAction={onAction} /> },
  ];
  return (
    <div className="space-y-4">
      <OperationalHero title="User 360" description="پرونده کامل کاربر شامل پرداخت‌ها، همراهی، تیکت، سیگنال، کامنت، نشان، ریسک و عملیات نمایندگی‌شده." record={record} onAction={onAction} chips={[record.maskedPhone, record.city].filter(Boolean)} />
      <MetricStrip items={[["اعتبار هدیه", formatMoney(record.credit), "credit"], ["پرداخت", payments.length, "payments"], ["Refund", refunds.length, "refunds"], ["تیکت", tickets.length, "tickets"]]} />
      <TwoColumnLayout main={<TabbedPanel tabs={tabs} />} side={<AssistedActionRail title="عملیات سریع User 360" actions={["ثبت نیاز برای کاربر", "ثبت پرداخت دستی", "درخواست Refund", "ساخت تیکت", "ارسال پیام", "محدودسازی حساب"]} onAction={onAction} />} />
    </div>
  );
}

function Organization360Detail({ record }: Props) {
  const organizationTypeLabel: Record<string, string> = {
    startup: "استارتاپ",
    company: "شرکت",
    brand: "برند",
    team: "تیم",
    other: "سایر",
  };
  const verificationLabel: Record<string, string> = {
    unverified: "تأییدنشده",
    pending: "در انتظار بررسی",
    verified: "تأییدشده",
    rejected: "ردشده",
  };
  const payoutLabel: Record<string, string> = {
    unverified: "ثبت‌نشده/تأییدنشده",
    pending: "در انتظار بررسی",
    verified: "تأییدشده",
    rejected: "ردشده",
  };
  const rows = [
    ["نوع مجموعه", organizationTypeLabel[String(record.organizationType ?? "other")] ?? String(record.organizationType ?? "—")],
    ["مالک اولیه", String(record.ownerName ?? record.createdByUserId ?? "—")],
    ["تعداد اعضای فعال", String(record.memberCount ?? 0)],
    ["وضعیت احراز", verificationLabel[String(record.verificationStatus ?? "unverified")] ?? String(record.verificationStatus ?? "—")],
    ["حساب تسویه", payoutLabel[String(record.payoutStatus ?? "unverified")] ?? String(record.payoutStatus ?? "—")],
    ["شبا", String(record.maskedIban ?? "ثبت نشده")],
    ["حوزه فعالیت", String(record.industry ?? "—")],
    ["شهر", String(record.city ?? "—")],
    ["وب‌سایت", String(record.websiteUrl ?? "—")],
  ];
  return (
    <div className="space-y-4">
      <OperationalHero
        title="Organization Workspace"
        description="این صفحه هویت کسب‌وکار را در سطح Workspace نمایش می‌دهد؛ اعضای انسانی همچنان User هستند و نقش «سازنده» جداگانه‌ای وجود ندارد."
        record={record}
        onAction={() => undefined}
        chips={[organizationTypeLabel[String(record.organizationType ?? "other")] ?? record.organizationType, verificationLabel[String(record.verificationStatus ?? "unverified")] ?? record.verificationStatus].filter(Boolean)}
      />
      <MetricStrip items={[["اعضای فعال", record.memberCount ?? 0, "members"], ["احراز", verificationLabel[String(record.verificationStatus ?? "unverified")] ?? "—", "verification"], ["تسویه", payoutLabel[String(record.payoutStatus ?? "unverified")] ?? "—", "payout"], ["وضعیت", mapStatusToFa(getStatus(record)), "status"]]} />
      <Card className="p-4 sm:p-5">
        <p className="text-sm font-black text-slate-950">مشخصات Workspace سازمانی</p>
        <p className="mt-1 text-xs font-bold leading-6 text-slate-500">محصول، نیاز و همراهی متعلق به Workspace هستند؛ کاربران فقط عضو یا مدیر این Workspace محسوب می‌شوند.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map(([label, value]) => <div key={label} className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3"><p className="text-[11px] font-black text-slate-400">{label}</p><p className="mt-1.5 break-words text-sm font-black text-slate-800">{value}</p></div>)}
        </div>
      </Card>
    </div>
  );
}

function GrowthOpsDetail({ slug, record, related, onAction }: Props) {
  const tabs: TabSpec[] = [
    { id: "builder", label: "ساخت و تنظیم", content: <BuilderPreview slug={slug} record={record} /> },
    { id: "schedule", label: "زمان‌بندی", content: <SchedulePreview record={record} /> },
    { id: "report", label: "گزارش اثر", content: <StatsPanel stats={record.stats ?? {}} /> },
    { id: "audit", label: "Audit", content: <EntityMiniList title="Audit/Decision" rows={[...(related.auditLogs ?? []), ...(related.adminDecisions ?? [])]} /> },
  ];
  return (
    <div className="space-y-4">
      <OperationalHero title="رشد و ارتباطات" description="مدیریت ارسال جمعی، سگمنت، بنر، صفحه امروز، تگ‌ها، پروموشن، گزارش اثر و Approval پیام حساس." record={record} onAction={onAction} chips={[record.segment, record.placement, record.channel, record.code].filter(Boolean)} />
      <TwoColumnLayout main={<TabbedPanel tabs={tabs} />} side={<AssistedActionRail title="کنترل رشد" actions={["پیش‌نمایش عمومی", "زمان‌بندی", "ارسال برای Approval", "توقف نمایش", "خروجی گزارش", "Rollback"]} onAction={onAction} />} />
    </div>
  );
}

function GenericOperationalDetail({ slug, record, related, onAction }: Props) {
  const commentScope = commentScopeFor(slug, record);
  const tabs: TabSpec[] = [
    { id: "fields", label: "اطلاعات", content: <KeyValuePanel record={record} /> },
    ...(commentScope ? [{ id: "comments", label: "کامنت‌ها", content: <AdminInlineComments {...commentScope} /> }] : []),
    { id: "related", label: "اتصالات", content: <RelatedGroups related={related} /> },
    { id: "audit", label: "Audit", content: <EntityMiniList title="Audit" rows={related.auditLogs ?? []} /> },
  ];
  return (
    <div className="space-y-4">
      <OperationalHero title="جزئیات عملیاتی" description="نمای عملیاتی برای بررسی اطلاعات، ارتباط‌ها و ثبت تصمیم روی این رکورد." record={record} onAction={onAction} chips={[getStatus(record), getRisk(record)]} />
      <TwoColumnLayout main={<TabbedPanel tabs={tabs} />} side={<AssistedActionRail title="اکشن‌های عمومی" actions={["تأیید", "رد", "درخواست اصلاح", "توقف", "Escalate", "ثبت یادداشت"]} onAction={onAction} />} />
    </div>
  );
}

function OperationalHero({ title, description, record, onAction, chips = [] }: { title: string; description: string; record: AnyRecord; onAction: () => void; chips?: Array<string | number | boolean> }) {
  return (
    <Card className="overflow-hidden">
      <div className="hidden" />
      <div className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Badge tone="violet">{title}</Badge>
              <Badge>{record.id}</Badge>
              <StatusBadge status={getStatus(record)} />
              <RiskBadge risk={getRisk(record)} />
            </div>
            <h2 className="truncate text-2xl font-black text-slate-950">{entityDisplayName(record)}</h2>
            <p className="mt-2 max-w-4xl text-sm font-bold leading-7 text-slate-500">{description}</p>
            <div className="mt-3 flex flex-wrap gap-2">{chips.map((chip) => <Badge key={String(chip)} tone="slate">{String(chip)}</Badge>)}</div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" type="button"><FileText className="h-4 w-4" /> پیش‌نمایش عمومی</Button>
            <Button type="button" onClick={onAction}><ShieldAlert className="h-4 w-4" /> ثبت تصمیم</Button>
          </div>
        </div>
      </div>
    </Card>
  );
}

function MetricStrip({ items }: { items: Array<[string, ReactNode, string]> }) {
  return <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">{items.map(([title, value, description], index) => <MetricCard key={title} title={title} value={value} description={description} tone={index === 0 ? "violet" : index === 1 ? "emerald" : index === 2 ? "amber" : "slate"} />)}</div>;
}

function TwoColumnLayout({ main, side }: { main: ReactNode; side: ReactNode }) {
  return <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_350px]"><div className="min-w-0">{main}</div><aside className="space-y-4">{side}</aside></div>;
}

function TabbedPanel({ tabs }: { tabs: TabSpec[] }) {
  const [active, setActive] = useState(tabs[0]?.id ?? "summary");
  const current = tabs.find((tab) => tab.id === active) ?? tabs[0];
  return (
    <Card className="overflow-hidden">
      <div className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50/80 p-1.5 admin-scrollbar">
        {tabs.map((tab) => (
          <button key={tab.id} onClick={() => setActive(tab.id)} className={cn("inline-flex h-9 shrink-0 items-center gap-2 rounded-lg px-3.5 text-xs font-black transition-colors", active === tab.id ? "bg-white text-violet-700 ring-1 ring-slate-200" : "text-slate-500 hover:bg-white hover:text-slate-800")}>{tab.icon}{tab.label}</button>
        ))}
      </div>
      <div className="p-4">{current?.content}</div>
    </Card>
  );
}


function HydratedDetailData({ detail, related, onAction }: { detail?: AnyRecord; related: Record<string, AnyRecord[]>; onAction: () => void }) {
  if (!detail) {
    return (
      <Card className="border-rose-200 bg-rose-50 p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-base font-black text-rose-900">داده‌های تکمیلی این پرونده هنوز آماده نیست</p>
            <p className="mt-1 text-sm font-bold leading-7 text-rose-700">برای این پرونده هنوز روابط، چک‌لیست، تاریخچه و مدارک تکمیلی آماده نشده‌اند.</p>
          </div>
          <Button variant="danger" onClick={onAction}>ثبت تصمیم با دلیل</Button>
        </div>
      </Card>
    );
  }

  const relationCounts = detail.relationCounts ?? [];
  const checks = detail.checks ?? [];
  const actions = detail.actions ?? [];
  const timeline = detail.timeline ?? [];
  const coreRows = detail.coreRows ?? [];
  const evidence = detail.evidence ?? [];
  const queue = detail.queue ?? [];
  const audit = detail.audit ?? [];
  const sensitive = detail.sensitive ?? {};

  return (
    <Card className="overflow-hidden border-slate-200">
      <div className="border-b border-violet-100 bg-slate-50 p-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div>
            <div className="mb-2 flex flex-wrap gap-2">
              <Badge tone="violet">داده‌های تکمیلی پرونده</Badge>
              <Badge tone={Number(detail.coverageScore) >= 85 ? "emerald" : "amber"}>پوشش داده {detail.coverageScore ?? "—"}٪</Badge>
              <Badge tone="blue">داده‌های مرتبط</Badge>
            </div>
            <h3 className="text-lg font-black text-slate-950">{detail.title ?? "داده عملیاتی پرونده"}</h3>
            <p className="mt-2 max-w-5xl text-sm font-bold leading-7 text-slate-500">{detail.subtitle ?? "اطلاعات این بخش از داده‌های عملیاتی و ارتباطات مرتبط ساخته می‌شود."}</p>
          </div>
          <Button type="button" onClick={onAction}><ShieldAlert className="h-4 w-4" /> ثبت تصمیم برای این پرونده</Button>
        </div>
      </div>

      <div className="grid gap-4 p-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
          <div className="grid gap-3 lg:grid-cols-2">
            <Card className="p-4 shadow-none">
              <SectionTitle title="فیلدهای اصلی رکورد" description="فیلدهای اصلی همین رکورد در سیستم." />
              <div className="grid gap-2 sm:grid-cols-2">
                {coreRows.map((row: AnyRecord) => (
                  <div key={`${row.label}-${row.value}`} className="rounded-2xl border border-slate-100 bg-slate-50 p-3">
                    <p className="text-[11px] font-black text-slate-400">{row.label}</p>
                    <p className="mt-1 break-words text-sm font-black text-slate-800">{row.value}</p>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-4 shadow-none">
              <SectionTitle title="ارتباط‌های این پرونده" description="تعداد رکوردهای مرتبط با این پرونده." />
              <div className="grid gap-2 sm:grid-cols-2">
                {relationCounts.length ? relationCounts.slice(0, 12).map((item: AnyRecord) => (
                  <div key={item.key} className="flex items-center justify-between rounded-2xl bg-white p-3 ring-1 ring-slate-100">
                    <span className="truncate text-xs font-black text-slate-600">{relationFa(item.key)}</span>
                    <Badge tone={item.count ? "violet" : "slate"}>{item.count}</Badge>
                  </div>
                )) : <EmptyState title="رابطه‌ای پیدا نشد" description="برای این رکورد باید seed data یا mapping رابطه‌ها کامل‌تر شود." />}
              </div>
            </Card>
          </div>

          <Card className="p-4 shadow-none">
            <SectionTitle title="چک‌لیست کنترل" description="شرط‌هایی که پیش از تصمیم باید بررسی شوند." />
            <div className="grid gap-3 lg:grid-cols-2">
              {checks.map((check: AnyRecord) => (
                <div key={check.label} className={cn("rounded-2xl border p-4", check.passed ? "border-emerald-100 bg-emerald-50" : "border-amber-200 bg-amber-50")}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className={cn("text-sm font-black", check.passed ? "text-emerald-900" : "text-amber-900")}>{check.label}</p>
                      <p className="mt-1 text-xs font-bold leading-6 text-slate-600">{check.effect}</p>
                    </div>
                    <Badge tone={check.passed ? "emerald" : "amber"}>{check.passed ? "Pass" : "Needs Action"}</Badge>
                  </div>
                  <p className="mt-2 text-[11px] font-black text-slate-400">مالک رسیدگی: {check.owner}</p>
                </div>
              ))}
            </div>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <MiniOperationalTable title="Timeline عملیاتی" rows={timeline} columns={["type", "title", "meta", "at"]} />
            <MiniOperationalTable title="Audit / Decisions" rows={[...audit, ...(detail.decisions ?? [])]} columns={["id", "actionType", "decisionType", "reason", "createdAt"]} />
          </div>
        </div>

        <aside className="space-y-4">
          <Card className="p-4 shadow-none">
            <SectionTitle title="عملیات مجاز" description="هر عملیات با دلیل، مستندات لازم و ثبت Audit اجرا می‌شود." />
            <div className="space-y-2">
              {actions.map((action: AnyRecord) => (
                <button key={action.title} onClick={onAction} className="flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-3 text-right transition hover:border-violet-200 hover:bg-violet-50">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-black text-slate-800">{action.title}</span>
                    <span className="mt-1 block truncate text-[11px] font-bold text-slate-400">{action.permissionHint}</span>
                  </span>
                  <Badge tone={action.sensitive ? "amber" : "emerald"}>{action.sensitive ? "حساس" : "عادی"}</Badge>
                </button>
              ))}
            </div>
          </Card>

          <Card className="p-4 shadow-none">
            <SectionTitle title="Evidence / Queue / Sensitive" description="داده‌هایی که تصمیم ادمین را قابل اثبات می‌کنند." />
            <div className="space-y-3">
              <InfoLine label="Evidence" value={`${evidence.length} مدرک`} tone={evidence.length ? "emerald" : "amber"} />
              <InfoLine label="Queue" value={`${queue.length} آیتم صف`} tone={queue.length ? "violet" : "slate"} />
              <InfoLine label="Masked" value={(sensitive.masked ?? []).length ? (sensitive.masked ?? []).join("، ") : "داده حساس مستقیم ندارد"} tone={sensitive.revealRequiresReason ? "amber" : "slate"} />
              <InfoLine label="Reveal" value={sensitive.revealRequiresReason ? "نیازمند دلیل و SensitiveViewLog" : "بدون الزام ویژه"} tone={sensitive.revealRequiresReason ? "rose" : "emerald"} />
            </div>
          </Card>

          <Card className="p-4 shadow-none">
            <SectionTitle title="Raw related groups" description="برای تست سریع اینکه API واقعاً داده می‌دهد." />
            <div className="max-h-72 space-y-2 overflow-auto admin-scrollbar">
              {Object.entries(related).filter(([key]) => !key.startsWith("__")).map(([key, rows]) => (
                <div key={key} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
                  <span className="text-xs font-black text-slate-500">{relationFa(key)}</span>
                  <span className="text-xs font-black text-slate-900">{Array.isArray(rows) ? rows.length : 0}</span>
                </div>
              ))}
            </div>
          </Card>
        </aside>
      </div>
    </Card>
  );
}

function MiniOperationalTable({ title, rows, columns }: { title: string; rows: AnyRecord[]; columns: string[] }) {
  return (
    <Card className="overflow-hidden shadow-none">
      <div className="border-b border-slate-100 p-4"><SectionTitle title={title} description={`${rows.length} رکورد مرتبط`} /></div>
      {rows.length ? (
        <div className="overflow-x-auto admin-scrollbar">
          <table className="min-w-full text-right text-xs">
            <thead className="bg-slate-50 text-slate-400">
              <tr>{columns.map((col) => <th key={col} className="px-3 py-2 font-black">{relationFa(col)}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.slice(0, 8).map((row, index) => (
                <tr key={String(row.id ?? row.title ?? index)}>
                  {columns.map((col) => <td key={col} className="max-w-[220px] truncate px-3 py-2 font-bold text-slate-600">{String(row[col] ?? "—")}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <EmptyState title="داده‌ای ثبت نشده" description="این بخش برای این رکورد هنوز seed ندارد." />}
    </Card>
  );
}

function InfoLine({ label, value, tone = "slate" }: { label: string; value: ReactNode; tone?: "slate" | "violet" | "emerald" | "amber" | "rose" | "blue" }) {
  return <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3"><div className="flex items-center justify-between gap-2"><span className="text-xs font-black text-slate-400">{label}</span><Badge tone={tone}>{tone}</Badge></div><p className="mt-2 break-words text-sm font-black text-slate-800">{value}</p></div>;
}

function relationFa(key: string) {
  const dict: Record<string, string> = {
    users: "کاربران",
    creators: "پروفایل‌های قدیمی",
    products: "محصولات",
    productVersions: "نسخه‌ها",
    productEditRequests: "درخواست ویرایش",
    mediaAssets: "رسانه‌ها",
    needs: "نیازها",
    ideas: "ایده‌ها",
    campaigns: "کمپین‌ها",
    campaignRewards: "پاداش‌ها",
    campaignMilestones: "Milestoneها",
    supporters: "همراهان",
    payments: "پرداخت‌ها",
    manualPayments: "پرداخت دستی",
    refunds: "Refundها",
    settlements: "تسویه‌ها",
    tickets: "تیکت‌ها",
    complaints: "شکایت‌ها",
    comments: "کامنت‌ها",
    commentReports: "گزارش کامنت",
    signals: "سیگنال‌ها",
    messageThreads: "پیام‌ها",
    communicationCampaigns: "ارسال جمعی",
    evidenceVault: "Evidence",
    riskFlags: "Risk Flags",
    reviewQueues: "صف کاری",
    adminDecisions: "تصمیم‌ها",
    auditLogs: "Audit",
    approvals: "تأیید دوم",
    ledgerEntries: "Ledger",
    reconciliationCases: "مغایرت",
    entityConnections: "اتصال‌ها",
    todayItems: "صفحه امروز",
    id: "شناسه",
    type: "نوع",
    title: "عنوان",
    meta: "جزئیات",
    at: "زمان",
    actionType: "اکشن",
    decisionType: "تصمیم",
    reason: "دلیل",
    createdAt: "زمان ثبت",
  };
  return dict[key] ?? key;
}

function ProductSummary({ record, media, comments, complaints, signals, onAction }: { record: AnyRecord; media: AnyRecord[]; comments: AnyRecord[]; complaints: AnyRecord[]; signals: AnyRecord[]; onAction: () => void }) {
  return (
    <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
      <Card className="p-4 shadow-none">
        <SectionTitle title="نمای عملیاتی محصول" description="اطلاعاتی که ادمین قبل از تصمیم باید هم‌زمان ببیند." />
        <KeyValuePanel record={{ title: record.title, creatorId: record.creatorId, category: record.category, paymentMode: record.paymentMode, externalContactType: record.externalContactType, warningEnabled: record.warningEnabled, availabilityStatus: record.availabilityStatus, priceType: record.priceType, priceMin: record.priceMin, priceMax: record.priceMax }} />
      </Card>
      <Card className="p-4 shadow-none">
        <SectionTitle title="هشدارهای کنترل محصول" description="ریسک‌های عمومی، رسانه‌ای و پرداخت خارج از رواج." />
        <Checklist rows={[
          ["حداقل یک رسانه برای انتشار", media.length > 0],
          ["تصویر شاخص رد نشده", !media.some((m) => ["rejected", "hidden"].includes(String(m.reviewStatus)))],
          ["روش خرید شفاف", Boolean(record.paymentMode)],
          ["هشدار پرداخت خارج رواج", record.paymentMode !== "outside_ravaj" || record.warningEnabled],
          ["کامنت بحرانی باز ندارد", !comments.some((c) => getRisk(c) === "critical")],
          ["گزارش تخلف باز کم است", complaints.length < 2],
        ]} />
        <Button className="mt-4 w-full" onClick={onAction}>تصمیم روی محصول</Button>
      </Card>
      <StatsPanel stats={record.stats ?? {}} className="lg:col-span-2" />
      <EntityMiniList title="سیگنال‌های متصل" rows={signals} empty="سیگنال متصل مستقیم ثبت نشده است." />
    </div>
  );
}

function ProductContent({ record }: { record: AnyRecord }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <InfoBox title="توضیح کوتاه" text={record.shortDescription ?? record.summary ?? "—"} />
      <InfoBox title="قیمت و خرید" text={`نوع قیمت: ${record.priceType ?? "—"} · ${formatMoney(record.priceMin)} تا ${formatMoney(record.priceMax)} · روش خرید: ${record.paymentMode ?? "—"}`} />
      <InfoBox title="External Payment Risk" text={record.paymentMode === "outside_ravaj" ? "این محصول مسیر خرید/ارتباط خارج از رواج دارد؛ هشدار عمومی، گزارش کاربران و Trust & Safety باید کنترل شوند." : "پرداخت یا اعتبارسنجی محصول در وضعیت کم‌ریسک‌تر است."} tone={record.paymentMode === "outside_ravaj" ? "amber" : "slate"} />
      <InfoBox title="پیش‌نمایش عمومی Impact" text="هر تغییر عنوان، قیمت، رسانه، روش خرید یا وضعیت انتشار باید با Diff، Audit و در موارد حساس Approval ثبت شود." />
    </div>
  );
}

function ProductChecklist({ record }: { record: AnyRecord }) {
  const checklist = record.checklist ?? {};
  const rows = [
    ["نام محصول واضح است", checklist.clearTitle ?? true],
    ["توضیح کامل و غیرگمراه‌کننده", checklist.description ?? false],
    ["دسته‌بندی درست", checklist.category ?? true],
    ["قیمت/بازه قیمت مشخص", checklist.price ?? false],
    ["عکس واقعی یا مجاز", checklist.mediaOwnership ?? false],
    ["ادعای ممنوع ندارد", checklist.noSensitiveClaims ?? true],
    ["روش خرید/ارتباط مشخص", Boolean(record.paymentMode)],
  ] as Array<[string, boolean]>;
  return <Checklist rows={rows} />;
}

function ProductRightRail({ record, media, complaints, onAction }: { record: AnyRecord; media: AnyRecord[]; complaints: AnyRecord[]; onAction: () => void }) {
  return (
    <>
      <ActionChecklist title="Decision Panel محصول" rows={[
        ["Approve / Reject / Request Edit", true],
        ["Media Review جداگانه", media.length > 0],
        ["External Payment Warning", record.paymentMode !== "outside_ravaj" || record.warningEnabled],
        ["Public Impact Check", true],
        ["Rollback / Version History", true],
      ]} onAction={onAction} />
      <RiskBox title="ریسک‌های باز" rows={complaints.length ? complaints.map((c) => `${entityDisplayName(c)} · ${mapStatusToFa(getRisk(c))}`) : ["گزارش بحرانی مستقیم ثبت نشده"]} />
    </>
  );
}

function CampaignSummary({ record, payments, refunds, settlements, onAction }: { record: AnyRecord; payments: AnyRecord[]; refunds: AnyRecord[]; settlements: AnyRecord[]; onAction: () => void }) {
  const progress = record.targetAmount ? Math.min(100, Math.round(((record.currentAmount ?? 0) / record.targetAmount) * 100)) : 0;
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
        <div className="flex items-center justify-between gap-3"><span className="text-sm font-black text-slate-700">پیشرفت جذب</span><Badge tone="violet">{progress}%</Badge></div>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-white ring-1 ring-slate-100"><div className="h-full rounded-full bg-violet-700" style={{ width: `${progress}%` }} /></div>
        <div className="mt-3 grid gap-2 text-xs font-bold text-slate-500 md:grid-cols-3"><span>هدف: {formatMoney(record.targetAmount)}</span><span>جذب: {formatMoney(record.currentAmount)}</span><span>ظرفیت: {record.capacity}</span></div>
      </div>
      <Checklist rows={[
        ["سازنده احراز و قرارداد فعال دارد", Boolean(record.legalChecklist?.contractActive)],
        ["شبای سازنده تأیید شده", Boolean(record.legalChecklist?.shabaVerified)],
        ["پاداش شفاف و مصرفی است", Boolean(record.legalChecklist?.rewardClear)],
        ["Refund Policy قابل نمایش است", Boolean(record.legalChecklist?.refundVisible)],
        ["ادبیات سرمایه‌گذاری ندارد", Boolean(record.legalChecklist?.noInvestmentWords)],
        ["تسویه و Refund باز کنترل شده", settlements.every((s) => getStatus(s) !== "paid") || refunds.length === 0],
      ]} />
      <FinanceRelated payments={payments} refunds={refunds} settlements={settlements} />
      <Button onClick={onAction}>ثبت تصمیم کمپین</Button>
    </div>
  );
}

function RewardGrid({ rewards }: { rewards: AnyRecord[] }) {
  if (!rewards.length) return <EmptyState title="پاداشی ثبت نشده" description="کمپین برای فعال‌سازی پرداخت باید پاداش مصرفی، ظرفیت و شرایط تحویل داشته باشد." />;
  return <div className="grid gap-3 lg:grid-cols-2">{rewards.map((r) => <Card key={r.id} className="p-4 shadow-none"><div className="flex items-start justify-between gap-3"><div><p className="text-sm font-black text-slate-900">{r.title}</p><p className="mt-1 text-xs font-bold text-slate-500">{formatMoney(r.amount)} · ظرفیت {r.capacity} · دریافت‌شده {r.claimed}</p></div><StatusBadge status={r.deliveryStatus} /></div></Card>)}</div>;
}

function MilestoneGrid({ milestones, settlements }: { milestones: AnyRecord[]; settlements: AnyRecord[] }) {
  if (!milestones.length) return <EmptyState title="Milestone ندارد" description="برای تسویه مرحله‌ای، حداقل یک Milestone و مدرک پیشرفت لازم است." />;
  return <div className="space-y-3">{milestones.map((m) => <div key={m.id} className="rounded-2xl border border-slate-100 bg-white p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-black text-slate-900">{m.title}</p><p className="mt-1 text-xs font-bold text-slate-500">درصد تسویه: {m.percent}% · Evidence: {(m.evidenceIds ?? []).join(", ") || "ندارد"}</p></div><StatusBadge status={m.status} /></div><div className="mt-3">{settlements.filter((s) => s.milestoneId === m.id).map((s) => <Badge key={s.id} tone="amber">تسویه: {s.id} · {mapStatusToFa(getStatus(s))}</Badge>)}</div></div>)}</div>;
}

function SupporterTable({ supporters }: { supporters: AnyRecord[] }) {
  const [rows, setRows] = useState<AnyRecord[]>(supporters);
  const [savingId, setSavingId] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => scheduleEffectTask(() => setRows(supporters)), [supporters]);

  const fulfillmentOptions = [
    ["pending_preparation", "در انتظار آماده‌سازی"],
    ["ready_to_ship", "آماده ارسال"],
    ["shipped", "ارسال‌شده"],
    ["delivered", "تحویل‌شده"],
    ["returned", "برگشتی"],
    ["canceled", "لغوشده"],
    ["digital_ready", "فایل آماده است"],
    ["digital_delivered", "فایل تحویل شد"],
    ["service_scheduled", "خدمت زمان‌بندی شد"],
    ["service_completed", "خدمت انجام شد"],
    ["ready_for_pickup", "آماده دریافت حضوری"],
    ["picked_up", "تحویل حضوری انجام شد"],
    ["no_fulfillment_required", "بدون نیاز به تحویل"],
  ] as const;

  const updateLocal = (id: string, patch: AnyRecord) => {
    setRows((current) => current.map((row) => String(row.id) === id ? { ...row, ...patch } : row));
  };

  const save = async (row: AnyRecord) => {
    const id = String(row.id ?? "");
    const campaignId = String(row.campaignId ?? "");
    if (!id || !campaignId) return;
    setSavingId(id);
    setMessage("");
    try {
      const response = await fetch(`/api/admin/campaigns/${encodeURIComponent(campaignId)}/orders/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fulfillmentStatus: row.deliveryStatus,
          trackingCode: row.trackingCode,
          carrier: row.carrier,
          fulfillmentNote: row.fulfillmentNote,
          reason: "مدیریت سفارش از پنل ادمین",
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "ذخیره وضعیت سفارش انجام نشد.");
      if (payload.data) updateLocal(id, payload.data);
      setMessage(payload.message || "وضعیت سفارش ذخیره شد.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "ذخیره وضعیت سفارش انجام نشد.");
    } finally {
      setSavingId("");
    }
  };

  if (!rows.length) return <EmptyState title="همراهی ثبت نشده" description="هنوز پرداخت‌کننده یا سفارش هدیه‌ای برای این همراهی ثبت نشده است." />;

  return (
    <div className="space-y-3">
      {message ? <div className="rounded-2xl border border-violet-100 bg-violet-50 px-4 py-3 text-xs font-black text-violet-700">{message}</div> : null}
      <div className="space-y-3">
        {rows.map((row) => {
          const id = String(row.id ?? "");
          return (
            <div key={id} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-black text-slate-900">{row.userName || row.userId || "همراه ناشناس"}</p>
                  <p className="mt-1 text-xs font-bold text-slate-500">{row.rewardTitle || "بدون هدیه"} · سفارش {row.orderCode || "—"} · {formatMoney(row.amount)}</p>
                </div>
                <StatusBadge status={String(row.deliveryStatus ?? "pending_preparation")} />
              </div>

              <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <label className="space-y-1.5">
                  <span className="text-[11px] font-black text-slate-500">وضعیت تحویل</span>
                  <select
                    value={String(row.deliveryStatus ?? "pending_preparation")}
                    onChange={(event) => updateLocal(id, { deliveryStatus: event.target.value })}
                    className="h-11 w-full rounded-2xl border border-slate-200 bg-white px-3 text-xs font-black text-slate-700 outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
                  >
                    {fulfillmentOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
                <label className="space-y-1.5">
                  <span className="text-[11px] font-black text-slate-500">شرکت ارسال</span>
                  <input value={String(row.carrier ?? "")} onChange={(event) => updateLocal(id, { carrier: event.target.value })} className="h-11 w-full rounded-2xl border border-slate-200 px-3 text-xs font-bold outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100" placeholder="پست، تیپاکس یا ..." />
                </label>
                <label className="space-y-1.5">
                  <span className="text-[11px] font-black text-slate-500">کد رهگیری</span>
                  <input value={String(row.trackingCode ?? "")} onChange={(event) => updateLocal(id, { trackingCode: event.target.value })} className="h-11 w-full rounded-2xl border border-slate-200 px-3 text-xs font-bold outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100" placeholder="کد رهگیری سفارش" />
                </label>
                <div className="flex items-end">
                  <button type="button" disabled={savingId === id} onClick={() => save(row)} className="h-11 w-full rounded-2xl bg-violet-700 px-4 text-xs font-black text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60">
                    {savingId === id ? "در حال ذخیره..." : "ذخیره وضعیت"}
                  </button>
                </div>
              </div>

              <label className="mt-3 block space-y-1.5">
                <span className="text-[11px] font-black text-slate-500">یادداشت تحویل</span>
                <textarea value={String(row.fulfillmentNote ?? "")} onChange={(event) => updateLocal(id, { fulfillmentNote: event.target.value })} className="min-h-20 w-full resize-y rounded-2xl border border-slate-200 p-3 text-xs font-bold outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100" placeholder="یادداشت داخلی درباره آماده‌سازی یا تحویل" />
              </label>

              {(row.recipientName || row.recipientPhone || row.shippingAddress) ? (
                <div className="mt-3 rounded-2xl bg-slate-50 p-3 text-xs font-bold leading-6 text-slate-600">
                  <span className="font-black text-slate-800">گیرنده:</span> {row.recipientName || "—"} · {row.recipientPhone || "—"}
                  {row.shippingAddress ? <p className="mt-1"><span className="font-black text-slate-800">نشانی:</span> {[row.shippingProvince, row.shippingCity, row.shippingAddress].filter(Boolean).join("، ")}</p> : null}{row.postalCode ? <p className="mt-1" dir="ltr"><span className="font-black text-slate-800">کد پستی:</span> {row.postalCode}</p> : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CampaignRightRail({ record, milestones, refunds, settlements, onAction }: { record: AnyRecord; milestones: AnyRecord[]; refunds: AnyRecord[]; settlements: AnyRecord[]; onAction: () => void }) {
  return (
    <>
      <ActionChecklist title="گارد فعال‌سازی پرداخت" rows={[
        ["احراز/قرارداد فعال", Boolean(record.legalChecklist?.contractActive)],
        ["شبا verified", Boolean(record.legalChecklist?.shabaVerified)],
        ["Refund Policy کامل", Boolean(record.legalChecklist?.refundVisible)],
        ["Milestone تعریف شده", milestones.length > 0],
        ["Refund باز بحرانی ندارد", refunds.every((r) => getRisk(r) !== "critical")],
        ["تسویه متوقف بررسی شده", settlements.every((s) => getStatus(s) !== "blocked")],
      ]} onAction={onAction} />
      <RiskBox title="اعلان عمومی پیشنهادی" rows={["در صورت تأخیر، پیام به همه همراهان ساخته شود.", "در صورت شروع Refund جمعی، تسویه سازنده متوقف بماند.", "تغییر پاداش بعد از پرداخت باید Public Notice داشته باشد."]} />
    </>
  );
}

function FinancialSummary({ slug, record, ledger, evidence, onAction }: { slug: string; record: AnyRecord; ledger: AnyRecord[]; evidence: AnyRecord[]; onAction: () => void }) {
  const guards = [
    ["مبلغ مثبت و معتبر", !record.amount || record.amount > 0],
    ["رسید/Evidence موجود", slug !== "manual-payments" || evidence.length > 0 || Boolean(record.receiptEvidenceId)],
    ["Ledger/Document trace", ledger.length > 0 || Boolean(record.financialDocumentNumber)],
    ["Reconciliation مشخص", Boolean(record.reconciliationStatus) || !["payments", "manual-payments"].includes(slug)],
    ["تأیید دوم برای حساسیت", getRisk(record) !== "critical" ? true : false],
  ] as Array<[string, boolean]>;
  return <div className="space-y-4"><KeyValuePanel record={record} /><Checklist rows={guards} /><Button onClick={onAction}>ثبت تصمیم مالی</Button></div>;
}

function ReconciliationPanel({ record, related }: { record: AnyRecord; related: Record<string, AnyRecord[]> }) {
  const cases = related.reconciliationCases ?? [];
  return <div className="space-y-3"><InfoBox title="وضعیت تطبیق" text={`وضعیت داخلی: ${record.reconciliationStatus ?? "—"} · سند مالی: ${record.financialDocumentNumber ?? "—"}`} tone={String(record.reconciliationStatus).includes("mismatch") ? "amber" : "slate"} /><EntityMiniList title="پرونده‌های مغایرت" rows={cases} empty="مغایرت مستقیمی برای این رکورد پیدا نشد." /></div>;
}

function LedgerTable({ rows }: { rows: AnyRecord[] }) {
  if (!rows.length) return <EmptyState title="Ledger مستقیم ندارد" description="در Production واقعی هیچ اصلاح مالی بدون Ledger/Adjustment انجام نمی‌شود." />;
  return <div className="space-y-2">{rows.map((row) => <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-3"><div><p className="text-sm font-black text-slate-800">{row.entryType}</p><p className="text-xs font-bold text-slate-500">{row.referenceCode} · {row.createdAt}</p></div><Badge tone="emerald">{formatMoney(row.amount)}</Badge></div>)}</div>;
}

function FinancialRightRail({ record, evidence, ledger, onAction }: { record: AnyRecord; evidence: AnyRecord[]; ledger: AnyRecord[]; onAction: () => void }) {
  return (
    <>
      <ActionChecklist title="Financial Guard" rows={[
        ["Reason Required", true],
        ["Evidence Required", evidence.length > 0 || !["pending_finance_review", "suspicious"].includes(getStatus(record))],
        ["Ledger/Adjustment", ledger.length > 0 || getStatus(record) !== "paid"],
        ["Second Approval", getRisk(record) !== "critical"],
        ["Audit write شرط اجرا", true],
      ]} onAction={onAction} />
      <RiskBox title="سناریوهای مالی" rows={["پرداخت موفق ولی callback نیامده", "پرداخت دستی با رسید تکراری", "Refund بعد از تسویه", "تسویه با شکایت باز", "Reverse فقط با Super Admin"]} />
    </>
  );
}

function CaseSummary({ slug, record, evidence, tickets, onAction }: { slug: string; record: AnyRecord; evidence: AnyRecord[]; tickets: AnyRecord[]; onAction: () => void }) {
  return <div className="space-y-4"><KeyValuePanel record={record} /><Checklist rows={[["پرونده مدرک دارد", evidence.length > 0], ["SLA/اولویت مشخص", Boolean(record.priority || record.dueAt)], ["موجودیت مرتبط مشخص", Boolean(record.entityId || record.againstId || record.relatedEntityId)], ["قابل تبدیل به تیکت/داوری", true], ["ویرایش امن یا قفل برای پیام حساس", slug !== "messages" || Boolean(record.redactedAt || record.lockedAt || record.redactionApplied || record.isLocked)]]} /><SupportHistory tickets={tickets} /><Button onClick={onAction}>ثبت تصمیم پشتیبانی/اعتماد</Button></div>;
}

function EnforcementPanel({ record, decisions }: { record: AnyRecord; decisions: AnyRecord[] }) {
  const rows = ["درخواست مدرک از طرفین", "توقف محصول/کمپین", "توقف تسویه", "اخطار کاربر/سازنده", "Redact/Hide محتوا", "تصمیم نهایی و اطلاع‌رسانی"];
  return <div className="space-y-4"><RiskBox title="اکشن‌های Enforcement" rows={rows} /><EntityMiniList title="تصمیم‌های قبلی" rows={decisions} empty="هنوز تصمیم مستقیمی ثبت نشده است." /><InfoBox title="وضعیت پرونده" text={`status=${getStatus(record)} · risk=${getRisk(record)} · priority=${record.priority ?? "—"}`} /></div>;
}

function TrustRightRail({ record, evidence, tickets, onAction }: { record: AnyRecord; evidence: AnyRecord[]; tickets: AnyRecord[]; onAction: () => void }) {
  return (
    <>
      <ActionChecklist title="Trust Case Guard" rows={[["Evidence بررسی شده", evidence.length > 0], ["تیکت/پیام طرفین", tickets.length > 0 || Boolean(record.authorUserId)], ["Public Notice در صورت نیاز", true], ["Sensitive View Log", true], ["Escalation برای ریسک بحرانی", getRisk(record) !== "critical"]]} onAction={onAction} />
      <RiskBox title="خط قرمزها" rows={["پرداخت خارج از رواج", "اطلاعات شخصی در کامنت/پیام", "نقض مالکیت فکری", "عدم تحویل کمپین", "Refund بالا یا تکراری"]} />
    </>
  );
}

function ProfileSummary({ record, sensitiveFields }: { record: AnyRecord; sensitiveFields: string[] }) {
  const masked = Object.fromEntries(Object.entries(record).filter(([key]) => sensitiveFields.includes(key)).map(([key, value]) => [key, String(value ?? "—").replace(/[0-9A-Za-zآ-ی]{3,}/g, "***")])) as AnyRecord;
  return <div className="space-y-4"><KeyValuePanel record={record} /><InfoBox title="نمایش داده حساس" text={`در حالت عادی مقدارهای حساس ماسک می‌شوند: ${Object.entries(masked).map(([k, v]) => `${k}=${v}`).join(" · ") || "—"}. Reveal کامل باید reason و SensitiveViewLog داشته باشد.`} tone="amber" /></div>;
}

function UserActivity({ record, comments, signals }: { record: AnyRecord; comments: AnyRecord[]; signals: AnyRecord[] }) {
  return <div className="space-y-4"><StatsPanel stats={record.stats ?? {}} /><SignalsAndComments comments={comments} signals={signals} commentScope={commentScopeFor("users", record) ?? undefined} /></div>;
}

function RestrictionPanel({ record, onAction }: { record: AnyRecord; onAction: () => void }) {
  const restrictions = record.restrictions ?? [];
  return <div className="space-y-3"><RiskBox title="محدودیت‌های فعلی" rows={restrictions.length ? restrictions : ["محدودیت فعالی ثبت نشده"]} /><Button onClick={onAction}>محدودسازی / رفع محدودیت</Button></div>;
}

function BuilderPreview({ slug, record }: { slug: string; record: AnyRecord }) {
  if (slug === "communications") return <CommunicationBuilder record={record} />;
  if (slug === "reports") return <ReportBuilder record={record} />;
  return <KeyValuePanel record={record} />;
}

function CommunicationBuilder({ record }: { record: AnyRecord }) {
  return <div className="grid gap-4 lg:grid-cols-3"><InfoBox title="۱. سگمنت" text={record.segment ?? "همه کاربران / saved view"} /><InfoBox title="۲. کانال‌ها" text={(record.channelSet ?? []).join("، ") || "ایمیل/پیامک/اعلان"} /><InfoBox title="۳. Approval" text={record.approvalRequired ? "نیازمند تأیید قبل از ارسال" : "آماده زمان‌بندی"} tone={record.approvalRequired ? "amber" : "slate"} /><StatsPanel stats={record.stats ?? {}} className="lg:col-span-3" /></div>;
}

function ReportBuilder({ record }: { record: AnyRecord }) {
  return <div className="space-y-4"><InfoBox title="ساخت گزارش" text="انتخاب موجودیت، ستون‌ها، فیلترها، گروه‌بندی، خروجی CSV/Excel/PDF و زمان‌بندی ارسال مدیران در پنل ادمین نمایش داده می‌شود." /><KeyValuePanel record={record} /></div>;
}

function SchedulePreview({ record }: { record: AnyRecord }) {
  return <div className="grid gap-3 md:grid-cols-2"><InfoBox title="شروع" text={record.startsAt ?? record.scheduledAt ?? "فوری"} /><InfoBox title="پایان" text={record.endsAt ?? "تا زمان توقف دستی"} /><InfoBox title="وضعیت" text={mapStatusToFa(getStatus(record))} /><InfoBox title="نیاز به تأیید" text={record.requiresSecondApproval || record.approvalRequired ? "بله" : "خیر"} /></div>;
}

function MediaGrid({ rows }: { rows: AnyRecord[] }) {
  if (!rows.length) return <EmptyState title="رسانه‌ای متصل نیست" description="محصول برای انتشار عمومی حداقل به یک رسانه قابل بررسی نیاز دارد." />;
  return <div className="grid gap-3 lg:grid-cols-2">{rows.map((m) => <Card key={m.id} className="overflow-hidden shadow-none"><div className="h-28 bg-slate-100" /><div className="p-4"><div className="flex items-center justify-between gap-3"><p className="text-sm font-black text-slate-900">{entityDisplayName(m)}</p><StatusBadge status={m.reviewStatus} /></div><p className="mt-2 text-xs font-bold leading-6 text-slate-500">{m.assetType} · {m.usageContext} · ownership={m.ownershipStatus}</p><div className="mt-3 flex flex-wrap gap-2"><Badge tone="blue">{m.publicVisibility}</Badge>{m.rejectionReason ? <Badge tone="rose">{m.rejectionReason}</Badge> : null}</div></div></Card>)}</div>;
}

function SignalsAndComments({ comments, signals, reports = [], commentScope }: { comments: AnyRecord[]; signals: AnyRecord[]; reports?: AnyRecord[]; commentScope?: CommentScope }) {
  return (
    <div className="space-y-4">
      {commentScope ? <AdminInlineComments {...commentScope} /> : null}
      <div className="grid gap-4 lg:grid-cols-2">
        <EntityMiniList title="کامنت‌ها / پیام‌ها" rows={comments} empty="کامنت یا پیام مرتبط ثبت نشده است." />
        <EntityMiniList title="سیگنال‌ها / گزارش‌ها" rows={[...signals, ...reports]} empty="سیگنال یا گزارش مستقیم ثبت نشده است." />
      </div>
    </div>
  );
}

function VersionAndDiff({ versions, edits }: { versions: AnyRecord[]; edits: AnyRecord[] }) {
  return <div className="space-y-4"><EntityMiniList title="Version History" rows={versions} empty="نسخه‌ای ثبت نشده است." />{edits.length ? edits.map((edit) => <Card key={edit.id} className="p-4 shadow-none"><SectionTitle title={entityDisplayName(edit)} description={`Public impact: ${edit.publicImpact ?? "—"}`} /><DiffTable rows={edit.diff ?? []} /></Card>) : <EmptyState title="درخواست ویرایش فعالی وجود ندارد" description="تغییر حساس محصول بعد از انتشار باید به ProductEditRequest تبدیل شود." />}</div>;
}

function DiffTable({ rows }: { rows: AnyRecord[] }) {
  if (!rows.length) return <EmptyState title="Diff ندارد" />;
  return <div className="overflow-x-auto admin-scrollbar"><table className="w-full min-w-[620px] text-right text-sm"><thead><tr className="border-b text-xs font-black text-slate-500"><th className="p-3">فیلد</th><th className="p-3">قبل</th><th className="p-3">بعد</th><th className="p-3">ریسک</th></tr></thead><tbody>{rows.map((r, i) => <tr key={`${r.field}-${i}`} className="border-b border-slate-100"><td className="p-3 font-black">{r.field}</td><td className="p-3 text-slate-500">{r.before}</td><td className="p-3 text-slate-800">{r.after}</td><td className="p-3"><RiskBadge risk={r.risk} /></td></tr>)}</tbody></table></div>;
}

function FinanceRelated({ payments, refunds, settlements }: { payments: AnyRecord[]; refunds: AnyRecord[]; settlements: AnyRecord[] }) {
  return <div className="grid gap-4 lg:grid-cols-3"><EntityMiniList title="پرداخت‌ها" rows={payments} empty="پرداخت مرتبط ندارد." /><EntityMiniList title="Refund" rows={refunds} empty="Refund مرتبط ندارد." /><EntityMiniList title="تسویه" rows={settlements} empty="تسویه مرتبط ندارد." /></div>;
}

function RiskAndLegal({ record, complaints }: { record: AnyRecord; complaints: AnyRecord[] }) {
  return <div className="space-y-4"><Checklist rows={[["ریسک مستند شده", Boolean(record.riskLevel)], ["شکایت بحرانی باز ندارد", !complaints.some((c) => getRisk(c) === "critical")], ["قابل ارجاع است", true], ["اطلاع‌رسانی در صورت اثر عمومی", true]]} /><EntityMiniList title="شکایت‌ها" rows={complaints} empty="شکایت مستقیمی ثبت نشده است." /></div>;
}

function SupportHistory({ tickets }: { tickets: AnyRecord[] }) {
  return <EntityMiniList title="تیکت و ارتباطات" rows={tickets} empty="تیکت مستقیمی پیدا نشد." />;
}

function EntityMiniList({ title, rows, empty, secondaryRows, secondaryTitle }: { title: string; rows: AnyRecord[]; empty?: string; secondaryRows?: AnyRecord[]; secondaryTitle?: string }) {
  const blocks = [{ title, rows, empty }, secondaryRows ? { title: secondaryTitle ?? "بخش دوم", rows: secondaryRows, empty: "آیتمی ندارد." } : null].filter(Boolean) as Array<{ title: string; rows: AnyRecord[]; empty?: string }>;
  return <div className="grid gap-3">{blocks.map((block) => <Card key={block.title} className="p-4 shadow-none"><SectionTitle title={block.title} description={`${block.rows.length} آیتم`} />{block.rows.length ? <div className="mt-3 space-y-2">{block.rows.slice(0, 8).map((row) => <div key={row.id ?? entityDisplayName(row)} className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 p-3"><div className="min-w-0"><p className="truncate text-sm font-black text-slate-800">{entityDisplayName(row)}</p><p className="text-xs font-bold text-slate-400">{row.id ?? row.key ?? "—"}</p></div><div className="flex shrink-0 gap-1"><StatusBadge status={getStatus(row)} />{getRisk(row) !== "low" ? <RiskBadge risk={getRisk(row)} /> : null}</div></div>)}</div> : <EmptyState title={block.empty ?? "آیتمی وجود ندارد"} />}</Card>)}</div>;
}

function EvidenceGrid({ rows }: { rows: AnyRecord[] }) {
  if (!rows.length) return <EmptyState title="Evidence ندارد" description="برای عملیات حساس، مدارک در Evidence Vault ذخیره و سطح محرمانگی آن‌ها مشخص می‌شود." />;
  return <div className="grid gap-3 lg:grid-cols-2">{rows.map((e) => <Card key={e.id} className="p-4 shadow-none"><div className="flex items-center justify-between gap-3"><Badge tone="blue">{e.evidenceType}</Badge><StatusBadge status={e.reviewStatus} /></div><p className="mt-3 text-sm font-black text-slate-900">{entityDisplayName(e)}</p><p className="mt-1 text-xs font-bold leading-6 text-slate-500">{e.visibility} · {e.confidentiality} · {e.fileUrl}</p><div className="mt-3 rounded-2xl bg-slate-50 p-2 text-xs font-black text-slate-500">Reveal کامل باید SensitiveViewLog ایجاد کند.</div></Card>)}</div>;
}

function StatsPanel({ stats, className = "" }: { stats: Record<string, unknown>; className?: string }) {
  const entries = Object.entries(stats ?? {});
  if (!entries.length) return <EmptyState title="آمار ثبت نشده" description="گزارش اثر، قیف و Attribution در این بخش نمایش داده می‌شود." />;
  return <Card className={cn("p-4 shadow-none", className)}><SectionTitle title="آمار و گزارش اثر" description="Metricها از داده‌های ثبت‌شده همین بخش خوانده می‌شوند." /><div className="mt-3 grid gap-2 md:grid-cols-3 xl:grid-cols-4">{entries.map(([key, value]) => <div key={key} className="rounded-2xl bg-slate-50 p-3"><p className="text-[11px] font-black text-slate-400">{key}</p><p className="mt-1 text-lg font-black text-slate-900">{String(value)}</p></div>)}</div></Card>;
}

function KeyValuePanel({ record }: { record: AnyRecord }) {
  const rows = Object.entries(record).filter(([, value]) => typeof value !== "object" || value === null).slice(0, 36);
  return <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{rows.map(([key, value]) => <div key={key} className="min-w-0 rounded-2xl border border-slate-100 bg-slate-50 p-3"><p className="text-[11px] font-black text-slate-400">{key}</p><p className="mt-1 truncate text-sm font-black text-slate-800">{/^(userId|authorUserId|creatorId|createdByUserId|targetUserId)$/.test(key) && typeof value === "string" && value ? <AdminUserIdTooltip userId={value} /> : String(value ?? "—")}</p></div>)}</div>;
}

function RelatedGroups({ related }: { related: Record<string, AnyRecord[]> }) {
  const groups = Object.entries(related).filter(([, rows]) => rows.length).slice(0, 8);
  if (!groups.length) return <EmptyState title="اتصال مستقیمی وجود ندارد" />;
  return <div className="grid gap-3 lg:grid-cols-2">{groups.map(([key, rows]) => <EntityMiniList key={key} title={key} rows={rows} />)}</div>;
}

function Checklist({ rows }: { rows: Array<[string, boolean]> }) {
  return <div className="space-y-2">{rows.map(([label, ok]) => <div key={label} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-3"><span className="text-sm font-black text-slate-700">{label}</span><Badge tone={ok ? "emerald" : "amber"}>{ok ? "تکمیل" : "نیازمند بررسی"}</Badge></div>)}</div>;
}

function ActionChecklist({ title, rows, onAction }: { title: string; rows: Array<[string, boolean]>; onAction: () => void }) {
  return <Card className="p-4"><SectionTitle title={title} description="قبل از تصمیم حساس این موارد بررسی شوند." /><div className="mt-3"><Checklist rows={rows} /></div><Button className="mt-4 w-full" onClick={onAction}>باز کردن Decision Drawer</Button></Card>;
}

function RiskBox({ title, rows }: { title: string; rows: string[] }) {
  return <Card className="p-4"><SectionTitle title={title} description="هشدارهای قابل اقدام برای تیم عملیات." /><div className="mt-3 space-y-2">{rows.map((row) => <div key={row} className="flex gap-2 rounded-2xl bg-rose-50/70 p-3 text-xs font-bold leading-6 text-rose-800"><AlertTriangle className="mt-1 h-4 w-4 shrink-0" />{row}</div>)}</div></Card>;
}

function AssistedActionRail({ title, actions, onAction }: { title: string; actions: string[]; onAction: () => void }) {
  return <Card className="p-4"><SectionTitle title={title} description="عملیات نمایندگی‌شده باید منبع درخواست، رضایت، دلیل و سطح مشاهده مشخص داشته باشند و در ممیزی ثبت شوند." /><div className="mt-3 space-y-2">{actions.map((action) => <button key={action} onClick={onAction} className="flex w-full items-center justify-between rounded-2xl bg-slate-50 p-3 text-right text-xs font-black text-slate-700 transition hover:bg-violet-50 hover:text-violet-700"><span>{action}</span><Badge tone="violet">ثبت‌شونده</Badge></button>)}</div></Card>;
}

function InfoBox({ title, text, tone = "slate" }: { title: string; text: string; tone?: "slate" | "amber" }) {
  return <Card className={cn("p-4 shadow-none", tone === "amber" ? "border-amber-200 bg-amber-50" : "bg-white")}><p className={cn("text-sm font-black", tone === "amber" ? "text-amber-900" : "text-slate-900")}>{title}</p><p className={cn("mt-2 text-sm font-bold leading-7", tone === "amber" ? "text-amber-800" : "text-slate-500")}>{text}</p></Card>;
}

function SectionTitle({ title, description }: { title: string; description?: string }) {
  return <div><p className="text-sm font-black text-slate-950">{title}</p>{description ? <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{description}</p> : null}</div>;
}
