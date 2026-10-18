import { ExternalLink, Mail } from "lucide-react";
import {
  detectSocialNetwork,
  formatPublicLinkText,
  normalizePublicExternalHref,
  withRawagReferral,
  type PublicLinkKind,
  type PublicOutboundEntity,
  type SocialNetworkKind,
} from "@/lib/links/public-external-link";

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

const socialTone: Record<SocialNetworkKind, string> = {
  instagram: "text-fuchsia-700 hover:bg-fuchsia-50/80 hover:text-fuchsia-800 focus:ring-fuchsia-100 [&_.link-line]:bg-fuchsia-500/70",
  telegram: "text-sky-700 hover:bg-sky-50/80 hover:text-sky-800 focus:ring-sky-100 [&_.link-line]:bg-sky-500/70",
  whatsapp: "text-emerald-700 hover:bg-emerald-50/80 hover:text-emerald-800 focus:ring-emerald-100 [&_.link-line]:bg-emerald-500/70",
  x: "text-slate-700 hover:bg-slate-100/80 hover:text-slate-950 focus:ring-slate-200 [&_.link-line]:bg-slate-700/70",
  linkedin: "text-blue-700 hover:bg-blue-50/80 hover:text-blue-800 focus:ring-blue-100 [&_.link-line]:bg-blue-500/70",
  youtube: "text-rose-700 hover:bg-rose-50/80 hover:text-rose-800 focus:ring-rose-100 [&_.link-line]:bg-rose-500/70",
  generic: "text-slate-600 hover:bg-slate-50 hover:text-slate-800 focus:ring-slate-100 [&_.link-line]:bg-slate-400/70",
};

export function PublicExternalValue({
  value,
  kind = "website",
  socialHint,
  entityType = "generic",
  entitySlug,
  placement,
  className,
}: {
  value: string;
  kind?: PublicLinkKind;
  socialHint?: string;
  entityType?: PublicOutboundEntity;
  entitySlug?: string | null;
  placement?: string;
  className?: string;
}) {
  const social = kind === "social" ? detectSocialNetwork(value, socialHint) : "generic";
  const href = kind === "email"
    ? normalizePublicExternalHref(value, "email")
    : withRawagReferral(value, { entityType, entitySlug, placement });
  const display = formatPublicLinkText(value, kind);

  const tone =
    kind === "email"
      ? "text-cyan-700 hover:bg-cyan-50/80 hover:text-cyan-800 focus:ring-cyan-100 [&_.link-line]:bg-cyan-500/70"
      : kind === "social"
        ? socialTone[social]
        : "text-violet-600 hover:bg-violet-50/85 hover:text-violet-800 focus:ring-violet-100 [&_.link-line]:bg-violet-500/70";

  const Icon = kind === "email" ? Mail : ExternalLink;

  return (
    <a
      href={href}
      target={kind === "email" ? undefined : "_blank"}
      rel={kind === "email" ? undefined : "noopener noreferrer"}
      title={display}
      className={cn(
        "group/publicLink inline-flex w-full min-w-0 max-w-full items-center gap-1.5 overflow-hidden rounded-lg px-1.5 py-1 text-left text-xs font-black no-underline outline-none transition-all duration-300 hover:-translate-y-px hover:shadow-[0_6px_16px_rgba(15,23,42,0.05)] focus:ring-2 sm:w-auto sm:max-w-[300px] sm:text-[13px]",
        tone,
        className,
      )}
      dir="ltr"
    >
      <span className="relative block min-w-0 flex-1 truncate pb-0.5">
        {display}
        <span className="link-line absolute inset-x-0 bottom-0 h-px origin-right scale-x-0 transition-transform duration-300 ease-out group-hover/publicLink:origin-left group-hover/publicLink:scale-x-100" />
      </span>
      <Icon className="h-3.5 w-3.5 shrink-0 opacity-75 transition-transform duration-300 group-hover/publicLink:-translate-y-0.5 group-hover/publicLink:translate-x-0.5" />
    </a>
  );
}
