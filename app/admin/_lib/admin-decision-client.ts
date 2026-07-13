"use client";

import type { AnyRecord } from "./admin-config";

export async function submitAdminDecisionRequest(payload: AnyRecord) {
  const targetType = String(payload.targetType ?? "");
  const targetId = String(payload.targetId ?? "");
  const decisionType = String(payload.decisionType ?? "");

  if (targetType === "settlements") {
    const status = ({
      process: "processing",
      settle: "settled",
      reject: "rejected",
    } as Record<string, string>)[decisionType];
    if (!status) {
      throw new Error("وضعیت تسویه فقط از مسیر پردازش، ثبت تسویه یا رد قابل تغییر است.");
    }
    const reference = String(payload.financialReference ?? "").trim();
    if (status === "settled" && reference.length < 4) {
      throw new Error("برای ثبت تسویه نهایی، شماره مرجع یا پیگیری لازم است.");
    }
    return fetch(`/api/campaign-settlements/${encodeURIComponent(targetId)}/process`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, reference: reference || undefined }),
    });
  }

  return fetch("/api/admin/actions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}
