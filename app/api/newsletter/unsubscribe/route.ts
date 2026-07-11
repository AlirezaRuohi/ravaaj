import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { newsletterTokenMatches } from "@/lib/communications/newsletter";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const id = url.searchParams.get("id") || "";
  const token = url.searchParams.get("token") || "";
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");
  const row = await prisma.adminRecord.findFirst({ where: { entity: "newsletter", recordId: id } });
  const data = (row?.data ?? {}) as { unsubscribeTokenHash?: string; [key: string]: unknown };
  if (!row || !token || !data.unsubscribeTokenHash || !newsletterTokenMatches(token, data.unsubscribeTokenHash)) {
    return NextResponse.redirect(`${siteUrl}/?newsletter=invalid`);
  }
  await prisma.adminRecord.update({
    where: { id: row.id },
    data: { status: "unsubscribed", data: { ...data, status: "unsubscribed", unsubscribedAt: new Date().toISOString() } },
  });
  return NextResponse.redirect(`${siteUrl}/?newsletter=unsubscribed`);
}
