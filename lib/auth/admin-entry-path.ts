const DEVELOPMENT_ADMIN_LOGIN_PATH = "/control-room/access";

export const INTERNAL_ADMIN_LOGIN_PAGE = "/system/admin-entry";
export const INTERNAL_ADMIN_LOGIN_API = "/api/system/admin-session";
export const LEGACY_ADMIN_LOGIN_PAGE = "/admin/login";
export const LEGACY_ADMIN_LOGIN_API = "/api/admin/auth/login";

const ADMIN_LOGIN_PATH_PATTERN = /^(\/[a-z0-9][a-z0-9-]{1,62}){2,4}$/;
const RESERVED_FIRST_SEGMENTS = new Set(["admin", "api", "auth", "_next", "system"]);

/**
 * The public admin entrypoint is deployment-configured and is only an extra
 * discovery barrier. MFA, rate limits and the server-side session guard remain
 * the authoritative security controls.
 */
export function resolveAdminLoginPath(configured = process.env.ADMIN_LOGIN_PATH) {
  const candidate = configured?.trim().replace(/\/+$/, "") ?? "";
  const firstSegment = candidate.split("/").filter(Boolean)[0];

  if (
    !ADMIN_LOGIN_PATH_PATTERN.test(candidate) ||
    !firstSegment ||
    RESERVED_FIRST_SEGMENTS.has(firstSegment)
  ) {
    return DEVELOPMENT_ADMIN_LOGIN_PATH;
  }

  return candidate;
}

export function adminLoginPath() {
  return resolveAdminLoginPath();
}

export function adminLoginEndpointPath() {
  return `${adminLoginPath()}/session`;
}

