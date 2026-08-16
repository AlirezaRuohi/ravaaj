import { cookies } from "next/headers";
import { resolveWorkspaceForUser } from "@/lib/workspaces/service";

export const ACTIVE_WORKSPACE_COOKIE = "ravaj_workspace";
const ACTIVE_WORKSPACE_MAX_AGE = 60 * 60 * 24 * 365;

export async function getRequestedWorkspaceId() {
  const store = await cookies();
  return store.get(ACTIVE_WORKSPACE_COOKIE)?.value?.trim() || null;
}

export async function getActiveWorkspaceForUser(userId: string) {
  return resolveWorkspaceForUser(userId, await getRequestedWorkspaceId());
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
