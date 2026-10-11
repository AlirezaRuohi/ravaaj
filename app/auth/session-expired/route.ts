import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getSessionUserId, USER_SESSION_COOKIE } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const store = await cookies();
  const hadSession = store.has(USER_SESSION_COOKIE);
  const userId = hadSession ? await getSessionUserId() : null;

  if (userId) {
    return NextResponse.redirect(new URL("/me", request.url), 303);
  }

  const destination = new URL("/", request.url);
  if (hadSession) destination.searchParams.set("session", "expired");

  const response = NextResponse.redirect(destination, 303);
  response.cookies.delete(USER_SESSION_COOKIE);
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  return response;
}
