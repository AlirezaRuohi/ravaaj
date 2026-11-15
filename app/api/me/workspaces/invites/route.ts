import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { withWorkspaceErrors } from "@/lib/workspaces/errors";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isValidTextInput } from "@/lib/validation/input-validation";
import { Prisma, WorkspaceMemberRole } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { setActiveWorkspaceCookie } from "@/lib/workspaces/context";
import { assertReservedWorkspaceMemberCapacity, WorkspaceQuotaExceededError } from "@/lib/revenue/quotas";
import { persistIdentityAccessChanged } from "@/lib/notifications/phase4-events";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return withPublicDiscoveryMutation(async () => {
  return withWorkspaceErrors("app/api/me/workspaces/invites/route.ts:POST", "پذیرش دعوت", async () => {
    if (!isSameOriginMutation(request)) return NextResponse.json({ message: "Origin درخواست معتبر نیست." }, { status: 403 });
    const userId = await getSessionUserId();
    if (!userId) return NextResponse.json({ message: "ابتدا وارد رواج شو." }, { status: 401 });
    const bodyResult = await readBoundedJsonObject(request, 16 * 1024);
    if (!bodyResult.ok) return NextResponse.json({ message: bodyResult.message }, { status: bodyResult.status });
    const body = bodyResult.value;
    const raw = typeof body.token === "string" ? body.token.trim() : "";
    if (!isValidTextInput(raw, { min: 16, max: 256 }) || /\s/u.test(raw)) return NextResponse.json({ message: "کد دعوت معتبر نیست." }, { status: 400 });
    const tokenHash = crypto.createHash("sha256").update(raw).digest("hex");
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, emailVerifiedAt: true, phone: true, phoneVerifiedAt: true, status: true } });
    const invite = await prisma.workspaceInvite.findUnique({ where: { tokenHash }, include: { workspace: { select: { id: true, displayName: true, status: true } } } });
    if (!invite || invite.status !== "pending" || invite.expiresAt <= new Date() || invite.workspace.status !== "active") return NextResponse.json({ message: "این دعوت معتبر نیست یا منقضی شده است." }, { status: 404 });
    if (!user || user.status !== "active") return NextResponse.json({ message: "این دعوت برای حساب فعال قابل پذیرش است." }, { status: 403 });
    const normalizedEmail = user.emailVerifiedAt ? user.email?.toLowerCase() ?? null : null;
    const normalizedPhone = user.phoneVerifiedAt ? user.phone : null;
    if ((invite.email && invite.email.toLowerCase() !== normalizedEmail) || (invite.phone && invite.phone !== normalizedPhone)) {
      return NextResponse.json({ message: "این دعوت برای هویت تأییدشده دیگری صادر شده است." }, { status: 403 });
    }

    const now = new Date();
    let accepted = false;
    try {
      accepted = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`rawag-workspace-members:${invite.workspaceId}`}))`;
        await assertReservedWorkspaceMemberCapacity(tx, invite.workspaceId, now);

        const claimed = await tx.workspaceInvite.updateMany({
          where: { id: invite.id, status: "pending", expiresAt: { gt: now } },
          data: { status: "accepted", acceptedAt: now },
        });
        if (claimed.count !== 1) return false;

        const existing = await tx.workspaceMember.findUnique({
          where: { workspaceId_userId: { workspaceId: invite.workspaceId, userId } },
        });
        if (!existing) {
          await tx.workspaceMember.create({ data: { workspaceId: invite.workspaceId, userId, role: invite.role } });
        } else if (existing.status !== "active" && existing.role !== WorkspaceMemberRole.owner) {
          await tx.workspaceMember.update({ where: { id: existing.id }, data: { role: invite.role, status: "active" } });
        }
        // An already-active role is never silently changed by accepting another invite.
        await persistIdentityAccessChanged(tx, {
          userId,
          workspaceId: invite.workspaceId,
          workspaceName: invite.workspace.displayName,
          changeKey: `invite-accepted:${invite.id}`,
          role: invite.role,
        });
        return true;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof WorkspaceQuotaExceededError) {
        return NextResponse.json({
          message: error.message,
          code: error.code,
          limit: error.limit,
          used: error.used,
        }, { status: 409 });
      }
      throw error;
    }
    if (!accepted) return NextResponse.json({ message: "این دعوت قبلاً استفاده شده است." }, { status: 409 });

    await setActiveWorkspaceCookie(invite.workspaceId);
    return NextResponse.json({ ok: true, workspaceId: invite.workspaceId, workspaceName: invite.workspace.displayName });
  });

  });
}
