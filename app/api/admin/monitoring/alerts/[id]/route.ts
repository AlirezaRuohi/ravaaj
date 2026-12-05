import { NextResponse } from "next/server";
import { reviewVoteAlert } from "@/lib/admin/monitoring";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasEveryPermission } from "@/lib/auth/admin-rbac";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isSameOriginMutation } from "@/lib/http/same-origin";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ message: "ابتدا وارد پنل مدیریت شو." }, { status: 401 });
  }
  if (!hasEveryPermission(session, ["monitoring.view", "monitoring.review"]) || !isSameOriginMutation(request)) {
    return NextResponse.json({ message: "اجازه ثبت بررسی را نداری." }, { status: 403 });
  }
  const parsed = await readBoundedJsonObject(request, 4096);
  if (!parsed.ok) return NextResponse.json({ message: parsed.message }, { status: parsed.status });
  const reason = typeof parsed.value.reason === "string" ? parsed.value.reason.trim() : "";
  if (reason.length < 3 || reason.length > 500) {
    return NextResponse.json({ message: "نتیجه بررسی را وارد کن." }, { status: 400 });
  }
  const { id } = await params;
  const reviewed = await reviewVoteAlert(id, reason, { actorAdminId: session.adminId, actorEmail: session.email });
  if (!reviewed) return NextResponse.json({ message: "این هشدار باز پیدا نشد." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
