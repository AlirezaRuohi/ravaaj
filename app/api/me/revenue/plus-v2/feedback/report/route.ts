import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { listPlusV2FeedbackReport, validFeedbackTarget, PlusV2FeedbackError } from "@/lib/revenue/plus-v2-feedback";

export const dynamic = "force-dynamic";
function csvValue(value: unknown) {
  const input = String(value ?? "").replace(/[\r\n]+/g, " ").trim();
  const safe = /^[=+@\-\t]/.test(input) ? "'" + input : input;
  return '"' + safe.replace(/"/g, '""') + '"';
}
export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ ok: false, code: "LOGIN_REQUIRED" }, { status: 401 });
  const q = new URL(request.url).searchParams;
  const targetType = q.get("targetType"), targetId = q.get("targetId")?.trim() ?? "", workspaceId = q.get("workspaceId")?.trim() ?? "";
  if (!validFeedbackTarget(targetType) || !targetId || !workspaceId) return NextResponse.json({ ok: false, code: "INVALID_TARGET" }, { status: 400 });
  try {
    const rows = await listPlusV2FeedbackReport({ userId, workspaceId, targetType, targetId });
    const header = ["choiceIndex", "choiceLabel", "message", "createdAt"];
    const lines = [header.map(csvValue).join(","),
      ...rows.map((row) => [row.choiceIndex, row.choiceLabel, row.message, row.createdAt.toISOString()].map(csvValue).join(","))];
    return new Response("\uFEFF" + lines.join("\r\n"), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": "attachment; filename=rawag-v2-feedback.csv",
        "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
    });
  } catch (error) {
    if (error instanceof PlusV2FeedbackError) return NextResponse.json({ ok: false, code: error.code }, { status: error.httpStatus });
    if (isDatabaseSchemaDriftError(error)) return NextResponse.json({ ok: false, code: "PLUS_V2_SCHEMA_PENDING" }, { status: 503 });
    throw error;
  }
}
