import { NextResponse } from "next/server";
import { runPrivateBlobOidcSmoke } from "@/lib/media/oidc-smoke";
import { reportOperationalError } from "@/lib/observability/operations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const production = process.env.VERCEL_ENV === "production";
  if (
    production &&
    process.env.ALLOW_PRODUCTION_MEDIA_OIDC_SMOKE !== "true"
  ) {
    return NextResponse.json(
      { ok: false, message: "این Smoke Test فقط برای Staging مجاز است." },
      { status: 403 },
    );
  }
  try {
    return NextResponse.json(await runPrivateBlobOidcSmoke(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    await reportOperationalError("media:oidc-smoke", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
