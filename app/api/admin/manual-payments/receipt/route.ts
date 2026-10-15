import { get } from "@vercel/blob";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { privateBlobCommandOptions } from "@/lib/media/blob-config";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const admin = await getAdminSession();
  if (!admin || !hasPermission(admin, "payments.update")) return new Response("Forbidden", { status: 403 });
  const paymentId = new URL(request.url).searchParams.get("paymentId") ?? "";
  if (paymentId.length < 3 || paymentId.length > 120) return new Response("Invalid", { status: 400 });
  const payment = await prisma.payment.findUnique({ where: { id: paymentId },
    select: { method: true, metadata: true } });
  const meta = payment?.metadata && typeof payment.metadata === "object" && !Array.isArray(payment.metadata)
    ? payment.metadata as Record<string, unknown> : {};
  if (payment?.method !== "manual_card_to_card" || meta.phase71 !== true ||
      typeof meta.receiptPath !== "string" || !meta.receiptPath.startsWith("phase71/receipts/"))
    return new Response("Not found", { status: 404 });
  const options = privateBlobCommandOptions();
  if (!options) return new Response("Storage unavailable", { status: 503 });
  const blob = await get(meta.receiptPath, { access: "private", ...options, useCache: false });
  if (!blob || blob.statusCode !== 200) return new Response("Not found", { status: 404 });
  return new Response(blob.stream, {
    headers: { "Content-Type": typeof meta.receiptMime === "string" ? meta.receiptMime : "application/octet-stream",
      "Content-Disposition": 'attachment; filename="receipt"',
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store" },
  });
}
