export const LIST_SEARCH_DELAY_MS = 250;

/** One cancellable list read, including response decoding and state commits. */
export function startListRequest<T>(options: {
  delayMs?: number;
  request: (signal: AbortSignal) => Promise<T>;
  onStart: () => void;
  onSuccess: (value: T) => void;
  onError: (error: unknown) => void;
  onSettled: () => void;
}): () => void {
  const controller = new AbortController();
  // Even immediate reads wait one turn so effect cleanup/page resets can cancel
  // them before issuing HTTP requests (including Strict Mode's effect replay).
  const timer = setTimeout(() => {
    if (controller.signal.aborted) return;
    options.onStart();
    void (async () => {
      try {
        const value = await options.request(controller.signal);
        if (!controller.signal.aborted) options.onSuccess(value);
      } catch (error) {
        if (!controller.signal.aborted) options.onError(error);
      } finally {
        if (!controller.signal.aborted) options.onSettled();
      }
    })();
  }, options.delayMs ?? 0);

  return () => {
    clearTimeout(timer);
    controller.abort();
  };
}
