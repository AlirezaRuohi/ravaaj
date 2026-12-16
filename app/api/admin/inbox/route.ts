import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { prisma } from "@/lib/db/prisma";
import { adminPaginationMeta, parseAdminListQuery } from "@/lib/admin/list-query";
import {
  contactMessageExcerpt,
  normalizeContactMessageStatusFilter,
  parseIsoDateOnly,
  tehranDayBounds,
} from "@/lib/admin/contact-inbox";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import type { Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

function json(body: unknown, init?: ResponseInit) {
  return NextResponse.json(body, { ...init, headers: { "Cache-Control": "private, no-store", ...init?.headers } });
}

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) return json({ error: "ابتدا وارد پنل مدیریت شو." }, { status: 401 });
  if (!hasPermission(session, ["inbox.view", "tickets.manage"])) {
    return json({ error: "دسترسی به صندوق پیام‌ها را نداری." }, { status: 403 });
  }

  const limited = await consumeRateLimit({
    namespace: "admin-inbox-list",
    identifier: session.adminId,
    limit: 120,
    windowSeconds: 600,
  });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);

  const url = new URL(request.url);
  const query = parseAdminListQuery(url.searchParams, {
    defaultPageSize: 20,
    allowedSorts: ["newest", "oldest"],
    defaultSort: "newest",
  });
  const status = normalizeContactMessageStatusFilter(url.searchParams.get("status"));
  const from = parseIsoDateOnly(url.searchParams.get("from"));
  const to = parseIsoDateOnly(url.searchParams.get("to"));

  const where: Prisma.ContactMessageWhereInput = {};
  if (status) where.status = status;
  if (query.q) {
    where.OR = [
      { name: { contains: query.q, mode: "insensitive" } },
      { contact: { contains: query.q, mode: "insensitive" } },
      { subject: { contains: query.q, mode: "insensitive" } },
      { message: { contains: query.q, mode: "insensitive" } },
    ];
  }
  const createdAt: Prisma.DateTimeFilter = {};
  const fromBounds = from ? tehranDayBounds(from) : null;
  const toBounds = to ? tehranDayBounds(to) : null;
  if (fromBounds) createdAt.gte = fromBounds.start;
  if (toBounds) createdAt.lt = toBounds.end;
  if (Object.keys(createdAt).length) where.createdAt = createdAt;

  const orderBy: Prisma.ContactMessageOrderByWithRelationInput[] = query.sort === "oldest"
    ? [{ createdAt: "asc" }, { id: "asc" }]
    : [{ createdAt: "desc" }, { id: "desc" }];

  try {
    const [rows, total, statusGroups, newCount, allCount] = await Promise.all([
      prisma.contactMessage.findMany({
        where,
        orderBy,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        select: {
          id: true,
          name: true,
          contact: true,
          subject: true,
          message: true,
          status: true,
          riskLevel: true,
          createdAt: true,
          updatedAt: true,
          _count: { select: { replies: true, notes: true } },
        },
      }),
      prisma.contactMessage.count({ where }),
      prisma.contactMessage.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.contactMessage.count({ where: { status: "new" } }),
      prisma.contactMessage.count(),
    ]);

    const counts: Record<string, number> = {};
    for (const group of statusGroups) counts[group.status] = group._count._all;

    return json({
      items: rows.map((row) => ({
        id: row.id,
        name: row.name,
        contact: row.contact,
        subject: row.subject,
        excerpt: contactMessageExcerpt(row.message),
        status: row.status,
        riskLevel: row.riskLevel,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
        replyCount: row._count.replies,
        noteCount: row._count.notes,
      })),
      meta: { ...adminPaginationMeta(total, query.page, query.pageSize), sort: query.sort },
      counts: { byStatus: counts, new: newCount, total: allCount },
      filters: { q: query.q, status, from: from ?? "", to: to ?? "", sort: query.sort },
    });
  } catch (error) {
    console.error("[admin-inbox] list failed", error instanceof Error ? error.message : "unknown");
    return json({ error: "دریافت صندوق پیام‌ها ناموفق بود." }, { status: 500 });
  }
}
