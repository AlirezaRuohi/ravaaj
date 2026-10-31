import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { isNewsletterConfirmationExpired, newsletterTokenMatches } from "@/lib/communications/newsletter";
import { getPublicSiteUrl } from "@/lib/site-url";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const id = url.searchParams.get("id") || "";
  const token = url.searchParams.get("token") || "";
  const siteUrl = getPublicSiteUrl();
  const row = await prisma.newsletterSubscriber.findUnique({ where: { id } });
  if (
    !row ||
    !token ||
    !row.confirmTokenHash ||
    isNewsletterConfirmationExpired(row.confirmExpiresAt?.toISOString()) ||
    !newsletterTokenMatches(token, row.confirmTokenHash)
  ) {
    return NextResponse.redirect(`${siteUrl}/?newsletter=invalid`);
  }
  await prisma.newsletterSubscriber.update({
    where: { id: row.id },
    data: {
      status: "active",
      confirmTokenHash: null,
      confirmExpiresAt: null,
      confirmedAt: new Date(),
      unsubscribedAt: null,
    },
  });
  return NextResponse.redirect(`${siteUrl}/?newsletter=confirmed`);
}
