import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { withWorkspaceErrors } from "@/lib/workspaces/errors";
import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isValidTextInput } from "@/lib/validation/input-validation";
import { VerificationStatus } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { isValidIranIban, normalizeIranIban } from "@/lib/campaign-taxonomy";
import { assertWorkspaceFinanceAccess } from "@/lib/workspaces/service";

function clean(value: unknown, max = 160) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  return withWorkspaceErrors("app/api/me/workspaces/[id]/payout-accounts/route.ts:GET", "دریافت اطلاعات فضای کاری", async () => {
    const userId = await getSessionUserId();
    if (!userId) return NextResponse.json({ message: "ابتدا وارد رواج شو." }, { status: 401 });
    const { id } = await params;
    await assertWorkspaceFinanceAccess(userId, id);
    const accounts = await prisma.payoutAccount.findMany({ where: { workspaceId: id }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] });
    return NextResponse.json({ accounts }, { headers: { "Cache-Control": "private, no-store" } });
  });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  return withWorkspaceErrors("app/api/me/workspaces/[id]/payout-accounts/route.ts:POST", "ذخیره حساب تسویه", async () => {
    const userId = await getSessionUserId();
    if (!userId) return NextResponse.json({ message: "ابتدا وارد رواج شو." }, { status: 401 });
    const { id } = await params;
    await assertWorkspaceFinanceAccess(userId, id);
    const bodyResult = await readBoundedJsonObject(request, 32 * 1024);
    if (!bodyResult.ok) return NextResponse.json({ message: bodyResult.message }, { status: bodyResult.status });
    const body = bodyResult.value;
    if (body.holderName !== undefined && typeof body.holderName !== "string") return NextResponse.json({ message: "نام صاحب حساب معتبر نیست." }, { status: 400 });
    if (body.iban !== undefined && typeof body.iban !== "string") return NextResponse.json({ message: "شماره شبا معتبر نیست." }, { status: 400 });
    if (body.isDefault !== undefined && typeof body.isDefault !== "boolean") return NextResponse.json({ message: "وضعیت حساب پیش‌فرض معتبر نیست." }, { status: 400 });
    const iban = normalizeIranIban(body.iban);
    const holderName = clean(body.holderName, 160);
    if (!isValidTextInput(holderName, { min: 2, max: 160 }) || !isValidIranIban(iban)) return NextResponse.json({ message: "نام صاحب حساب و شماره شبای معتبر را وارد کن." }, { status: 400 });
    const workspace = await prisma.workspace.findUnique({ where: { id }, select: { type: true } });
    if (!workspace) return NextResponse.json({ message: "فضای کاری پیدا نشد." }, { status: 404 });
    const account = await prisma.$transaction(async (tx) => {
      const existing = await tx.payoutAccount.count({ where: { workspaceId: id } });
      const current = await tx.payoutAccount.findUnique({ where: { workspaceId_iban: { workspaceId: id, iban } }, select: { isDefault: true, status: true, holderName: true, verifiedAt: true } });
      const unchangedVerified = current?.status === VerificationStatus.verified && current.holderName === holderName;
      if (body.isDefault === true || existing === 0) await tx.payoutAccount.updateMany({ where: { workspaceId: id }, data: { isDefault: false } });
      return tx.payoutAccount.upsert({
        where: { workspaceId_iban: { workspaceId: id, iban } },
        create: {
          workspaceId: id,
          holderType: workspace.type === "organization" ? "company" : "person",
          holderName,
          iban,
          status: VerificationStatus.pending,
          isDefault: body.isDefault === true || existing === 0,
        },
        update: {
          holderName,
          status: unchangedVerified ? VerificationStatus.verified : VerificationStatus.pending,
          verifiedAt: unchangedVerified ? current.verifiedAt : null,
          isDefault: body.isDefault === true || existing === 0 || current?.isDefault === true,
        },
      });
    });
    return NextResponse.json({ ok: true, account }, { status: 201 });
  });

  });
}
