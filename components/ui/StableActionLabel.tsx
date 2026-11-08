"use client";

import styles from "./StableActionLabel.module.css";

type StableActionLabelProps = {
  label: string;
  /** Retained for existing callers; labels are never allowed to dictate width. */
  alternatives?: readonly string[];
  pending: boolean;
  pendingLabel: string;
  className?: string;
};

/**
 * Keep the normal label and a tiny three-dot slot in the button's layout.
 * Never reserve the width of alternate/pending text: a card's compact action
 * must not be stretched by a label that is only used for a screen reader.
 * The slot is present in every state, so each animated dot is layout-neutral.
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
      className={`relative z-10 inline-flex min-w-0 max-w-full items-center justify-center overflow-hidden whitespace-nowrap ${className}`}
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
