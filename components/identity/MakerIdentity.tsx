import Link from "next/link";
import { IdentityAvatar } from "@/components/identity/IdentityAvatar";
import { PlusBadge } from "@/components/identity/PlusBadge";
import type { PublicPublisherSummary } from "@/lib/public-profiles/publisher-types";

type MakerIdentityProps = {
  identity?: PublicPublisherSummary | null;
  className?: string;
  compact?: boolean;
  linked?: boolean;
  showPlusLabel?: boolean;
  prefix?: string;
};

export function MakerIdentity({
  identity,
  className = "",
  compact = false,
  linked = true,
  showPlusLabel = false,
  prefix = "سازنده",
}: MakerIdentityProps) {
  if (!identity?.displayName) return null;

  const content = (
    <>
      <IdentityAvatar
        avatar={identity.image}
        name={identity.displayName}
        plusBadge={identity.plusBadge}
        className={compact ? "h-7 w-7" : "h-8 w-8"}
        avatarClassName="rounded-xl bg-violet-50 text-[10px] font-black text-violet-700 ring-1 ring-violet-100"
        imgClassName="h-full w-full object-cover"
      />
      <span className="min-w-0">
        {prefix ? <span className="block text-[9px] font-bold leading-4 text-slate-400">{prefix}</span> : null}
        <span className="flex min-w-0 items-center gap-1.5">
          <strong className={compact ? "max-w-28 truncate text-[10px] font-black text-slate-700" : "max-w-36 truncate text-[11px] font-black text-slate-700"}>
            {identity.displayName}
          </strong>
          {showPlusLabel && identity.plusBadge ? <PlusBadge className="shrink-0" /> : null}
        </span>
      </span>
    </>
  );

  const classes = ["inline-flex min-w-0 items-center gap-2 text-right", className].filter(Boolean).join(" ");
  if (linked && identity.profileHref) {
    return (
      <Link
        href={identity.profileHref}
        className={classes + " rounded-xl no-underline outline-none transition hover:text-violet-700 focus-visible:ring-2 focus-visible:ring-violet-300"}
        aria-label={identity.plusBadge ? `${identity.displayName}، دارای رواج پلاس` : identity.displayName}
      >
        {content}
      </Link>
    );
  }

  return (
    <span
      className={classes}
      aria-label={identity.plusBadge ? `${identity.displayName}، دارای رواج پلاس` : identity.displayName}
    >
      {content}
    </span>
  );
}
