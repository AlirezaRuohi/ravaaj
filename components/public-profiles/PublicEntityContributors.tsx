import Link from "next/link";
import { ExternalLink, UsersRound } from "lucide-react";
import { UserAvatar } from "@/components/UserAvatar";
import type {
  PublicEntityContributor,
  PublicEntityContributors,
} from "@/lib/public-profiles/entity-contributors";

function ContributorIdentity({ contributor }: { contributor: PublicEntityContributor }) {
  const content = (
    <div className="flex min-w-0 items-center gap-3">
      <UserAvatar
        avatar={contributor.avatarUrl}
        name={contributor.displayName}
        className="h-14 w-14 shrink-0 rounded-2xl ring-1 ring-slate-200"
      />
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <p className="truncate text-sm font-black text-slate-900 sm:text-base">
            {contributor.displayName}
          </p>
          {contributor.destination ? (
            <ExternalLink aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          ) : null}
        </div>
        <p className="mt-1 text-xs font-bold leading-6 text-violet-700 sm:text-sm">
          {contributor.roleTitle}
        </p>
      </div>
    </div>
  );

  if (!contributor.destination) return content;
  if (contributor.destination.kind === "internal") {
    return (
      <Link href={contributor.destination.href} className="rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-violet-500">
        {content}
      </Link>
    );
  }

  return (
    <a
      href={contributor.destination.href}
      target="_blank"
      rel="ugc nofollow noopener noreferrer"
      referrerPolicy="no-referrer"
      className="rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
    >
      {content}
    </a>
  );
}

export default function PublicEntityContributors({
  data,
  entityLabel,
}: {
  data: PublicEntityContributors;
  entityLabel: "محصول" | "ایده" | "نیاز" | "همراهی";
}) {
  if (!data.workspace || !data.contributors.length) return null;

  const explicitlyAttributed = data.mode === "entity";
  const title = explicitlyAttributed ? `همکاران این ${entityLabel}` : "تیم سازنده مجموعه";
  const description = explicitlyAttributed
    ? `این ${entityLabel} با همکاری افراد زیر شکل گرفته است.`
    : `برای این ${entityLabel} هنوز مشارکت افراد به‌صورت جداگانه ثبت نشده؛ اعضای عمومی تیم سازنده نمایش داده می‌شوند.`;

  return (
    <section aria-labelledby={`entity-contributors-${data.entityType}`} className="border-t border-slate-200 bg-slate-50/70 py-10 sm:py-14">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm sm:p-7 lg:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="max-w-3xl">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-violet-50 px-3 py-1.5 text-xs font-black text-violet-700 ring-1 ring-violet-100">
                <UsersRound aria-hidden="true" className="h-4 w-4" />
                همکاری شفاف
              </div>
              <h2 id={`entity-contributors-${data.entityType}`} className="text-xl font-black tracking-tight text-slate-950 sm:text-2xl">
                {title}
              </h2>
              <p className="mt-2 text-sm font-medium leading-7 text-slate-600 sm:text-[15px]">
                {description}
              </p>
              <p className="mt-1 text-xs leading-6 text-slate-400">
                فقط افرادی نمایش داده می‌شوند که حضور عمومی‌شان را تأیید کرده‌اند.
              </p>
            </div>

            <Link
              href={`/makers/${encodeURIComponent(data.workspace.slug)}`}
              className="inline-flex shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-black text-slate-700 transition hover:border-violet-200 hover:text-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
            >
              صفحه {data.workspace.displayName}
            </Link>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {data.contributors.map((contributor) => (
              <article key={contributor.teamMemberId} className="rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-violet-200 hover:shadow-sm">
                <ContributorIdentity contributor={contributor} />

                {contributor.roles.length ? (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {contributor.roles.map((role) => (
                      <span key={role} className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600 ring-1 ring-inset ring-slate-200">
                        {role}
                      </span>
                    ))}
                  </div>
                ) : null}

                {contributor.contribution ? (
                  <p className="mt-3 text-xs font-medium leading-6 text-slate-500">
                    {contributor.contribution}
                  </p>
                ) : contributor.publicTitle !== contributor.roleTitle ? (
                  <p className="mt-3 text-xs font-medium leading-6 text-slate-500">
                    {contributor.publicTitle}
                  </p>
                ) : null}
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
