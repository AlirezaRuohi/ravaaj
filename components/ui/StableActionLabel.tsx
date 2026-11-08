"use client";

import styles from "./StableActionLabel.module.css";

type StableActionLabelProps = {
  label: string;
  /** Kept for compatibility with callers; alternate texts must not affect layout. */
  alternatives?: readonly string[];
  pending: boolean;
  pendingLabel: string;
  className?: string;
};

/**
 * The dots are positioned outside the visible text, not inside the flex row.
 * This is important for actions that also contain an icon: an invisible dot
 * slot must never push the centered icon/label group off the button's axis.
 */
export function StableActionLabel({
  label,
  pending,
  pendingLabel,
  className = "",
}: StableActionLabelProps) {
  return (
    <span
      dir="rtl"
      aria-live="polite"
      aria-atomic="true"
      aria-label={pending ? pendingLabel : label}
      className={`relative z-10 inline-flex min-w-0 max-w-full items-center justify-center whitespace-nowrap ${className}`}
    >
      <span aria-hidden="true" className="min-w-0 truncate">{label}</span>
      <span aria-hidden="true" className={`${styles.dots} ${pending ? "" : "invisible"}`}>
        <span className={styles.dot}>.</span>
        <span className={styles.dot}>.</span>
        <span className={styles.dot}>.</span>
      </span>
    </span>
  );
}
