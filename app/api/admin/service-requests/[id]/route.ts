import { getAdminSession } from "@/lib/auth/admin-auth";
import { canAccessAdminRoute } from "@/lib/auth/admin-rbac";
import { prisma } from "@/lib/db/prisma";
import { inputText, missingServiceSchema, sameOrigin, serviceJson, SERVICE_STATES } from "@/lib/services/requests";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
export const dynamic="force-dynamic";
export async function PATCH(request:Request,ctx:{params:Promise<{id:string}>}){
 const admin=await getAdminSession();
 if(!admin)return serviceJson({message:"ابتدا وارد پنل مدیریت شوید."},401);
 if(!canAccessAdminRoute(admin,"service-requests","update"))return serviceJson({message:"دسترسی ندارید."},403);
 if(!sameOrigin(request))return serviceJson({message:"درخواست معتبر نیست."},403);
 const limited=await consumeRateLimit({namespace:"admin-service-orders",identifier:admin.adminId,limit:40,windowSeconds:3600});
 if(!limited.allowed)return rateLimitResponse(limited.retryAfter);
 const data=await request.json().catch(()=>null) as Record<string,unknown>|null;
 if(!data||typeof data!=="object"||Array.isArray(data))return serviceJson({message:"ورودی معتبر نیست."},400);
 const status=data.status===undefined?"":inputText(data.status,50);
 const message=inputText(data.message,2000);
 if(status&&!SERVICE_STATES.includes(status as typeof SERVICE_STATES[number]))return serviceJson({message:"وضعیت معتبر نیست."},400);
 if(!status&&!message)return serviceJson({message:"وضعیت یا پاسخ را وارد کنید."},400);
 const {id}=await ctx.params;
 try{
  const record=await prisma.serviceRequest.findUnique({where:{id},select:{id:true,status:true}});
  if(!record)return serviceJson({message:"سفارش پیدا نشد."},404);
  if(["closed","cancelled"].includes(record.status)&&message)return serviceJson({message:"گفت‌وگوی سفارش بسته شده است."},409);
  await prisma.$transaction(async tx=>{
   if(status&&status!==record.status){
    await tx.serviceRequest.update({where:{id},data:{status}});
    await tx.serviceRequestHistory.create({data:{requestId:id,actorRole:"admin",status}});
   }
   if(message)await tx.serviceRequestMessage.create({data:{requestId:id,senderRole:"admin",senderId:admin.adminId,body:message}});
  });
  return serviceJson({ok:true});
 }catch(error){return missingServiceSchema(error);}
}
