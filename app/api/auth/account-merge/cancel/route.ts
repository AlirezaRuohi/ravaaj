import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { deleteAccountMergeIntent, readAccountMergeIntent } from "@/lib/auth/account-merge-intent";

export async function POST(request: Request) {
  const currentUserId = await getSessionUserId();
  if (!currentUserId) return NextResponse.json({ message: "نشست ورود منقضی شده است." }, { status: 401 });
  const body = await readBoundedJsonObject(request, 8 * 1024);
  if (!body.ok) return NextResponse.json({ message: body.message }, { status: body.status });
  const token = body.value.mergeIntentToken;
  const intent = await readAccountMergeIntent(token, currentUserId);
  if (!intent || typeof token !== "string") {
    return NextResponse.json({ ok: true, message: "درخواست ادغام دیگر فعال نیست." });
  }
  await deleteAccountMergeIntent(token);
  return NextResponse.json({ ok: true, message: "درخواست ادغام لغو شد؛ هیچ حسابی تغییر نکرد." });
}
