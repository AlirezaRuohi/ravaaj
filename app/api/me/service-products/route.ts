import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { memberFor, serviceJson, missingServiceSchema } from "@/lib/services/requests";
import { canManageWorkspaceContent } from "@/lib/workspaces/types";
import { WorkspaceType } from "@prisma/client";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return serviceJson({ message: "وارد حسابت شو." }, 401);
  try {
    const workspaceId = new URL(request.url).searchParams.get("workspaceId");
    const member = await memberFor(userId, workspaceId);
    if (!member) return serviceJson({ message: "به این هویت دسترسی نداری." }, 403);
    if (!canManageWorkspaceContent(member.role)) return serviceJson({ products: [], workspaceId: member.workspace.id });
    const products = await prisma.product.findMany({
      where: { OR: [
        { ownerWorkspaceId: member.workspace.id },
        ...(member.workspace.type === WorkspaceType.personal ? [{ ownerWorkspaceId: null, creatorId: userId }] : []),
      ] },
      select: { id:true, title:true, slug:true, coverImage:true },
      orderBy: { updatedAt: "desc" }, take: 100,
    });
    return serviceJson({ products, workspaceId: member.workspace.id });
  } catch (error) { return missingServiceSchema(error); }
}
