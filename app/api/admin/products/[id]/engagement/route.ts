import { NextResponse } from "next/server";
import { isEngagementKind, moderateProductEngagement } from "@/lib/admin/product-engagement";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasEveryPermission } from "@/lib/auth/admin-rbac";
import { invalidatePublicDiscovery } from "@/lib/cache/public-discovery";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isSameOriginMutation } from "@/lib/http/same-origin";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ message: "ابتدا وارد پنل مدیریت شو." }, { status: 401 });
  }
  if (!hasEveryPermission(session, ["products.view", "view.audience.products", "products.engagement_moderation"]) || !isSameOriginMutation(request)) {
    return NextResponse.json({ message: "اجازه حذف این تعامل را نداری." }, { status: 403 });
  }

  const parsed = await readBoundedJsonObject(request, 4096);
  if (!parsed.ok) return NextResponse.json({ message: parsed.message }, { status: parsed.status });
  const { kind, interactionId, reason } = parsed.value;
  const note = typeof reason === "string" ? reason.trim() : "";
  if (!isEngagementKind(kind) || typeof interactionId !== "string" || !interactionId || interactionId.length > 80 || note.length < 3 || note.length > 500) {
    return NextResponse.json({ message: "تعامل و دلیل معتبر را وارد کن." }, { status: 400 });
  }

  const { id } = await params;
  const removed = await moderateProductEngagement(id, kind, interactionId, note, {
    actorAdminId: session.adminId, actorEmail: session.email,
  });
  if (!removed) return NextResponse.json({ message: "تعامل در این محصول پیدا نشد." }, { status: 404 });
  invalidatePublicDiscovery();
  return NextResponse.json({ ok: true });
}
