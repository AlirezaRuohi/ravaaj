import { Crown } from "lucide-react";
import type { ReactNode } from "react";

export function PlusBadge({
  className = "",
  label = "رواج پلاس",
  children,
  compact = false,
  avatar = false,
}: {
  className?: string;
  label?: string;
  children?: ReactNode;
  compact?: boolean;
  avatar?: boolean;
}) {
  return (
    <span
      className={[
        "inline-flex items-center justify-center border border-amber-200 bg-amber-50 font-black text-amber-700 ring-1 ring-amber-100",
        avatar
          ? "h-[30%] w-[30%] min-h-[14px] min-w-[14px] max-h-6 max-w-6 rounded-full p-0"
          : compact
            ? "h-5 w-5 rounded-full p-0"
            : "gap-1 rounded-full px-2 py-1 text-[10px]",
        className,
      ].join(" ")}
      aria-label={label}
      title={label}
      data-plus-badge="true"
    >
      <Crown
        className={avatar ? "h-[58%] w-[58%]" : compact ? "h-3 w-3" : "h-3.5 w-3.5"}
        fill="currentColor"
        aria-hidden="true"
      />
      {compact || avatar ? null : <span>{children ?? label}</span>}
    </span>
  );
}
