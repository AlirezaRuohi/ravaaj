const SMS_IR_BULK_URL = "https://api.sms.ir/v1/send/bulk";

export async function sendSmsMessage(mobile: string, messageText: string) {
  const apiKey = process.env.SMS_IR_API_KEY?.trim();
  const configuredLine = process.env.SMS_IR_LINE_NUMBER?.trim();
  const lineNumber = Number(configuredLine || (process.env.NODE_ENV === "production" ? "" : "30001333001873"));
  if (!apiKey) throw new Error("SMS_IR_API_KEY تنظیم نشده است.");
  if (!Number.isFinite(lineNumber)) throw new Error("SMS_IR_LINE_NUMBER معتبر نیست.");

  const response = await fetch(SMS_IR_BULK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", "x-api-key": apiKey },
    body: JSON.stringify({ lineNumber, messageText, mobiles: [mobile] }),
    signal: AbortSignal.timeout(10_000),
  });
  const payload = (await response.json().catch(() => null)) as { status?: number; message?: string; data?: { packId?: string } } | null;
  if (!response.ok || (typeof payload?.status === "number" && payload.status !== 1)) {
    throw new Error(payload?.message || "ارسال پیامک ناموفق بود.");
  }
  return { provider: "sms.ir", packId: payload?.data?.packId ?? null };
}
