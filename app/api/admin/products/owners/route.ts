import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  if (!hasPermission(session, "products.view")) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") || "")
    .replace(/[ي]/g, "ی")
    .replace(/[ك]/g, "ک")
    .replace(/‌/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
  const selectedId = (url.searchParams.get("selectedId") || "").trim();
  const page = Math.max(1, Number(url.searchParams.get("page") || 1));
  const pageSize = Math.min(25, Math.max(5, Number(url.searchParams.get("pageSize") || 12)));
  const where = q
    ? {
        OR: [
          { name: { contains: q, mode: "insensitive" as const } },
          { username: { contains: q, mode: "insensitive" as const } },
          { phone: { contains: q, mode: "insensitive" as const } },
          { email: { contains: q, mode: "insensitive" as const } },
        ],
      }
    : {};

  const [rows, total, selected] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: { id: true, name: true, username: true, phone: true, email: true, city: true },
    }),
    prisma.user.count({ where }),
    selectedId
      ? prisma.user.findUnique({
          where: { id: selectedId },
          select: { id: true, name: true, username: true, phone: true, email: true, city: true },
        })
      : Promise.resolve(null),
  ]);

  const merged = [selected, ...rows]
    .filter((row): row is NonNullable<typeof row> => Boolean(row))
    .filter((row, index, all) => all.findIndex((candidate) => candidate.id === row.id) === index);

  return NextResponse.json({
    data: merged.map((user) => ({
      id: user.id,
      label: user.name || user.username || user.phone || user.email || user.id,
      name: user.name,
      username: user.username,
      phone: user.phone,
      email: user.email,
      city: user.city,
    })),
    total,
    page,
    pageSize,
    hasMore: page * pageSize < total,
  });
}
