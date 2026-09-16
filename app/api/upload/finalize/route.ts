import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { finalizeManagedUpload } from "@/lib/media/finalize-upload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}


export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    return NextResponse.json(
      { ok: false, message: "Origin درخواست معتبر نیست." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json(
      { ok: false, message: "برای تکمیل آپلود ابتدا وارد شو." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }
  const body = (await request.json().catch(() => null)) as
    | { sessionId?: unknown }
    | null;
  const sessionId = typeof body?.sessionId === "string" ? body.sessionId : "";
  return finalizeManagedUpload(request, userId, sessionId);
}
