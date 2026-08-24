export type AdminSessionSideEffectStage =
  | "history_create"
  | "history_touch"
  | "admin_last_seen";

type AdminSessionSideEffect = {
  stage: AdminSessionSideEffectStage;
  run: () => Promise<unknown>;
};

/**
 * Database session history and activity timestamps are non-authoritative.
 * They must never invalidate an otherwise usable Redis-backed admin session.
 */
export async function runAdminSessionSideEffects(
  effects: AdminSessionSideEffect[],
  onFailure: (stage: AdminSessionSideEffectStage, error: unknown) => void,
) {
  const results = await Promise.allSettled(
    effects.map((effect) => Promise.resolve().then(effect.run)),
  );

  results.forEach((result, index) => {
    if (result.status === "rejected") {
      onFailure(effects[index].stage, result.reason);
    }
  });
}
