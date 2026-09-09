import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { buildUserDataExport } from "@/lib/account/data-export";
import { simplifyUserDataExportPresentation } from "@/lib/account/data-export-presentation";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function privateJson(data: unknown, init?: ResponseInit) {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "private, no-store, max-age=0, must-revalidate");
  headers.set("Pragma", "no-cache");
  return NextResponse.json(data, { ...init, headers });
}

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) {
    return privateJson(
      { ok: false, title: "نیاز به ورود", message: "برای دریافت داده‌ها وارد حساب شو." },
      { status: 401 },
    );
  }

  const limited = await authenticatedWriteRateLimit("account-data-export", userId, { limit: 6 });
  if (limited) return limited;

  try {
    const sourceBundle = await buildUserDataExport(userId);
    if (!sourceBundle) {
      return privateJson(
        { ok: false, title: "حساب پیدا نشد", message: "دوباره وارد حساب شو و تلاش کن." },
        { status: 404 },
      );
    }

    const bundle = await simplifyUserDataExportPresentation(sourceBundle);
    return new Response(new Uint8Array(bundle.bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${bundle.fileName}"`,
        "Content-Length": String(bundle.bytes.byteLength),
        "Cache-Control": "private, no-store, max-age=0, must-revalidate",
        Pragma: "no-cache",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch (error) {
    console.error("Account data export failed", {
      userId,
      error: error instanceof Error ? error.message : String(error),
    });
    return privateJson(
      {
        ok: false,
        title: "دانلود انجام نشد",
        message: "فایل آماده نشد. دوباره تلاش کن.",
      },
      { status: 500 },
    );
  }
}
