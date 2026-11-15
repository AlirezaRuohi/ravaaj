import { NextResponse } from "next/server";
import { databaseFailure } from "@/lib/db/error-policy";
import { PublicRequestError } from "./public-request-error";
import { logServerError } from "@/lib/observability/safe-log";
import { withRequestMemo } from "@/lib/cache/request-memo";

export async function withApiErrors(scope: string, operation: string, run: () => Promise<Response>): Promise<Response> {
  try {
    return await withRequestMemo(run);
  } catch (error) {
    if (error instanceof PublicRequestError) {
      return NextResponse.json({ ok: false, code: error.code, message: error.message, error: error.message }, {
        status: error.httpStatus, headers: { "Cache-Control": "private, no-store" },
      });
    }
    const failure = databaseFailure(error);
    const requestId = crypto.randomUUID();
    const message = failure?.body.message ?? operation + " انجام نشد. صفحه را تازه کن؛ اگر مشکل ادامه داشت، شناسه پیگیری را به پشتیبانی بده.";
    logServerError("api_request_failed", error, { scope, requestId });
    return NextResponse.json({
      ok: false, code: failure?.body.code ?? "OPERATION_FAILED", message, error: message, requestId,
    }, { status: failure?.status ?? 500, headers: { "Cache-Control": "private, no-store" } });
  }
}
