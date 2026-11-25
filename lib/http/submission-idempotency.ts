import { createHash } from "node:crypto";
import { NextResponse } from "next/server";

type Json = Record<string, unknown>;

export type SubmissionReceipt = { submissionKey: string; submissionPayloadHash: string };

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") {
    const record = value as Json;
    return Object.fromEntries(Object.keys(record).sort().map((key) => [key, canonical(record[key])]));
  }
  return value;
}

export function readSubmissionReceipt(request: Request, scope: readonly string[], payload: unknown) {
  const key = request.headers.get("Idempotency-Key");
  if (key === null) return { receipt: undefined } as const;
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(key)) {
    return { error: NextResponse.json({ message: "شناسهٔ ارسال فرم معتبر نیست." }, { status: 400 }) } as const;
  }
  const digest = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
  return {
    receipt: {
      submissionKey: digest([...scope, key.toLowerCase()]),
      submissionPayloadHash: digest(canonical(payload)),
    },
  } as const;
}

export function submissionReplay<T extends { submissionPayloadHash: string | null }>(
  receipt: SubmissionReceipt,
  row: T,
  response: (row: T) => NextResponse,
) {
  if (row.submissionPayloadHash !== receipt.submissionPayloadHash) {
    return NextResponse.json({
      code: "SUBMISSION_PAYLOAD_CHANGED",
      message: "این ارسال قبلاً با اطلاعات دیگری ثبت شده است. ابتدا نتیجهٔ ارسال قبلی را بررسی کن.",
    }, { status: 409 });
  }
  return response(row);
}

export function isUniqueSubmissionError(error: unknown) {
  return !!error && typeof error === "object" && "code" in error && error.code === "P2002";
}
