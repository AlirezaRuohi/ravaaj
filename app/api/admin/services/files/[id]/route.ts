import { NextResponse } from "next/server";
import { get } from "@vercel/blob";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { requirePrivateBlobCommandOptions } from "@/lib/media/blob-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await getAdminSession();
  if (!admin || !hasPermission(admin, ["services.view", "services.manage"])) {
    return NextResponse.json({ message: "دسترسی مجاز نیست." }, { status: 403 });
  }
  const { id } = await params;
  if (!/^SV-\d{13}-[A-F0-9]{6}$/.test(id)) return NextResponse.json({ message: "شناسه معتبر نیست." }, { status: 400 });
  const data = await prisma.serviceRequest.findUnique({
    where: { id },
    select: { attachmentPath: true, attachmentName: true, attachmentMime: true },
  });
  if (!data?.attachmentPath || !data.attachmentPath.startsWith("service-attachments/" + id + "/")) {
    return NextResponse.json({ message: "فایلی پیدا نشد." }, { status: 404 });
  }
  const result = await get(data.attachmentPath, { access: "private", ...requirePrivateBlobCommandOptions() });
  if (!result || result.statusCode !== 200 || !result.stream) return NextResponse.json({ message: "فایلی پیدا نشد." }, { status: 404 });
  const safeName = (data.attachmentName || "attachment").replace(/["\\\r\n\u0000-\u001f]/g, "").slice(0, 120);
  const allowed = ["application/pdf", "image/png", "image/jpeg", "image/webp"];
  return new NextResponse(result.stream, {
    headers: {
      "Content-Type": allowed.includes(data.attachmentMime || "") ? data.attachmentMime! : "application/octet-stream",
      "Content-Disposition": "attachment; filename=\"service-file\"; filename*=UTF-8''" + encodeURIComponent(safeName),
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
