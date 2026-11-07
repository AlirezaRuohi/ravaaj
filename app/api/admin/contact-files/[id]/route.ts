import { NextResponse } from "next/server";
import { get } from "@vercel/blob";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { requirePrivateBlobCommandOptions } from "@/lib/media/blob-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Contact attachments are held in the original contact-message record so a
// preview deployment does not migrate or change a shared production database.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await getAdminSession();
  if (!admin || !hasPermission(admin, ["messages.view_sensitive", "tickets.manage"])) {
    return NextResponse.json({ message: "دسترسی مجاز نیست." }, { status: 403 });
  }
  const { id } = await params;
  if (!/^CT-\d{10,15}-[A-F0-9]{6}$/.test(id)) {
    return NextResponse.json({ message: "درخواست معتبر نیست." }, { status: 400 });
  }
  const contact = await prisma.contactMessage.findUnique({ where: { id }, select: { message: true } });
  if (!contact) return NextResponse.json({ message: "فایل پیدا نشد." }, { status: 404 });
  const marker = contact.message.match(/\[contact-attachment-v1\|([^|\]]+)\|([A-Za-z0-9_-]+)\|([^|\]]+)\|(\d+)\]/);
  if (!marker) return NextResponse.json({ message: "فایل پیدا نشد." }, { status: 404 });
  const [, pathname, encodedName, contentType] = marker;
  if (!pathname.startsWith(`contact-attachments/${id}/`)) {
    return NextResponse.json({ message: "ارجاع فایل معتبر نیست." }, { status: 400 });
  }
  const fileName = Buffer.from(encodedName, "base64url").toString("utf8")
    .replace(/["\\\r\n\u0000-\u001f]/g, "").slice(0, 120) || "attachment";
  const result = await get(pathname, { access: "private", ...requirePrivateBlobCommandOptions() });
  if (!result || result.statusCode !== 200 || !result.stream) {
    return NextResponse.json({ message: "فایل پیدا نشد." }, { status: 404 });
  }
  return new NextResponse(result.stream, {
    headers: {
      "Content-Type": ["image/png", "image/jpeg", "image/webp", "application/pdf"].includes(contentType) ? contentType : "application/octet-stream",
      "Content-Disposition": `attachment; filename="contact-attachment"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
