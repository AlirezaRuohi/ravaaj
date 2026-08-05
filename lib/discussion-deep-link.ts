const DISCUSSION_ANCHOR_PREFIX = "discussion-";

export function discussionAnchorId(discussionId: string): string {
  return `${DISCUSSION_ANCHOR_PREFIX}${discussionId.trim()}`;
}

export function readDiscussionDeepLinkId(
  search = typeof window === "undefined" ? "" : window.location.search,
  hash = typeof window === "undefined" ? "" : window.location.hash,
): string | null {
  const queryId = new URLSearchParams(search).get("discussion")?.trim();
  if (queryId) return queryId;

  const rawHash = hash.replace(/^#/, "");
  if (!rawHash) return null;

  let decodedHash = rawHash;
  try {
    decodedHash = decodeURIComponent(rawHash);
  } catch {
    // Keep the raw hash when it contains malformed percent escapes.
  }

  return decodedHash.startsWith(DISCUSSION_ANCHOR_PREFIX)
    ? decodedHash.slice(DISCUSSION_ANCHOR_PREFIX.length).trim() || null
    : null;
}

type DiscussionScrollOptions = {
  block?: ScrollLogicalPosition;
  maxAttempts?: number;
  retryDelayMs?: number;
  topOffset?: number;
  visualTopShift?: number;
};

/**
 * Finds an asynchronously rendered discussion and scrolls to it after the
 * destination tab, network data and responsive layout have settled.
 */
export function scrollToDiscussionDeepLink(
  discussionId: string,
  options: DiscussionScrollOptions = {},
): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") return () => undefined;

  const normalizedId = discussionId.trim();
  if (!normalizedId) return () => undefined;

  const targetId = discussionAnchorId(normalizedId);
  const maxAttempts = Math.max(1, options.maxAttempts ?? 60);
  const retryDelayMs = Math.max(40, options.retryDelayMs ?? 100);
  const block = options.block ?? "center";
  const topOffset = Math.max(0, options.topOffset ?? 96);
  const visualTopShift = Math.max(0, options.visualTopShift ?? 10);
  const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

  let cancelled = false;
  let attempts = 0;
  let animationFrameId: number | null = null;
  let retryTimerId: number | null = null;
  let settleTimerId: number | null = null;
  let offsetTimerId: number | null = null;

  const clearPending = () => {
    if (animationFrameId !== null) window.cancelAnimationFrame(animationFrameId);
    if (retryTimerId !== null) window.clearTimeout(retryTimerId);
    if (settleTimerId !== null) window.clearTimeout(settleTimerId);
    if (offsetTimerId !== null) window.clearTimeout(offsetTimerId);
    animationFrameId = null;
    retryTimerId = null;
    settleTimerId = null;
    offsetTimerId = null;
  };

  const nudgeTargetUp = () => {
    if (cancelled || visualTopShift <= 0) return;
    window.scrollTo({
      top: window.scrollY + visualTopShift,
      behavior: "auto",
    });
  };

  const tryScroll = () => {
    if (cancelled) return;

    const target = document.getElementById(targetId);
    if (target) {
      target.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block,
        inline: "nearest",
      });

      // Keep the selected discussion slightly above the default alignment so
      // the card has a little more visual breathing room below sticky chrome.
      offsetTimerId = window.setTimeout(nudgeTargetUp, prefersReducedMotion ? 0 : 360);

      // Images, fonts and responsive panels may still move after the first
      // scroll. Re-check once and only correct the position when it drifted.
      settleTimerId = window.setTimeout(() => {
        if (cancelled || !document.contains(target)) return;
        const rect = target.getBoundingClientRect();
        const viewportBottom = window.innerHeight - 24;
        if (rect.top < topOffset || rect.bottom > viewportBottom) {
          target.scrollIntoView({ behavior: "auto", block, inline: "nearest" });
          animationFrameId = window.requestAnimationFrame(nudgeTargetUp);
        }
      }, 420);
      return;
    }

    attempts += 1;
    if (attempts >= maxAttempts) return;

    retryTimerId = window.setTimeout(() => {
      animationFrameId = window.requestAnimationFrame(tryScroll);
    }, retryDelayMs);
  };

  animationFrameId = window.requestAnimationFrame(tryScroll);

  return () => {
    cancelled = true;
    clearPending();
  };
}
