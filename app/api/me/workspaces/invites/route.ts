import { withWorkspaceErrors, WorkspaceError } from "@/lib/workspaces/errors";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { WorkspaceMemberRole } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { workspaceRoleSatisfies } from "@/lib/workspaces/member-policy";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return withWorkspaceErrors("app/api/me/workspaces/invites/route.ts:POST", "پذیرش دعوت", async () => {
    if (!isSameOriginMutation(request)) return NextResponse.json({ message: "Origin درخواست معتبر نیست." }, { status: 403 });
    const userId = await getSessionUserId();
    if (!userId) return NextResponse.json({ message: "ابتدا وارد رواج شو." }, { status: 401 });
    const body = await request.json().catch(() => null) as { token?: string };
    if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ message: "اطلاعات ارسالی معتبر نیست. فرم را بررسی و دوباره ارسال کن." }, { status: 400 });
    const raw = String(body.token ?? "").trim();
    if (!raw) return NextResponse.json({ message: "کد دعوت را وارد کن." }, { status: 400 });
    const tokenHash = crypto.createHash("sha256").update(raw).digest("hex");
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, emailVerifiedAt: true, phone: true, phoneVerifiedAt: true, status: true } });
    const invite = await prisma.workspaceInvite.findUnique({ where: { tokenHash }, include: { workspace: { select: { id: true, displayName: true, status: true, type: true } } } });
    if (!invite || invite.status !== "pending" || invite.expiresAt <= new Date() || invite.workspace.status !== "active") return NextResponse.json({ message: "این دعوت معتبر نیست یا منقضی شده است." }, { status: 404 });
    if (invite.workspace.type !== "organization") return NextResponse.json({ message: "حساب شخصی قابل اشتراک‌گذاری با عضو داخلی نیست." }, { status: 409 });
    if (!user || user.status !== "active") return NextResponse.json({ message: "این دعوت برای حساب فعال قابل پذیرش است." }, { status: 403 });
    const normalizedEmail = user.emailVerifiedAt ? user.email?.toLowerCase() ?? null : null;
    const normalizedPhone = user.phoneVerifiedAt ? user.phone : null;
    if ((invite.email && invite.email.toLowerCase() !== normalizedEmail) || (invite.phone && invite.phone !== normalizedPhone)) {
      return NextResponse.json({ message: "این دعوت برای هویت تأییدشده دیگری صادر شده است." }, { status: 403 });
    }

    const now = new Date();
    const accepted = await prisma.$transaction(async (tx) => {
      const existing = await tx.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId: invite.workspaceId, userId } },
      });
      if (existing?.status === "active" && !workspaceRoleSatisfies(existing.role, invite.role)) {
        throw new WorkspaceError(
          "WORKSPACE_MEMBERSHIP_ROLE_CONFLICT",
          "در این مجموعه از قبل نقش فعالی داری که با نقش این دعوت متفاوت است؛ مدیر مجموعه باید نقش را از مدیریت اعضا تغییر دهد.",
          409,
        );
      }
      if (existing?.status !== "active" && existing?.role === WorkspaceMemberRole.owner) {
        throw new WorkspaceError(
          "WORKSPACE_OWNER_STATE_CONFLICT",
          "وضعیت مالکیت این مجموعه نیازمند بررسی است و از مسیر دعوت عضو قابل تغییر نیست.",
          409,
        );
      }

      const claimed = await tx.workspaceInvite.updateMany({
        where: { id: invite.id, status: "pending", expiresAt: { gt: now } },
        data: { status: "accepted", acceptedAt: now },
      });
      if (claimed.count !== 1) return false;

      if (!existing) {
        await tx.workspaceMember.create({ data: { workspaceId: invite.workspaceId, userId, role: invite.role } });
      } else if (existing.status !== "active") {
        await tx.workspaceMember.update({ where: { id: existing.id }, data: { role: invite.role, status: "active" } });
      }
      // An already-active role is preserved only when it already satisfies the
      // requested access. This prevents both silent downgrades and fake success.
      return true;
    });
    if (!accepted) return NextResponse.json({ message: "این دعوت قبلاً استفاده شده است." }, { status: 409 });

    // Accepting membership never changes the acting identity. The user must
    // explicitly choose the workspace through /api/me/workspaces/active.
    return NextResponse.json({ ok: true, workspaceId: invite.workspaceId, workspaceName: invite.workspace.displayName });
  });
}
