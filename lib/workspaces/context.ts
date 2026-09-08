import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { resolveWorkspaceForUser } from "@/lib/workspaces/service";

/**
 * Legacy cookie name kept only so old browser state can be cleared safely.
 * Acting-as/workspace switching is retired: request cookies never select the
 * authorization or ownership context anymore.
 */
export const ACTIVE_WORKSPACE_COOKIE = "ravaj_workspace";

export const WORKSPACE_SCHEMA_PENDING_CODE = "WORKSPACE_SCHEMA_PENDING";
export const WORKSPACE_SCHEMA_PENDING_MESSAGE = "اطلاعات فضای کاری هنوز با نسخه جدید این بخش هماهنگ نشده است. کمی بعد دوباره تلاش کن؛ اگر مشکل ادامه داشت، به پشتیبانی اطلاع بده.";

export async function getRequestedWorkspaceId() {
  return null;
}

export async function getActiveWorkspaceForUser(userId: string) {
  return resolveWorkspaceForUser(userId, null);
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

export function workspaceSchemaPendingResponse() {
  return NextResponse.json(
    { ok: false, code: WORKSPACE_SCHEMA_PENDING_CODE, message: WORKSPACE_SCHEMA_PENDING_MESSAGE },
    { status: 503, headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" } },
  );
}

/**
 * Compatibility shim for old callers. It deliberately clears legacy acting
 * identity state instead of persisting a selected workspace.
 */
export async function setActiveWorkspaceCookie(workspaceId: string) {
  void workspaceId;
  const store = await cookies();
  store.delete(ACTIVE_WORKSPACE_COOKIE);
}

export async function clearActiveWorkspaceCookie() {
  const store = await cookies();
  store.delete(ACTIVE_WORKSPACE_COOKIE);
}
