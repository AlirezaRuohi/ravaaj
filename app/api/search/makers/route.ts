import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { MAX_PUBLIC_SEARCH_QUERY_LENGTH } from "@/lib/search/normalization";
import { resolveWorkspacePlusBadges } from "@/lib/public-profiles/plus-badge";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const search = new URL(request.url).searchParams;
  const q = (search.get("q") ?? "").trim().slice(0, MAX_PUBLIC_SEARCH_QUERY_LENGTH);
  if (q.length < 2) return NextResponse.json({ ok: true, items: [] });

  try {
    const rows = await prisma.workspace.findMany({
      where: {
        status: "active",
        AND: [
          {
            OR: [
              { type: "organization" },
              { creatorProfile: { isNot: null } },
              { products: { some: { status: { in: ["approved", "published"] } } } },
              { campaigns: { some: { status: { in: ["approved", "published"] } } } },
            ],
          },
          {
            OR: [
              { displayName: { contains: q, mode: "insensitive" } },
              { slug: { contains: q, mode: "insensitive" } },
              { bio: { contains: q, mode: "insensitive" } },
            ],
          },
        ],
      },
      select: {
        id: true,
        slug: true,
        displayName: true,
        avatar: true,
        type: true,
        bio: true,
        organization: { select: { organizationType: true, industry: true, verificationStatus: true } },
        creatorProfile: { select: { verification: true } },
        _count: {
          select: {
            products: { where: { status: { in: ["approved", "published"] } } },
            needs: { where: { status: { in: ["approved", "published"] }, contentKind: "need" } },
            campaigns: { where: { status: { in: ["approved", "published"] } } },
          },
        },
      },
      orderBy: [{ updatedAt: "desc" }],
      take: 8,
    });

    const plusBadges = await resolveWorkspacePlusBadges(rows.map((row) => row.id));
    const items = rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      displayName: row.displayName,
      avatar: row.avatar,
      type: row.type,
      bio: row.bio,
      organizationType: row.organization?.organizationType ?? null,
      industry: row.organization?.industry ?? null,
      verified: row.organization?.verificationStatus === "verified" || row.creatorProfile?.verification === "verified",
      plusBadge: plusBadges.get(row.id) === true,
      counts: row._count,
    }));

    return NextResponse.json({ ok: true, items });
  } catch (error) {
    // Maker matches are optional enrichment. A pending workspace migration
    // must not turn an otherwise healthy product/need/campaign search into a
    // failed request storm in the browser.
    if (!isDatabaseSchemaDriftError(error)) throw error;
    console.warn("[search:makers] workspace schema unavailable; omitting maker matches");
    return NextResponse.json({
      ok: true,
      items: [],
      degraded: true,
      code: "WORKSPACE_SCHEMA_PENDING",
    });
  }
}
