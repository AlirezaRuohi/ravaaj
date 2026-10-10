export type ServiceProductOption = { id:string;slug:string;title:string };
export type ServiceIdentity = { mode:"guest"|"member"; products:ServiceProductOption[];workspaceId?:string };
export async function loadServiceIdentity():Promise<ServiceIdentity> {
 const response=await fetch("/api/me/service-products",{credentials:"include",cache:"no-store"});
 if(response.status===401)return {mode:"guest",products:[]};
 const data=await response.json().catch(()=>({})) as {message?:string;products?:ServiceProductOption[];workspaceId?:string};
 if(!response.ok)throw new Error(data.message||"دسترسی حساب برای ثبت خدمات بررسی نشد.");
 return {mode:"member",products:Array.isArray(data.products)?data.products:[],workspaceId:data.workspaceId};
}
export async function submitServiceIntake(params:{
 identity:ServiceIdentity;serviceId:string;subcategory?:string|null;productId?:string|null;
 name:string;contact:string;description:string;serviceName:string;
}):Promise<{id:string;dashboard:boolean}>{
 const member=params.identity.mode==="member";
 const response=await fetch(member?"/api/me/service-requests":"/api/contact",{
  method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},
  body:JSON.stringify(member?{
   serviceId:params.serviceId,subcategory:params.subcategory||null,productId:params.productId||null,
   workspaceId:params.identity.workspaceId,contactName:params.name,contactWay:params.contact,description:params.description,
  }:{
   name:params.name,contact:params.contact,subject:"درخواست خدمات رواج",
   message:"دسته خدمات: "+params.serviceName+(params.subcategory?"\nزیرگروه: "+params.subcategory:"")+"\n\nشرح درخواست:\n"+params.description
  }),
 });
 const data=await response.json().catch(()=>({})) as {id?:string;trackingId?:string;message?:string};
 if(!response.ok)throw new Error(data.message||"درخواست ثبت نشد. لطفاً دوباره تلاش کن.");
 const id=member?data.id:data.trackingId;
 if(!id)throw new Error("پاسخ ثبت درخواست معتبر نبود.");
 return {id,dashboard:member};
}
