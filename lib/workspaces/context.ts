import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { resolveWorkspaceForUser } from "@/lib/workspaces/service";

export const ACTIVE_WORKSPACE_COOKIE = "ravaj_workspace";
const ACTIVE_WORKSPACE_MAX_AGE = 60 * 60 * 24 * 365;

/**
 * `workspaces`/`workspace_members` and the whole revenue block arrive in one
 * additive migration that is dispatched separately from the deployment, so the
 * new application can serve traffic against a database that still lacks them.
 * Resolving the active workspace is the first thing most signed-in routes do,
 * which turned that window into a stream of P2021 500 responses.
 */
export const WORKSPACE_SCHEMA_PENDING_CODE = "WORKSPACE_SCHEMA_PENDING";
export const WORKSPACE_SCHEMA_PENDING_MESSAGE = "اطلاعات فضای کاری هنوز با نسخه جدید این بخش هماهنگ نشده است. کمی بعد دوباره تلاش کن؛ اگر مشکل ادامه داشت، به پشتیبانی اطلاع بده.";

export async function getRequestedWorkspaceId() {
  const store = await cookies();
  return store.get(ACTIVE_WORKSPACE_COOKIE)?.value?.trim() || null;
}

export async function getActiveWorkspaceForUser(userId: string) {
  return resolveWorkspaceForUser(userId, await getRequestedWorkspaceId());
}

/** `null` — instead of a crash — while the workspace tables are still missing. */
export async function tryGetActiveWorkspaceForUser(userId: string) {
  try {
    return await getActiveWorkspaceForUser(userId);
  } catch (error) {
    if (!isDatabaseSchemaDriftError(error)) throw error;
    return null;
  }
}

/**
 * Wraps a whole handler body, not just the membership lookup: the follow-up
 * reads (`workspaces`, `payout_accounts`, `ownerWorkspaceId`, …) ship in the
 * same migration and drift the same way, so catching only the first query would
 * just move the 500 one line down.
 */
export async function withWorkspaceSchemaFallback<T, F = T>(
  scope: string,
  run: () => Promise<T>,
  fallback: () => F | Promise<F>,
): Promise<T | F> {
  try {
    return await run();
  } catch (error) {
    if (!isDatabaseSchemaDriftError(error)) throw error;
    console.warn(`[${scope}] workspace schema unavailable; serving the legacy/degraded path`);
    return await fallback();
  }
}

/**
 * Default fallback for the revenue-era endpoints. Promotion, subscription and
 * B2B insight data has no pre-workspace equivalent to fall back to, so the only
 * honest answer is that the feature is not deployed yet — as a 503 the client
 * shows as a notice, never as a broken page.
 */
export function workspaceSchemaPendingResponse() {
  return NextResponse.json(
    { ok: false, code: WORKSPACE_SCHEMA_PENDING_CODE, message: WORKSPACE_SCHEMA_PENDING_MESSAGE },
    { status: 503, headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" } },
  );
}

export async function setActiveWorkspaceCookie(workspaceId: string) {
  const store = await cookies();
  store.set(ACTIVE_WORKSPACE_COOKIE, workspaceId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ACTIVE_WORKSPACE_MAX_AGE,
  });
}

export async function clearActiveWorkspaceCookie() {
  const store = await cookies();
  store.delete(ACTIVE_WORKSPACE_COOKIE);
}
