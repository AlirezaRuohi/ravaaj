import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import {
  DEFAULT_MAKER_FOLLOW_NOTIFICATION_PREFERENCES,
  getMakerFollowNotificationPreferences,
  mergeMakerFollowNotificationPreferences,
  removeMakerFollowNotificationPreferences,
} from "@/lib/account/preferences";
import { prisma } from "@/lib/db/prisma";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { getPublicMakerIdentity } from "@/lib/public-profiles/makers";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";
const MAX_BODY_BYTES = 2 * 1024;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

function isPreferencePatch(value: unknown) {
  return value === undefined || (!!value && typeof value === "object" && !Array.isArray(value));
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const workspace = await getPublicMakerIdentity(slug);
  if (!workspace) return json({ message: "سازنده پیدا نشد." }, 404);
  const userId = await getSessionUserId();
  const [row, count, user] = await Promise.all([
    userId
      ? prisma.workspaceFollower.findUnique({
          where: { workspaceId_userId: { workspaceId: workspace.id, userId } },
          select: { id: true },
        })
      : null,
    prisma.workspaceFollower.count({ where: { workspaceId: workspace.id } }),
    userId
      ? prisma.user.findUnique({ where: { id: userId }, select: { notificationSettings: true } })
      : null,
  ]);
  return json({
    active: Boolean(row),
    count,
    loggedIn: Boolean(userId),
    preferences: row && user
      ? getMakerFollowNotificationPreferences(user.notificationSettings, workspace.id)
      : DEFAULT_MAKER_FOLLOW_NOTIFICATION_PREFERENCES,
  });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!isSameOriginMutation(request)) return json({ message: "Origin درخواست معتبر نیست." }, 403);
  const userId = await getSessionUserId();
  if (!userId) return json({ message: "برای دنبال‌کردن ابتدا وارد شو." }, 401);

  const limit = await consumeRateLimit({ namespace: "maker-follow", identifier: userId, limit: 40, windowSeconds: 10 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const bodyResult = await readBoundedJsonObject(request, MAX_BODY_BYTES);
  if (!bodyResult.ok) return json({ message: bodyResult.message }, bodyResult.status);
  const desiredActive = bodyResult.value.active;
  const preferencePatch = bodyResult.value.preferences;
  if (typeof desiredActive !== "boolean") return json({ message: "وضعیت دنبال‌کردن معتبر نیست." }, 400);
  if (!isPreferencePatch(preferencePatch)) return json({ message: "تنظیمات اعلان معتبر نیست." }, 400);

  const { slug } = await params;
  const workspace = await getPublicMakerIdentity(slug);
  if (!workspace) return json({ message: "سازنده پیدا نشد." }, 404);

  if (desiredActive) {
    const owns = await prisma.workspaceMember.findFirst({
      where: { workspaceId: workspace.id, userId, status: "active" },
      select: { id: true },
    });
    if (owns) return json({ message: "حساب خودت را نمی‌توانی دنبال کنی." }, 409);
  }

  const result = await prisma.$transaction(async (tx) => {
    const currentUser = await tx.user.findUnique({
      where: { id: userId },
      select: { notificationSettings: true },
    });
    if (!currentUser) throw new Error("FOLLOW_USER_NOT_FOUND");

    const change = desiredActive
      ? await tx.workspaceFollower.createMany({
          data: [{ workspaceId: workspace.id, userId }],
          skipDuplicates: true,
        })
      : await tx.workspaceFollower.deleteMany({
          where: { workspaceId: workspace.id, userId },
        });

    const nextSettings = desiredActive
      ? mergeMakerFollowNotificationPreferences(currentUser.notificationSettings, workspace.id, preferencePatch)
      : removeMakerFollowNotificationPreferences(currentUser.notificationSettings, workspace.id);

    await tx.user.update({
      where: { id: userId },
      data: { notificationSettings: nextSettings as Prisma.InputJsonValue },
    });

    const count = await tx.workspaceFollower.count({ where: { workspaceId: workspace.id } });
    return {
      active: desiredActive,
      count,
      changed: change.count === 1,
      preferences: desiredActive
        ? getMakerFollowNotificationPreferences(nextSettings, workspace.id)
        : DEFAULT_MAKER_FOLLOW_NOTIFICATION_PREFERENCES,
    };
  }).catch((error) => {
    if (error instanceof Error && error.message === "FOLLOW_USER_NOT_FOUND") return null;
    throw error;
  });

  if (!result) return json({ message: "حساب کاربری پیدا نشد. دوباره وارد شو." }, 404);

  // Analytics is intentionally best-effort and outside the state transaction:
  // telemetry must never roll back a successful follow/unfollow mutation.
  if (result.changed) {
    await prisma.analyticsEvent.create({
      data: {
        workspaceId: workspace.id,
        actorUserId: userId,
        eventType: desiredActive ? "CREATOR_FOLLOW" : "CREATOR_UNFOLLOW",
        entityType: "workspace",
        entityId: workspace.id,
        entitySlug: workspace.slug,
        source: "maker_profile",
      },
    }).catch((error) => {
      console.error("Maker follow analytics failed", {
        workspaceId: workspace.id,
        userId,
        error: error instanceof Error ? error.message : String(error),
      });
    });
  }

  return json({
    ok: true,
    active: result.active,
    count: result.count,
    preferences: result.preferences,
  });
}
