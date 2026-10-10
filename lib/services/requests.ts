import { NextResponse } from "next/server";
import { WorkspaceType } from "@prisma/client";
import { getActiveWorkspaceForUser } from "@/lib/workspaces/context";
import { getWorkspaceMembership } from "@/lib/workspaces/service";
import { canManageWorkspaceContent } from "@/lib/workspaces/types";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { prisma } from "@/lib/db/prisma";

export const SERVICE_IDS = ["development","design","marketing","legal","finance","consulting","support","investment","knowledge","other"] as const;
export const SERVICE_STATES = ["submitted","reviewing","needs_info","proposed","approved","in_progress","delivered","closed","cancelled"] as const;

export function serviceJson(payload: unknown, status = 200) {
  return NextResponse.json(payload, { status, headers: { "Cache-Control": "private, no-store" } });
}
export function missingServiceSchema(error: unknown) {
  if (isDatabaseSchemaDriftError(error)) return serviceJson({ message: "بخش خدمات در حال آماده‌سازی است. برای فعال شدن، ساختار دیتابیس باید به‌روزرسانی شود.", code: "SERVICE_SCHEMA_PENDING" }, 503);
  console.error("[services] unexpected request error", error instanceof Error ? error.name : "unknown");
  return serviceJson({ message: "دریافت اطلاعات خدمات ممکن نشد. دوباره تلاش کن." }, 500);
}
export function inputText(value: unknown, max = 200) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try { return new URL(origin).host === new URL(request.url).host; } catch { return false; }
}
export async function memberFor(userId: string, workspaceId?: string | null) {
  const m = workspaceId ? await getWorkspaceMembership(userId, workspaceId) : await getActiveWorkspaceForUser(userId);
  return m?.status === "active" && m.workspace.status === "active" ? m : null;
}
export async function allowedProduct(userId: string, workspaceId: string, role: Parameters<typeof canManageWorkspaceContent>[0], productId: string) {
  if (!canManageWorkspaceContent(role)) return null;
  const m = await memberFor(userId, workspaceId);
  if (!m) return null;
  return prisma.product.findFirst({
    where: { id: productId, OR: [
      { ownerWorkspaceId: workspaceId },
      ...(m.workspace.type === WorkspaceType.personal ? [{ ownerWorkspaceId: null, creatorId: userId }] : []),
    ] },
    select: { id: true, title: true, slug: true, coverImage: true },
  });
}
export const serviceCardSelect = {
  id: true, serviceId: true, subcategory: true, description: true, status: true,
  contactName: true, contactWay: true, createdAt: true, updatedAt: true,
  product: { select: { id: true, slug: true, title: true, coverImage: true } },
} as const;
