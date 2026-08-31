import { NextResponse } from "next/server";

// Weekly share cards are rendered in the browser with Canvas. Keeping a
// Chromium screenshot endpoint would add a large serverless bundle and create
// an unnecessary abuse/cost surface, so the legacy endpoint is intentionally
// retired.
export const dynamic = "force-static";

function retired() {
  return NextResponse.json(
    {
      ok: false,
      code: "WEEKLY_CARD_SERVER_RENDER_RETIRED",
      message: "کارت هفتگی اکنون مستقیماً در مرورگر ساخته می‌شود.",
    },
    {
      status: 410,
      headers: {
        "Cache-Control": "public, max-age=86400, immutable",
      },
    },
  );
}

export const GET = retired;
export const POST = retired;
