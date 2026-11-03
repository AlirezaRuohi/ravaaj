import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicProfileVisibility } from "@prisma/client";
import { ArrowLeft, BriefcaseBusiness, CheckCircle2, ExternalLink, Globe2, MapPin, UserRound, UsersRound } from "lucide-react";
import { IdentityAvatar } from "@/components/identity/IdentityAvatar";
import PersonFollowButton from "@/components/identity/PersonFollowButton";
import { PlusBadge } from "@/components/identity/PlusBadge";
import { RuntimeImage } from "@/components/media/RuntimeImage";
import { getPublicPersonProfileByUsername } from "@/lib/public-profiles/people";
import { serializeJsonLd } from "@/lib/seo/json-ld";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ username: string }> };

const SOCIAL_LABELS: Record<string, string> = {
  instagram: "اینستاگرام",
  linkedin: "لینکدین",
  github: "گیت‌هاب",
  x: "X",
  telegram: "تلگرام",
  youtube: "یوتیوب",
  aparat: "آپارات",
  other: "لینک دیگر",
};

function safeUsername(value: string) {
  try {
    return decodeURIComponent(value).trim();
  } catch {
    return "";
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const username = safeUsername((await params).username);
  const person = username ? await getPublicPersonProfileByUsername(username) : null;
  if (!person) return { title: "پروفایل پیدا نشد | رواج", robots: { index: false, follow: false } };

  const description = person.profile.headline || person.profile.bio?.slice(0, 155) || `پروفایل ${person.profile.displayName} در رواج`;
  const canonical = `/people/${encodeURIComponent(person.username)}`;
  const indexable = person.profile.visibility === PublicProfileVisibility.public;

  return {
    title: `${person.profile.displayName} | رواج`,
    description,
    alternates: { canonical },
    robots: { index: indexable, follow: indexable },
    openGraph: {
      title: `${person.profile.displayName} | رواج`,
      description,
      url: canonical,
      type: "profile",
      images: person.profile.avatarRef?.startsWith("http") ? [{ url: person.profile.avatarRef }] : undefined,
    },
  };
}

export default async function PersonProfilePage({ params }: Props) {
  const username = safeUsername((await params).username);
  if (!username) notFound();
  const person = await getPublicPersonProfileByUsername(username);
  if (!person) notFound();

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");
  const canonical = `${siteUrl}/people/${encodeURIComponent(person.username)}`;
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url: canonical,
    inLanguage: "fa-IR",
    mainEntity: {
      "@type": "Person",
      name: person.profile.displayName,
      alternateName: `@${person.username}`,
      description: person.profile.bio || person.profile.headline || undefined,
      image: person.profile.avatarRef?.startsWith("http") ? person.profile.avatarRef : undefined,
      homeLocation: person.profile.publicCity ? { "@type": "Place", name: person.profile.publicCity } : undefined,
      affiliation: person.teams.map((team) => ({ "@type": "Organization", name: team.workspace.displayName, url: `${siteUrl}/makers/${encodeURIComponent(team.workspace.slug)}` })),
    },
  };

  return (
    <main className="px-4 py-8 sm:px-6 sm:py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }} />
      <div className="mx-auto max-w-[1180px]">
        <nav aria-label="مسیر صفحه" className="mb-5 flex flex-wrap items-center gap-2 text-xs font-bold text-slate-400">
          <Link href="/" className="no-underline transition hover:text-violet-700">رواج</Link>
          <span>/</span>
          <span>افراد</span>
          <span>/</span>
          <span dir="ltr" className="text-slate-500">@{person.username}</span>
        </nav>

        <section className="relative overflow-hidden rounded-[34px] border border-violet-100 bg-white shadow-[0_24px_80px_rgba(76,29,149,0.08)]">
          <div className="absolute inset-x-0 top-0 h-40 bg-[radial-gradient(circle_at_75%_20%,rgba(124,58,237,.22),transparent_34%),radial-gradient(circle_at_15%_0%,rgba(250,204,21,.16),transparent_30%),linear-gradient(120deg,#f5f3ff,#fff)]" />
          <div className="relative px-5 pb-7 pt-20 sm:px-8 sm:pb-9 sm:pt-24">
            <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
              <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end">
                <IdentityAvatar
                  avatar={person.profile.avatarRef}
                  name={person.profile.displayName}
                  plusBadge={person.profile.plusBadge}
                  className="h-24 w-24 sm:h-28 sm:w-28"
                  avatarClassName="rounded-[30px] border-4 border-white text-xl shadow-[0_18px_46px_rgba(76,29,149,0.18)]"
                />
                <div className="min-w-0 pb-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl font-black tracking-tight text-slate-950 sm:text-4xl">{person.profile.displayName}</h1>
                    {person.profile.visibility === PublicProfileVisibility.unlisted ? (
                      <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-black text-amber-700">فقط با لینک</span>
                    ) : null}
                  </div>
                  <p dir="ltr" className="mt-1 w-fit text-sm font-black text-violet-700">@{person.username}</p>
                  {person.profile.headline ? <p className="mt-3 max-w-2xl break-words text-sm font-bold leading-7 text-slate-600 sm:text-base">{person.profile.headline}</p> : null}
                  {person.profile.publicCity ? <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-slate-500"><MapPin className="h-4 w-4 text-violet-600" />{person.profile.publicCity}</p> : null}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <PersonFollowButton username={person.username} />
                {person.profile.portfolioLinks.map((item, index) => (
                  <ExternalAction key={item.id} href={item.url} primary={index === 0} label={item.title || `نمونه‌کار ${(index + 1).toLocaleString("fa-IR")}`} />
                ))}
                {person.profile.websiteUrl ? <ExternalAction href={person.profile.websiteUrl} label="وب‌سایت" /> : null}
              </div>
            </div>

            {person.profile.socialLinks.length ? (
              <div className="mt-6 flex flex-wrap gap-2 border-t border-violet-50 pt-5">
                {person.profile.socialLinks.map((social) => (
                  <a key={social.kind} href={social.url} target="_blank" rel="ugc nofollow noopener noreferrer" referrerPolicy="no-referrer" className="inline-flex items-center gap-1.5 rounded-full border border-violet-100 bg-violet-50/50 px-3 py-2 text-[11px] font-black text-violet-700 no-underline transition hover:-translate-y-0.5 hover:bg-violet-100">
                    <Globe2 className="h-3.5 w-3.5" />{SOCIAL_LABELS[social.kind] ?? "لینک"}
                  </a>
                ))}
              </div>
            ) : null}
          </div>
        </section>

        <div className="mt-7 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_330px]">
          <div className="space-y-6">
            {person.profile.bio ? (
              <section className="rounded-[30px] border border-violet-100 bg-white p-5 shadow-sm sm:p-7">
                <div className="flex items-center gap-2"><UserRound className="h-5 w-5 text-violet-700" /><h2 className="text-lg font-black text-slate-950">درباره</h2></div>
                <p className="mt-4 whitespace-pre-line text-sm font-semibold leading-8 text-slate-600 sm:text-[15px]">{person.profile.bio}</p>
              </section>
            ) : null}

            {person.teams.length ? (
              <section className="rounded-[30px] border border-violet-100 bg-white p-5 shadow-sm sm:p-7">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2"><UsersRound className="h-5 w-5 text-violet-700" /><h2 className="text-lg font-black text-slate-950">همکاری‌ها در رواج</h2></div>
                  <span className="rounded-full bg-violet-50 px-3 py-1.5 text-[11px] font-black text-violet-700">{person.teams.length.toLocaleString("fa-IR")} تیم</span>
                </div>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {person.teams.map((team) => (
                    <Link key={team.id} href={`/makers/${encodeURIComponent(team.workspace.slug)}`} className="group rounded-[24px] border border-violet-100 bg-[#fdfcff] p-4 no-underline transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-md">
                      <div className="flex items-start gap-3">
                        <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl bg-violet-50">
                          {team.workspace.avatar ? <RuntimeImage src={team.workspace.avatar} alt={team.workspace.displayName} width={48} height={48} className="h-full w-full object-cover" /> : <BriefcaseBusiness className="h-5 w-5 text-violet-700" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-1.5"><strong className="truncate text-sm font-black text-slate-900">{team.workspace.displayName}</strong>{team.workspace.plusBadge ? <PlusBadge compact /> : null}{team.workspace.verified ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" /> : null}</span>
                          <span className="mt-1 block text-xs font-black text-violet-700">{team.title}</span>
                          {team.bio ? <span className="mt-2 line-clamp-2 block text-xs font-semibold leading-6 text-slate-500">{team.bio}</span> : null}
                        </span>
                        <ArrowLeft className="mt-1 h-4 w-4 shrink-0 text-slate-300 transition group-hover:-translate-x-1 group-hover:text-violet-600" />
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}
          </div>

          <aside className="rounded-[30px] border border-violet-100 bg-[linear-gradient(145deg,#ffffff,#faf7ff)] p-5 shadow-sm sm:p-6">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-violet-100 text-violet-700"><UserRound className="h-5 w-5" /></div>
            <h2 className="mt-4 text-base font-black text-slate-950">پروفایل شخصی در رواج</h2>
            <p className="mt-2 text-xs font-semibold leading-7 text-slate-500">این صفحه فقط اطلاعاتی را نمایش می‌دهد که صاحب حساب برای نمایش عمومی انتخاب کرده است.</p>
            {person.profile.portfolioLinks.length || person.profile.websiteUrl ? <div className="mt-5 border-t border-violet-100 pt-4 text-[11px] font-bold leading-6 text-slate-400">لینک‌های خارجی محتوای کاربر هستند و خارج از رواج باز می‌شوند.</div> : null}
          </aside>
        </div>
      </div>
    </main>
  );
}

function ExternalAction({ href, label, primary = false }: { href: string; label: string; primary?: boolean }) {
  return <a href={href} target="_blank" rel="ugc nofollow noopener noreferrer" referrerPolicy="no-referrer" className={primary ? "inline-flex h-11 items-center gap-2 rounded-2xl bg-gradient-to-l from-violet-700 to-purple-500 px-4 text-xs font-black text-white no-underline shadow-[0_12px_28px_rgba(109,40,217,.22)] transition hover:-translate-y-0.5" : "inline-flex h-11 items-center gap-2 rounded-2xl border border-violet-100 bg-white px-4 text-xs font-black text-violet-700 no-underline transition hover:-translate-y-0.5 hover:bg-violet-50"}><ExternalLink className="h-4 w-4" />{label}</a>;
}
