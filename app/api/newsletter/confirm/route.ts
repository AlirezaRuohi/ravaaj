import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { isNewsletterConfirmationExpired, newsletterTokenMatches } from "@/lib/communications/newsletter";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const id = url.searchParams.get("id") || "";
  const token = url.searchParams.get("token") || "";
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");
  const row = await prisma.adminRecord.findFirst({ where: { entity: "newsletter", recordId: id } });
  const data = (row?.data ?? {}) as { confirmTokenHash?: string; confirmExpiresAt?: string; [key: string]: unknown };
  if (!row || !token || !data.confirmTokenHash || isNewsletterConfirmationExpired(data.confirmExpiresAt) || !newsletterTokenMatches(token, data.confirmTokenHash)) {
    return NextResponse.redirect(`${siteUrl}/?newsletter=invalid`);
  }
  await prisma.adminRecord.update({
    where: { id: row.id },
    data: { status: "active", data: { ...data, status: "active", confirmTokenHash: null, confirmExpiresAt: null, confirmedAt: new Date().toISOString() } },
  });
  return NextResponse.redirect(`${siteUrl}/?newsletter=confirmed`);
}
