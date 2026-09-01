import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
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

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const workspace = await getPublicMakerIdentity(slug);
  if (!workspace) return json({ message: "سازنده پیدا نشد." }, 404);
  const userId = await getSessionUserId();
  const [row, count] = await Promise.all([
    userId
      ? prisma.workspaceFollower.findUnique({
          where: { workspaceId_userId: { workspaceId: workspace.id, userId } },
          select: { id: true },
        })
      : null,
    prisma.workspaceFollower.count({ where: { workspaceId: workspace.id } }),
  ]);
  return json({ active: Boolean(row), count, loggedIn: Boolean(userId) });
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
  if (typeof desiredActive !== "boolean") return json({ message: "وضعیت دنبال‌کردن معتبر نیست." }, 400);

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
    const change = desiredActive
      ? await tx.workspaceFollower.createMany({
          data: [{ workspaceId: workspace.id, userId }],
          skipDuplicates: true,
        })
      : await tx.workspaceFollower.deleteMany({
          where: { workspaceId: workspace.id, userId },
        });
    const count = await tx.workspaceFollower.count({ where: { workspaceId: workspace.id } });
    return { active: desiredActive, count, changed: change.count === 1 };
  });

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

  return json({ ok: true, active: result.active, count: result.count });
}
