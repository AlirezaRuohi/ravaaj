/**
 * Defers state-producing work until the current effect has completed. This
 * avoids synchronous effect-to-render cascades while preserving cancellation
 * when the component unmounts before the microtask runs.
 */
export function scheduleEffectTask(task: () => void | Promise<void>): () => void {
  let cancelled = false;
  const run = () => {
    if (!cancelled) void task();
  };

  if (typeof queueMicrotask === "function") queueMicrotask(run);
  else void Promise.resolve().then(run);

  return () => {
    cancelled = true;
  };
}
