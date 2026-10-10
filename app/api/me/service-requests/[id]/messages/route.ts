import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { inputText, memberFor, missingServiceSchema, sameOrigin, serviceJson } from "@/lib/services/requests";

export const dynamic = "force-dynamic";
export async function POST(request: Request, context: { params: Promise<{id:string}> }) {
  const userId = await getSessionUserId();
  if (!userId) return serviceJson({ message: "ابتدا وارد شو." }, 401);
  if (!sameOrigin(request)) return serviceJson({ message:"درخواست نامعتبر است." }, 403);
  const limit=await consumeRateLimit({namespace:"service-request-message",identifier:userId,limit:15,windowSeconds:3600});
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const raw=await request.json().catch(()=>null) as Record<string,unknown>|null;
  const body=inputText(raw?.body,2000);
  if (body.length < 2) return serviceJson({message:"پیام باید حداقل دو کاراکتر باشد."},400);
  const {id}=await context.params;
  try {
    const member=await memberFor(userId,inputText(raw?.workspaceId,100)||null);
    if (!member) return serviceJson({message:"اجازه دسترسی نداری."},403);
    const record=await prisma.serviceRequest.findFirst({where:{id,userId,workspaceId:member.workspace.id},select:{id:true,status:true}});
    if (!record) return serviceJson({message:"درخواست پیدا نشد."},404);
    if (["closed","cancelled"].includes(record.status)) return serviceJson({message:"گفت‌وگوی این درخواست بسته شده است."},409);
    const message=await prisma.serviceRequestMessage.create({data:{requestId:record.id,senderRole:"customer",senderId:userId,body},select:{id:true,body:true,createdAt:true,senderRole:true}});
    return serviceJson({ok:true,message},201);
  }catch(error){return missingServiceSchema(error);}
}
