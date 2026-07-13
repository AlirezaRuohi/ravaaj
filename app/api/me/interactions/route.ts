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

  const reminderRows = await prisma.launchReminder.findMany({
    where: { userId },
    select: { launchKey: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });
  const reminders = reminderRows.map((row) => ({
    launchKey: row.launchKey,
    createdAt: row.createdAt.toISOString(),
  }));

  return NextResponse.json({
    saved: grouped.save,
    supported: grouped.support,
    following: grouped.follow,
    voted: grouped.vote,
    reminders,
    loggedIn: true,
  });
}
