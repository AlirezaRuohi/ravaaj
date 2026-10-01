import type { ReactNode } from "react";

export function PlusBadge({
  className = "",
  label = "رواج پلاس",
  children,
}: {
  className?: string;
  label?: string;
  children?: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-bold ${className}`}
      aria-label={label}
      title={label}
    >
      <span aria-hidden="true">✦</span>
      <span>{children ?? label}</span>
    </span>
  );
}
