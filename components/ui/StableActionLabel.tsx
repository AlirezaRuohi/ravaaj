"use client";

import type { ReactNode } from "react";
import styles from "./StableActionLabel.module.css";

type StableActionLabelProps = {
  /** The button keeps the largest possible label's footprint across all states. */
  label: string;
  alternatives?: readonly string[];
  pending: boolean;
  pendingLabel: string;
  className?: string;
};

function ReservedLabel({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden="true" className="pointer-events-none invisible col-start-1 row-start-1 whitespace-nowrap">
      {children}
    </span>
  );
}

/**
 * The invisible grid cells reserve the widest text AND all three dots before a
 * click. The visible cell never affects intrinsic width, even while dots cycle.
 * When space is constrained, only the text truncates; the dots stay in bounds.
 */
export function StableActionLabel({
  label,
  alternatives = [],
  pending,
  pendingLabel,
  className = "",
}: StableActionLabelProps) {
  return (
    <span dir="rtl" aria-live="polite" aria-atomic="true" className={`relative inline-grid min-w-0 max-w-full align-middle ${className}`}>
      {[label, ...alternatives].map((candidate, index) => (
        <ReservedLabel key={index}>{candidate}</ReservedLabel>
      ))}
      <ReservedLabel>
        {pendingLabel}<span className={styles.dots} />
      </ReservedLabel>
      <span className="relative col-start-1 row-start-1 flex min-w-0 max-w-full items-center justify-center overflow-hidden whitespace-nowrap">
        <span className="min-w-0 truncate">{pending ? pendingLabel : label}</span>
        {pending ? (
          <span className={styles.dots} aria-hidden="true">
            <span className={styles.dot}>.</span>
            <span className={styles.dot}>.</span>
            <span className={styles.dot}>.</span>
          </span>
        ) : null}
      </span>
    </span>
  );
}
