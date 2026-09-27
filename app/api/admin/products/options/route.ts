import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

function normalize(value: string) {
  return value
    .replace(/[ي]/g, "ی")
    .replace(/[ك]/g, "ک")
    .replace(/‌/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  if (!hasPermission(session, "products.view")) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  const url = new URL(request.url);
  const q = normalize(url.searchParams.get("q") || "").slice(0, 100);
  const rawPage = Number(url.searchParams.get("page") || 1);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const rawPageSize = Number(url.searchParams.get("pageSize") || 12);
  const pageSize = Number.isInteger(rawPageSize)
    ? Math.min(25, Math.max(5, rawPageSize))
    : 12;
  const excludeId = (url.searchParams.get("excludeId") || "").trim();
  const selected = (url.searchParams.get("selected") || "")
    .split(",")
    .map((value) => decodeURIComponent(value).trim())
    .filter(Boolean)
    .slice(0, 30);

  const where = {
    ...(excludeId ? { NOT: { id: excludeId } } : {}),
    ...(q
      ? {
          OR: [
            { title: { contains: q, mode: "insensitive" as const } },
            { slug: { contains: q, mode: "insensitive" as const } },
            { category: { contains: q, mode: "insensitive" as const } },
            { tagline: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [rows, total, selectedRows] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        slug: true,
        title: true,
        tagline: true,
        category: true,
        coverImage: true,
        metadata: true,
      },
    }),
    prisma.product.count({ where }),
    selected.length
      ? prisma.product.findMany({
          where: {
            ...(excludeId ? { NOT: { id: excludeId } } : {}),
            OR: [{ id: { in: selected } }, { slug: { in: selected } }],
          },
          select: {
            id: true,
            slug: true,
            title: true,
            tagline: true,
            category: true,
            coverImage: true,
            metadata: true,
          },
        })
      : Promise.resolve([]),
  ]);

  const merged = [...selectedRows, ...rows].filter(
    (row, index, all) => all.findIndex((candidate) => candidate.id === row.id) === index,
  );
  return NextResponse.json({
    data: merged.map((row) => {
      const metadata =
        row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata)
          ? (row.metadata as Record<string, unknown>)
          : {};
      return {
        id: row.id,
        slug: row.slug,
        title: row.title,
        tagline: row.tagline ?? "",
        category: row.category ?? "",
        coverImage: row.coverImage ?? "",
        iconImage:
          typeof metadata.iconImage === "string"
            ? metadata.iconImage
            : typeof metadata.icon === "string"
              ? metadata.icon
              : "",
      };
    }),
    total,
    page,
    pageSize,
    hasMore: page * pageSize < total,
  });
}
