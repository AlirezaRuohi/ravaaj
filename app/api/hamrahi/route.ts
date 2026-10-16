import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { dbListHamrahiPage } from "@/lib/data/campaigns";
import { getEntityStatesForSlugs } from "@/lib/data/interactions";
import { getSessionUserId } from "@/lib/auth/session";
import { readPreviewPublicMirror } from "@/lib/data/preview-public-mirror";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function isMigrationError(error: unknown) {
  const code =
    error && typeof error === "object" && "code" in error
      ? String(error.code)
      : "";
  if (["P2010", "P2021", "P2022"].includes(code)) return true;
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /does not exist|unknown column|undefined column|relation .* does not exist/i.test(message);
}

function errorResponse(error: unknown, requestId: string) {
  const migrationRequired = isMigrationError(error);
  console.error("GET /api/hamrahi failed", {
    requestId,
    migrationRequired,
    error: error instanceof Error ? error.message : String(error),
  });

  return NextResponse.json(
    {
      ok: false,
      code: migrationRequired ? "DATABASE_MIGRATION_REQUIRED" : "HAMRAHI_LIST_FAILED",
      error: migrationRequired
        ? "سرویس همراهی در حال به‌روزرسانی دیتابیس است. لطفاً چند دقیقه دیگر دوباره تلاش کن."
        : "دریافت همراهی‌ها از سرور ناموفق بود.",
      requestId,
    },
    {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}

export async function GET(request: Request) {
  const requestId = randomUUID();

  try {
    const params = new URL(request.url).searchParams;
    const result = await dbListHamrahiPage({
      page: Number(params.get("page")) || 1,
      limit: Number(params.get("limit")) || 12,
      q: params.get("q") ?? "",
      category: params.get("category") ?? "",
      stage: params.get("stage") ?? "",
      gift: params.get("gift") ?? "",
      quick: (params.get("quick") || "all") as never,
      sort: (params.get("sort") || "suggested") as never,
    });

    const snapshot = await readPreviewPublicMirror<{ items: typeof result.items; total: number }>("hamrahi");
    if (snapshot?.items?.length) {
      const extra = snapshot.items.filter((entry) => !result.items.some((local) => local.slug === entry.slug));
      if (extra.length) {
        result.items.push(...extra);
        result.total += extra.length;
        result.pages = Math.max(1, Math.ceil(result.total / (Number(params.get("limit")) || 12)));
      }
    }
    let userId: string | null = null;
    try {
      userId = await getSessionUserId();
    } catch (error) {
      // Public campaign data must still load if Redis/session lookup is temporarily unavailable.
      console.error("Optional session lookup failed for /api/hamrahi", {
        requestId,
        error: error instanceof Error ? error.message : String(error),
      });
    }

    if (!userId) {
      return NextResponse.json(
        { ...result, loggedIn: false },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    try {
      const states = await getEntityStatesForSlugs(
        userId,
        "campaign",
        result.items.map((item) => item.slug),
      );
      const withState = result.items.map((item) => ({
        ...item,
        interaction: states[item.slug],
        loggedIn: true,
      }));
      return NextResponse.json(
        { ...result, items: withState, loggedIn: true },
        { headers: { "Cache-Control": "no-store" } },
      );
    } catch (error) {
      // Interaction state is optional; do not hide the public list when it fails.
      console.error("Campaign interaction state lookup failed", {
        requestId,
        error: error instanceof Error ? error.message : String(error),
      });
      return NextResponse.json(
        { ...result, loggedIn: true, interactionStateUnavailable: true },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
  } catch (error) {
    return errorResponse(error, requestId);
  }
}
