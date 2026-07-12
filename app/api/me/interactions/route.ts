import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { listUserInteractions } from "@/lib/data/interactions";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ saved: [], supported: [], following: [], voted: [], reminders: [], loggedIn: false });
  }

  const grouped = await listUserInteractions(userId);

  const reminderRows = await prisma.adminRecord.findMany({
    where: { entity: "launchReminders", data: { path: ["userId"], equals: userId } },
    select: { data: true },
  });
  const reminders = reminderRows
    .map((r) => r.data as { launchKey?: string; userId?: string; createdAt?: string })
    .map((d) => ({ launchKey: d.launchKey ?? "—", createdAt: d.createdAt ?? "" }));

  return NextResponse.json({
    saved: grouped.save,
    supported: grouped.support,
    following: grouped.follow,
    voted: grouped.vote,
    reminders,
    loggedIn: true,
  });
}
