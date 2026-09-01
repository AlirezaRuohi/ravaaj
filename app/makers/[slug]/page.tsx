import type { Metadata } from "next";
import { Children, type ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Building2, CheckCircle2, ExternalLink, Lightbulb, Package, Rocket, UserRound, Users } from "lucide-react";
import { prisma } from "@/lib/db/prisma";
import { RuntimeImage } from "@/components/media/RuntimeImage";
import { decodeSlug } from "@/lib/slugify";
import MakerFollowButton from "@/components/workspaces/MakerFollowButton";
import AnalyticsTracker from "@/components/analytics/AnalyticsTracker";
import { PublicProfileVisibility } from "@prisma/client";
import { resolvePublicTeamDestination } from "@/lib/public-profiles/navigation";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

async function getMaker(slug: string) {
  return prisma.workspace.findFirst({
    where: {
      slug: decodeSlug(slug),
      status: "active",
      OR: [
        { type: "organization" },
        { creatorProfile: { isNot: null } },
        { products: { some: { status: { in: ["approved", "published"] } } } },
        { campaigns: { some: { status: { in: ["approved", "published"] } } } },
      ],
    },
    include: {
      organization: true,
      creatorProfile: true,
      _count: {
        select: {
          products: { where: { status: { in: ["approved", "published"] } } },
          needs: { where: { status: { in: ["approved", "published"] }, contentKind: "need" } },
          campaigns: { where: { status: { in: ["approved", "published"] } } },
          teamMembers: { where: { status: "active", publicVisible: true, consentVisible: true, managerVisible: true, consentAt: { not: null } } },
        },
      },
      products: { where: { status: { in: ["approved", "published"] } }, select: { id: true, slug: true, title: true, tagline: true, description: true, coverImage: true }, orderBy: { publishedAt: "desc" }, take: 12 },
      needs: { where: { status: { in: ["approved", "published"] }, contentKind: "need" }, select: { id: true, slug: true, title: true, description: true, wantsCount: true }, orderBy: { publishedAt: "desc" }, take: 12 },
      campaigns: { where: { status: { in: ["approved", "published"] } }, select: { id: true, slug: true, title: true, summary: true, currentAmount: true, targetAmount: true, lifecycleStatus: true }, orderBy: { publishedAt: "desc" }, take: 12 },
      teamMembers: {
        where: { status: "active", publicVisible: true, consentVisible: true, managerVisible: true, consentAt: { not: null } },
        orderBy: [{ publicOrder: "asc" }, { createdAt: "asc" }],
        take: 24,
        select: {
          id: true, displayName: true, avatarUrl: true, publicTitle: true, publicBio: true, portfolioUrl: true, websiteUrl: true, memberType: true,
          user: { select: { username: true, publicProfile: { select: { visibility: true } } } },
        },
      },
    },
  });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const maker = await getMaker((await params).slug);
  if (!maker) return { title: "سازنده پیدا نشد | رواج" };
  return { title: `${maker.displayName} | رواج`, description: maker.bio || `محصولات، نیازها و همراهی‌های ${maker.displayName} در رواج` };
}

const orgLabel: Record<string, string> = { startup: "استارتاپ", company: "شرکت", brand: "برند", team: "تیم", other: "کسب‌وکار" };

export default async function MakerPage({ params }: Props) {
  const maker = await getMaker((await params).slug);
  if (!maker) notFound();
  const verified = maker.creatorProfile?.verification === "verified" || maker.organization?.verificationStatus === "verified";
  const kind = maker.type === "organization" ? orgLabel[maker.organization?.organizationType ?? "other"] ?? "کسب‌وکار" : "سازنده مستقل";

  return <main dir="rtl" className="min-h-dvh bg-[#fbf9ff] px-4 py-8 sm:px-6">
    <AnalyticsTracker eventType="CREATOR_VIEW" entityType="workspace" entityId={maker.id} entitySlug={maker.slug} />
    <div className="mx-auto max-w-6xl">
      <section className="overflow-hidden rounded-[32px] border border-violet-100 bg-white shadow-sm">
        <div className="h-24 bg-[radial-gradient(circle_at_80%_10%,rgba(124,58,237,.28),transparent_40%),linear-gradient(120deg,#ede9fe,#faf5ff)] sm:h-32" />
        <div className="px-5 pb-6 sm:px-7">
          <div className="-mt-10 flex flex-col gap-4 sm:-mt-12 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-end gap-4"><div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-[24px] border-4 border-white bg-violet-50 shadow sm:h-24 sm:w-24">{maker.avatar ? <RuntimeImage src={maker.avatar} alt={maker.displayName} width={96} height={96} className="h-full w-full object-cover" /> : maker.type === "organization" ? <Building2 className="h-9 w-9 text-violet-700" /> : <Users className="h-9 w-9 text-violet-700" />}</div><div className="pb-1"><div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-black text-slate-950 sm:text-3xl">{maker.displayName}</h1>{verified ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-black text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" /> تأییدشده</span> : null}</div><p className="mt-1 text-xs font-black text-violet-700">{kind}{maker.organization?.industry ? ` · ${maker.organization.industry}` : ""}</p></div></div>
            <div className="flex flex-wrap gap-2"><MakerFollowButton slug={maker.slug} />{maker.websiteUrl ? <a href={maker.websiteUrl} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-violet-100 px-4 text-xs font-black text-violet-700 no-underline"><ExternalLink className="h-4 w-4" /> وب‌سایت</a> : null}</div>
          </div>
          {maker.bio ? <p className="mt-5 max-w-3xl text-sm font-bold leading-8 text-slate-600">{maker.bio}</p> : null}
          <div className="mt-5 flex flex-wrap gap-2 text-[11px] font-black text-slate-600"><Badge icon={Package} value={maker._count.products} label="محصول" /><Badge icon={Rocket} value={maker._count.campaigns} label="همراهی" /><Badge icon={Lightbulb} value={maker._count.needs} label="نیاز" />{maker._count.teamMembers > 0 ? <Badge icon={Users} value={maker._count.teamMembers} label="عضو تیم" /> : null}</div>
        </div>
      </section>

      <ContentSection title="محصولات" icon={Package} empty="هنوز محصول عمومی ندارد.">{maker.products.map((item) => <Link key={item.id} href={`/products/${item.slug}`} className="rounded-[24px] border border-violet-100 bg-white p-4 text-right no-underline transition hover:-translate-y-0.5 hover:shadow-md"><div className="flex gap-3">{item.coverImage ? <RuntimeImage src={item.coverImage} alt="" width={64} height={64} className="h-16 w-16 shrink-0 rounded-2xl object-cover" /> : <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-violet-50"><Package className="h-6 w-6 text-violet-600" /></div>}<div><h3 className="text-sm font-black text-slate-900">{item.title}</h3><p className="mt-1 line-clamp-2 text-xs font-bold leading-6 text-slate-500">{item.tagline || item.description || "مشاهده محصول در رواج"}</p></div></div></Link>)}</ContentSection>
      <ContentSection title="همراهی‌ها" icon={Rocket} empty="هنوز همراهی عمومی ندارد.">{maker.campaigns.map((item) => <Link key={item.id} href={`/hamrahi/${item.slug}`} className="rounded-[24px] border border-violet-100 bg-white p-4 no-underline"><h3 className="text-sm font-black text-slate-900">{item.title}</h3><p className="mt-1 line-clamp-2 text-xs font-bold leading-6 text-slate-500">{item.summary || "مشاهده همراهی"}</p><p className="mt-3 text-[11px] font-black text-violet-700">{item.currentAmount.toLocaleString("fa-IR")} تومان جذب‌شده</p></Link>)}</ContentSection>
      <ContentSection title="نیازها" icon={Lightbulb} empty="هنوز نیاز عمومی ندارد.">{maker.needs.map((item) => <Link key={item.id} href={`/needs/${item.slug}`} className="rounded-[24px] border border-violet-100 bg-white p-4 no-underline"><h3 className="text-sm font-black text-slate-900">{item.title}</h3><p className="mt-1 line-clamp-2 text-xs font-bold leading-6 text-slate-500">{item.description}</p><p className="mt-3 text-[11px] font-black text-violet-700">{item.wantsCount.toLocaleString("fa-IR")} علاقه‌مند</p></Link>)}</ContentSection>

      <ContentSection title="تیم" icon={Users} empty="هنوز عضوی برای نمایش عمومی تیم ثبت نشده است.">{maker.teamMembers.map((member) => {
        const destination = resolvePublicTeamDestination({
          registeredUsername: member.user?.username,
          registeredProfileVisible: member.user?.publicProfile?.visibility === PublicProfileVisibility.public,
          portfolioUrl: member.portfolioUrl,
          websiteUrl: member.websiteUrl,
        });
        const content = <div className="rounded-[24px] border border-violet-100 bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-md"><div className="flex items-center gap-3">{member.avatarUrl ? <RuntimeImage src={member.avatarUrl} alt={member.displayName} width={56} height={56} className="h-14 w-14 shrink-0 rounded-2xl object-cover" /> : <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-violet-50"><UserRound className="h-6 w-6 text-violet-600" /></div>}<div className="min-w-0"><h3 className="truncate text-sm font-black text-slate-900">{member.displayName}</h3><p className="mt-1 text-xs font-bold text-violet-700">{member.publicTitle}</p></div></div>{member.publicBio ? <p className="mt-3 line-clamp-2 text-xs font-bold leading-6 text-slate-500">{member.publicBio}</p> : null}{destination ? <span className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-black text-violet-700">{destination.kind === "internal" ? "مشاهده پروفایل در رواج" : destination.kind === "portfolio" ? "مشاهده نمونه‌کار" : "مشاهده وب‌سایت"}<ExternalLink className="h-3.5 w-3.5" /></span> : null}</div>;
        return destination ? <Link key={member.id} href={destination.href} target={destination.kind === "internal" ? undefined : "_blank"} rel={destination.kind === "internal" ? undefined : "noopener noreferrer ugc nofollow"} className="no-underline">{content}</Link> : <div key={member.id}>{content}</div>;
      })}</ContentSection>
    </div>
  </main>;
}

function Badge({ icon: Icon, value, label }: { icon: typeof Package; value: number; label: string }) { return <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-50 px-3 py-2"><Icon className="h-3.5 w-3.5 text-violet-600" />{value.toLocaleString("fa-IR")} {label}</span>; }
function ContentSection({ title, icon: Icon, empty, children }: { title: string; icon: typeof Package; empty: string; children?: ReactNode }) { const items = Children.toArray(children); return <section className="mt-8"><div className="mb-3 flex items-center gap-2"><Icon className="h-5 w-5 text-violet-700" /><h2 className="text-lg font-black text-slate-950">{title}</h2></div>{items.length ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{items}</div> : <div className="rounded-[24px] border border-dashed border-violet-200 bg-white/60 p-8 text-center text-xs font-bold text-slate-400">{empty}</div>}</section>; }
