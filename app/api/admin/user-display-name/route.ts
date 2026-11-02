import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { checkSlugAccess } from "@/lib/auth/admin-rbac";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const canSeeUser = ["users", "comments", "tickets", "payments", "products", "needs", "campaigns", "media"]
    .some((slug) => checkSlugAccess(session, slug, "read") === true);
  if (!canSeeUser) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const id = new URL(request.url).searchParams.get("id")?.trim() ?? "";
  if (!id || id.length > 160 || !/^[\w.-]+$/u.test(id)) {
    return NextResponse.json({ error: "INVALID_USER_ID" }, { status: 400 });
  }
  const user = await prisma.user.findUnique({ where: { id }, select: { name: true, username: true } });
  return NextResponse.json(
    { found: Boolean(user), name: user?.name?.trim() || user?.username?.trim() || "" },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
