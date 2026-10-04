import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { resolvePersonalUserPlusBadge } from "@/lib/public-profiles/plus-badge";

export const dynamic = "force-dynamic";

function privateNoStore(data: unknown) {
  return NextResponse.json(data, {
    headers: {
      "Cache-Control": "private, no-store, max-age=0, must-revalidate",
      Pragma: "no-cache",
    },
  });
}

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return privateNoStore({ user: null });

  const [user, plusBadge] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        name: true,
        avatar: true,
      },
    }),
    resolvePersonalUserPlusBadge(userId),
  ]);

  if (!user) return privateNoStore({ user: null });

  return privateNoStore({
    user: {
      name: user.name,
      avatar: user.avatar,
      plusBadge,
    },
  });
}
