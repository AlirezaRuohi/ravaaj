import { getAdminSession } from "@/lib/auth/admin-auth";
import { canAccessAdminRoute } from "@/lib/auth/admin-rbac";
import { prisma } from "@/lib/db/prisma";
import { missingServiceSchema, serviceJson } from "@/lib/services/requests";
export const dynamic = "force-dynamic";
export async function GET(){
 const admin=await getAdminSession();
 if(!admin)return serviceJson({message:"ابتدا وارد پنل مدیریت شوید."},401);
 if(!canAccessAdminRoute(admin,"service-requests","read"))return serviceJson({message:"دسترسی ندارید."},403);
 try{
  const requests=await prisma.serviceRequest.findMany({orderBy:{createdAt:"desc"},take:150,include:{
   product:{select:{title:true,slug:true}},messages:{orderBy:{createdAt:"asc"},take:200},history:{orderBy:{createdAt:"asc"}}
  }});
  return serviceJson({requests});
 }catch(error){return missingServiceSchema(error);}
}
