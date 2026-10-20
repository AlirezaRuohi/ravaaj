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

  const canViewSensitiveUsers = hasPermission(session, "users.view");
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") || "")
    .replace(/[ي]/g, "ی")
    .replace(/[ك]/g, "ک")
    .replace(/‌/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
  const selectedId = (url.searchParams.get("selectedId") || "").trim();
  const rawPage = Number(url.searchParams.get("page") || 1);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const rawPageSize = Number(url.searchParams.get("pageSize") || 12);
  const pageSize = Number.isInteger(rawPageSize)
    ? Math.min(25, Math.max(5, rawPageSize))
    : 12;
  const where = q
    ? {
        OR: [
          { name: { contains: q, mode: "insensitive" as const } },
          { username: { contains: q, mode: "insensitive" as const } },
          ...(canViewSensitiveUsers
            ? [
                { phone: { contains: q, mode: "insensitive" as const } },
                { email: { contains: q, mode: "insensitive" as const } },
              ]
            : []),
        ],
      }
    : {};

  const [rows, total, selected] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: { id: true, name: true, username: true, phone: true, email: true, city: true, avatar: true },
    }),
    prisma.user.count({ where }),
    selectedId
      ? prisma.user.findUnique({
          where: { id: selectedId },
          select: { id: true, name: true, username: true, phone: true, email: true, city: true, avatar: true },
        })
      : Promise.resolve(null),
  ]);

  const merged = [selected, ...rows]
    .filter((row): row is NonNullable<typeof row> => Boolean(row))
    .filter((row, index, all) => all.findIndex((candidate) => candidate.id === row.id) === index);

  const profiles = merged.length ? await prisma.adminRecord.findMany({ where: { entity: "userAdminProfiles", recordId: { in: merged.map((row) => row.id) } }, select: { recordId: true, data: true } }) : [];
  const profileMap = new Map(profiles.map((entry) => [entry.recordId, entry.data && typeof entry.data === "object" && !Array.isArray(entry.data) ? entry.data as Record<string, unknown> : {}]));

  return NextResponse.json({
    data: merged.map((user) => ({
      id: user.id,
      label:
        user.name ||
        user.username ||
        (canViewSensitiveUsers ? user.phone || user.email : null) ||
        user.id,
      name: user.name,
      username: user.username,
      phone: canViewSensitiveUsers ? user.phone : null,
      email: canViewSensitiveUsers ? user.email : null,
      city: user.city,
      avatar: user.avatar,
      provisionedByAdmin: profileMap.get(user.id)?.provisionedByAdmin === true,
      claimStatus: String(profileMap.get(user.id)?.claimStatus ?? ""),
    })),
    total,
    page,
    pageSize,
    hasMore: page * pageSize < total,
  });
}
