"use client";

import { Heart, Loader2, type LucideIcon } from "lucide-react";
import { useEntityInteraction, type EntityType, type InteractionType } from "@/lib/hooks/useEntityInteraction";

export default function SupportButton({
  entityType,
  slug,
  type = "support",
  label = "حمایت می‌کنم",
  activeLabel = "حمایت شد",
  loginLabel = "برای حمایت وارد شو",
  icon: Icon = Heart,
  className = "",
  activeClassName = "",
  fillWhenActive = true,
}: {
  entityType: EntityType;
  slug: string;
  type?: InteractionType;
  label?: string;
  activeLabel?: string;
  loginLabel?: string;
  icon?: LucideIcon;
  className?: string;
  activeClassName?: string;
  fillWhenActive?: boolean;
}) {
  const { state, pending, needLogin, toggle } = useEntityInteraction(entityType, slug);
  const on = state[type];

  function handleClick(e: React.MouseEvent) {
    // cards often wrap the whole thing in a link — don't navigate
    e.preventDefault();
    e.stopPropagation();
    if (needLogin) {
      const next = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      window.location.assign(`/auth2?next=${encodeURIComponent(next)}`);
      return;
    }
    void toggle(type);
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={pending !== ""}
      aria-pressed={on}
      className={[on ? activeClassName || className : className, "cursor-pointer disabled:opacity-60"].join(" ")}
    >
      {pending === type ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Icon className={["h-4 w-4", on && fillWhenActive ? "fill-current" : ""].join(" ")} />
      )}
      <span>{needLogin ? loginLabel : on ? activeLabel : label}</span>
    </button>
  );
}
