type AdminCookieStore = {
  delete: (name: string) => void;
};

const READ_ONLY_COOKIES_ERROR = "Cookies can only be modified in a Server Action or Route Handler";

/**
 * Route handlers can remove invalid admin cookies immediately. Server Components
 * only permit reads; their stale cookie must not prevent the login page from
 * rendering. Redis/session expiry remains authoritative and the next login
 * overwrites the obsolete browser cookie.
 */
export function clearInvalidAdminSessionCookie(store: AdminCookieStore) {
  try {
    store.delete("ravaj_admin_session");
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes(READ_ONLY_COOKIES_ERROR)) {
      return false;
    }
    throw error;
  }
}
