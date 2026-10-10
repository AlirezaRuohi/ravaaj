import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { inputText, memberFor, missingServiceSchema, serviceJson } from "@/lib/services/requests";

export const dynamic = "force-dynamic";
export async function GET(request: Request, context: { params: Promise<{id:string}> }) {
  const userId = await getSessionUserId();
  if (!userId) return serviceJson({ message: "ابتدا وارد شو." }, 401);
  const {id}=await context.params;
  try {
    const member = await memberFor(userId, new URL(request.url).searchParams.get("workspaceId"));
    if (!member) return serviceJson({ message: "اجازه دسترسی نداری." }, 403);
    const serviceRequest = await prisma.serviceRequest.findFirst({
      where: { id, userId, workspaceId: member.workspace.id },
      include: { product: { select: { id:true, title:true, slug:true, coverImage:true } },
        history: { orderBy: {createdAt:"asc"} },
        messages: { orderBy: {createdAt:"asc"}, take: 200 } },
    });
    return serviceRequest ? serviceJson({request:serviceRequest}) : serviceJson({ message:"درخواست پیدا نشد." },404);
  } catch(error) { return missingServiceSchema(error); }
}
