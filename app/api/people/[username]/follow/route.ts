import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { getPublicPersonProfileByUsername } from "@/lib/public-profiles/people";
import { ensurePersonalWorkspaceForUser } from "@/lib/workspaces/service";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ username: string }> };

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}

function usernameFrom(value: string) {
  try {
    const name = decodeURIComponent(value).trim();
    return /^[a-zA-Z0-9_]{3,24}$/.test(name) ? name : null;
  } catch {
    return null;
  }
}

export async function GET(_request: Request, { params }: Context) {
  const username = usernameFrom((await params).username);
  if (!username) return json({ message: "پروفایل پیدا نشد." }, 404);
  const person = await getPublicPersonProfileByUsername(username);
  if (!person) return json({ message: "پروفایل پیدا نشد." }, 404);

  const viewerId = await getSessionUserId();
  const workspace = await prisma.workspace.findFirst({
    where: { createdByUserId: person.userId, type: "personal", status: "active" },
    select: { id: true },
  });
  if (!workspace) return json({ active: false, count: 0, isOwner: viewerId === person.userId, loggedIn: Boolean(viewerId) });

  const [count, relation] = await Promise.all([
    prisma.workspaceFollower.count({ where: { workspaceId: workspace.id } }),
    viewerId
      ? prisma.workspaceFollower.findUnique({
          where: { workspaceId_userId: { workspaceId: workspace.id, userId: viewerId } },
          select: { id: true },
        })
      : null,
  ]);

  return json({ active: Boolean(relation), count, isOwner: viewerId === person.userId, loggedIn: Boolean(viewerId) });
}

export async function POST(request: Request, { params }: Context) {
  if (!isSameOriginMutation(request)) return json({ message: "درخواست معتبر نیست." }, 403);
  const viewerId = await getSessionUserId();
  if (!viewerId) return json({ message: "برای دنبال کردن وارد حساب شو." }, 401);

  const limited = await consumeRateLimit({
    namespace: "person-follow",
    identifier: viewerId,
    limit: 40,
    windowSeconds: 10 * 60,
  });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);

  const parsed = await readBoundedJsonObject(request, 1024);
  if (!parsed.ok) return json({ message: parsed.message }, parsed.status);
  if (typeof parsed.value.active !== "boolean") return json({ message: "وضعیت دنبال کردن نامعتبر است." }, 400);

  const username = usernameFrom((await params).username);
  if (!username) return json({ message: "پروفایل پیدا نشد." }, 404);
  const desiredActive = parsed.value.active;
  const person = desiredActive ? await getPublicPersonProfileByUsername(username) : null;
  if (desiredActive && !person) return json({ message: "این پروفایل برای دنبال کردن در دسترس نیست." }, 404);

  const ownerId = person?.userId ?? (await prisma.user.findFirst({
    where: { username, status: "active", mergedIntoUserId: null },
    select: { id: true },
  }))?.id;
  if (!ownerId) return json({ message: "پروفایل پیدا نشد." }, 404);
  if (ownerId === viewerId) return json({ message: "نمی‌توانی پروفایل خودت را دنبال کنی." }, 409);

  const workspace = desiredActive
    ? await ensurePersonalWorkspaceForUser(ownerId)
    : await prisma.workspace.findFirst({
        where: { createdByUserId: ownerId, type: "personal", status: "active" },
        select: { id: true },
      });
  if (!workspace) return json({ message: "دنبال کردن این پروفایل پیدا نشد." }, 404);

  if (desiredActive) {
    await prisma.workspaceFollower.createMany({
      data: [{ workspaceId: workspace.id, userId: viewerId }],
      skipDuplicates: true,
    });
  } else {
    const existing = await prisma.workspaceFollower.findUnique({
      where: { workspaceId_userId: { workspaceId: workspace.id, userId: viewerId } },
      select: { id: true },
    });
    if (!existing) return json({ message: "این پروفایل در دنبال شده‌ها وجود ندارد." }, 404);
    await prisma.workspaceFollower.delete({
      where: { workspaceId_userId: { workspaceId: workspace.id, userId: viewerId } },
    });
  }

  const count = await prisma.workspaceFollower.count({ where: { workspaceId: workspace.id } });
  return json({ ok: true, active: desiredActive, count });
}
