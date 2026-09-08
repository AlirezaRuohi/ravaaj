import type { ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";

function creatorNextPath(pathname: string | null) {
  if (!pathname || !pathname.startsWith("/creator") || pathname.startsWith("//")) return "/me";
  return pathname;
}

// /creator only hosts compatibility/deep form routes. The single user dashboard is /me.
export default async function CreatorLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) {
    const pathname = (await headers()).get("x-pathname");
    redirect(`/auth?next=${encodeURIComponent(creatorNextPath(pathname))}`);
  }
  if (user.passwordCredential?.mustChangePassword) redirect("/auth/password/change");
  return <>{children}</>;
}
