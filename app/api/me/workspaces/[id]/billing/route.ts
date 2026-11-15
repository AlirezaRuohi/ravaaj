import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { withWorkspaceErrors } from "@/lib/workspaces/errors";
import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isValidEmailAddress, isValidTextInput } from "@/lib/validation/input-validation";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { assertWorkspaceFinanceAccess } from "@/lib/workspaces/service";

function clean(value: unknown, max = 500) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  return withWorkspaceErrors("app/api/me/workspaces/[id]/billing/route.ts:GET", "دریافت اطلاعات فضای کاری", async () => {
    const userId = await getSessionUserId();
    if (!userId) return NextResponse.json({ message: "ابتدا وارد رواج شو." }, { status: 401 });
    const { id } = await params;
    await assertWorkspaceFinanceAccess(userId, id);
    const profile = await prisma.billingProfile.findUnique({ where: { workspaceId: id } });
    return NextResponse.json({ billingProfile: profile }, { headers: { "Cache-Control": "private, no-store" } });
  });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  return withWorkspaceErrors("app/api/me/workspaces/[id]/billing/route.ts:PATCH", "ذخیره اطلاعات صورتحساب", async () => {
    const userId = await getSessionUserId();
    if (!userId) return NextResponse.json({ message: "ابتدا وارد رواج شو." }, { status: 401 });
    const { id } = await params;
    await assertWorkspaceFinanceAccess(userId, id);
    const bodyResult = await readBoundedJsonObject(request, 32 * 1024);
    if (!bodyResult.ok) return NextResponse.json({ message: bodyResult.message }, { status: bodyResult.status });
    const body = bodyResult.value;
    const textRules = { legalName: 160, registrationNumber: 80, nationalId: 80, economicCode: 80, billingAddress: 800, financeEmail: 160 } as const;
    for (const [field, max] of Object.entries(textRules)) {
      const value = body[field];
      if (value !== undefined && value !== null
        && (typeof value !== "string" || !isValidTextInput(value, { max, multiline: field === "billingAddress" }))) {
        return NextResponse.json({ message: "یکی از فیلدهای صورتحساب بیش از حد مجاز یا دارای نویسه نامعتبر است." }, { status: 400 });
      }
    }
    if (typeof body.financeEmail === "string" && body.financeEmail.trim() && !isValidEmailAddress(body.financeEmail)) {
      return NextResponse.json({ message: "ایمیل مالی معتبر نیست." }, { status: 400 });
    }
    const profile = await prisma.billingProfile.upsert({
      where: { workspaceId: id },
      create: {
        workspaceId: id,
        legalName: clean(body.legalName, 160) || null,
        registrationNumber: clean(body.registrationNumber, 80) || null,
        nationalId: clean(body.nationalId, 80) || null,
        economicCode: clean(body.economicCode, 80) || null,
        billingAddress: clean(body.billingAddress, 800) || null,
        financeEmail: clean(body.financeEmail, 160) || null,
      },
      update: {
        ...(body.legalName !== undefined ? { legalName: clean(body.legalName, 160) || null } : {}),
        ...(body.registrationNumber !== undefined ? { registrationNumber: clean(body.registrationNumber, 80) || null } : {}),
        ...(body.nationalId !== undefined ? { nationalId: clean(body.nationalId, 80) || null } : {}),
        ...(body.economicCode !== undefined ? { economicCode: clean(body.economicCode, 80) || null } : {}),
        ...(body.billingAddress !== undefined ? { billingAddress: clean(body.billingAddress, 800) || null } : {}),
        ...(body.financeEmail !== undefined ? { financeEmail: clean(body.financeEmail, 160) || null } : {}),
      },
    });
    return NextResponse.json({ ok: true, billingProfile: profile });
  });

  });
}
