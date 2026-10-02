import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { publicUser } from "@/lib/auth/user-payload";
import { prisma } from "@/lib/db/prisma";
import { resolveWorkspacePlusBadges } from "@/lib/public-profiles/plus-badge";

export const dynamic = "force-dynamic";

function privateNoStore(data: unknown) {
  return NextResponse.json(data, {
    headers: {
      "Cache-Control": "private, no-store, max-age=0, must-revalidate",
      Pragma: "no-cache",
    },
  });
}

async function personalPlusBadge(userId: string) {
  try {
    const membership = await prisma.workspaceMember.findFirst({
      where: {
        userId,
        status: "active",
        workspace: { type: "personal", status: "active" },
      },
      select: { workspaceId: true },
    });
    if (!membership) return false;
    const badges = await resolveWorkspacePlusBadges([membership.workspaceId]);
    return badges.get(membership.workspaceId) === true;
  } catch (error) {
    console.error("[auth:me] personal Plus badge unavailable; failing closed", error);
    return false;
  }
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return privateNoStore({ user: null });
  const plusBadge = await personalPlusBadge(user.id);
  return privateNoStore({ user: { ...publicUser(user), plusBadge } });
}
