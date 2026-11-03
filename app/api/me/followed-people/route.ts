import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { isPublicCreatorProfileReadable } from "@/lib/public-profiles/publication-policy";
import { normalizePublicAvatarRef } from "@/lib/public-profiles/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ loggedIn: false, items: [] }, {
      status: 401,
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  const rows = await prisma.workspaceFollower.findMany({
    where: {
      userId,
      workspace: { is: { type: "personal", status: "active" } },
    },
    select: {
      createdAt: true,
      workspace: {
        select: {
          createdBy: {
            select: {
              id: true,
              username: true,
              name: true,
              avatar: true,
              status: true,
              mergedIntoUserId: true,
              publicProfile: {
                select: {
                  displayName: true,
                  avatarRef: true,
                  followAccountIdentity: true,
                  headline: true,
                  bio: true,
                  visibility: true,
                },
              },
            },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 300,
  });

  const seen = new Set<string>();
  const items = rows.flatMap((row) => {
    const owner = row.workspace.createdBy;
    const profile = owner?.publicProfile;
    if (!owner?.username || owner.status !== "active" || owner.mergedIntoUserId || !profile || owner.id === userId) return [];
    if (!isPublicCreatorProfileReadable({ ...profile, accountName: owner.name })) return [];
    if (seen.has(owner.username)) return [];
    seen.add(owner.username);
    return [{
      username: owner.username,
      displayName: profile.followAccountIdentity
        ? owner.name?.trim() || "سازنده رواج"
        : profile.displayName?.trim() || "سازنده رواج",
      avatarRef: normalizePublicAvatarRef(profile.avatarRef)
        ?? (profile.followAccountIdentity ? normalizePublicAvatarRef(owner.avatar) : null),
      headline: profile.headline?.trim() || null,
      visibility: profile.visibility,
      followedAt: row.createdAt.toISOString(),
    }];
  });

  return NextResponse.json({ loggedIn: true, items }, {
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}
