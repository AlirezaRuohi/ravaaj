import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { allowedProduct, inputText, memberFor, missingServiceSchema, sameOrigin, serviceCardSelect, serviceJson, SERVICE_IDS } from "@/lib/services/requests";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return serviceJson({ message: "وارد حسابت شو." }, 401);
  try {
    const member = await memberFor(userId, new URL(request.url).searchParams.get("workspaceId"));
    if (!member) return serviceJson({ message: "به این هویت دسترسی نداری." }, 403);
    const requests = await prisma.serviceRequest.findMany({
      where: { userId, workspaceId: member.workspace.id }, select: serviceCardSelect,
      take: 100, orderBy: { createdAt: "desc" },
    });
    return serviceJson({ requests, workspaceId: member.workspace.id });
  } catch (error) { return missingServiceSchema(error); }
}
export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return serviceJson({ message: "برای ثبت و پیگیری پروژه وارد حسابت شو." }, 401);
  if (!sameOrigin(request)) return serviceJson({ message: "درخواست نامعتبر است." }, 403);
  const limit = await consumeRateLimit({ namespace: "user-service-request", identifier: userId, limit: 8, windowSeconds: 3600 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const data = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!data || typeof data !== "object" || Array.isArray(data)) return serviceJson({ message: "اطلاعات درخواست معتبر نیست." }, 400);
  const serviceId = inputText(data.serviceId, 40), description = inputText(data.description, 3500);
  const contactName = inputText(data.contactName, 120), contactWay = inputText(data.contactWay, 160);
  const subcategory = inputText(data.subcategory, 120) || null;
  const productId = inputText(data.productId, 100) || null;
  if (!SERVICE_IDS.includes(serviceId as typeof SERVICE_IDS[number]) || description.length < 10 || !contactName || !contactWay)
    return serviceJson({ message: "خدمت، اطلاعات تماس و شرح حداقل ۱۰ کاراکتری لازم است." }, 400);
  try {
    const member = await memberFor(userId, inputText(data.workspaceId,100)||null);
    if (!member) return serviceJson({ message: "به این هویت دسترسی نداری." }, 403);
    if (productId && !(await allowedProduct(userId, member.workspace.id, member.role, productId)))
      return serviceJson({ message: "محصول انتخاب‌شده متعلق به هویت کاری مجاز تو نیست." }, 403);
    const created = await prisma.serviceRequest.create({
      data: { userId, workspaceId: member.workspace.id, productId, serviceId, subcategory, description, contactName, contactWay,
        history: { create: { status: "submitted", actorRole: "customer" } } },
      select: { id: true },
    });
    return serviceJson({ ok: true, id: created.id, message: "درخواست ثبت شد." }, 201);
  } catch (error) { return missingServiceSchema(error); }
}
