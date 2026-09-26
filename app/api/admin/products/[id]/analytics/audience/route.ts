import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { parseAnalyticsRange } from "@/lib/product-analytics/reports";
import { productAnalyticsAdminEnabled } from "@/lib/product-analytics/flags";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  if (!hasPermission(session, "view.audience.products") || !hasPermission(session, "users.view")) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  if (!productAnalyticsAdminEnabled()) return NextResponse.json({ error: "PRODUCT_ANALYTICS_ADMIN_DISABLED" }, { status: 503 });
  const url = new URL(request.url);
  const state = url.searchParams.get("state") === "history" ? "history" : "active";
  const page = Math.max(1, Number(url.searchParams.get("page") || 1));
  const pageSize = Math.min(100, Math.max(10, Number(url.searchParams.get("pageSize") || 25)));
  const skip = (page - 1) * pageSize;
  const id = (await params).id;

  if (state === "active") {
    const [items, total] = await Promise.all([
      prisma.entityInteraction.findMany({
        where: { productId: id, entityType: "product" },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip, take: pageSize,
        select: { id: true, type: true, createdAt: true, user: { select: { id: true, name: true, username: true } } },
      }),
      prisma.entityInteraction.count({ where: { productId: id, entityType: "product" } }),
    ]);
    return NextResponse.json({ items, total, page, pageSize, state });
  }

  const range = parseAnalyticsRange(url.searchParams);
  const [items, total] = await Promise.all([
    prisma.productInteractionEvent.findMany({
      where: { productId: id, occurredAt: { gte: range.from, lt: range.to } },
      orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
      skip, take: pageSize,
      select: { id: true, interactionType: true, transition: true, occurredAt: true, acquisitionChannel: true, discoveryPlacement: true, user: { select: { id: true, name: true, username: true } } },
    }),
    prisma.productInteractionEvent.count({ where: { productId: id, occurredAt: { gte: range.from, lt: range.to } } }),
  ]);
  return NextResponse.json({ items, total, page, pageSize, state });
}
