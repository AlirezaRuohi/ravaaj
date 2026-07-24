import { cookies } from "next/headers";
import RavajHeader from "@/components/layout/Header";
import { getCurrentUser, USER_SESSION_COOKIE } from "@/lib/auth/session";
import { publicUser } from "@/lib/auth/user-payload";
import type { CurrentUser } from "@/lib/hooks/useCurrentUser";

const PUBLIC_HEADER_SESSION_TIMEOUT_MS = 1_500;

async function getPublicHeaderUser(): Promise<CurrentUser | null> {
  const cookieStore = await cookies();
  if (!cookieStore.get(USER_SESSION_COOKIE)?.value) return null;

  const sessionUser = getCurrentUser()
    .then((user) => (user ? publicUser(user) : null))
    .catch(() => null);

  const timeout = new Promise<null>((resolve) => {
    setTimeout(() => resolve(null), PUBLIC_HEADER_SESSION_TIMEOUT_MS);
  });

  return Promise.race([sessionUser, timeout]);
}

export default async function PublicHeader() {
  const initialUser = await getPublicHeaderUser();
  return <RavajHeader initialUser={initialUser} />;
}
