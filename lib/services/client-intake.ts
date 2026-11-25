export type ServiceProductOption = { id: string; slug: string; title: string };
export type ServiceIdentity = { mode: "guest" | "member"; products: ServiceProductOption[]; workspaceId?: string };

export async function loadServiceIdentity(): Promise<ServiceIdentity> {
  return { mode: "guest", products: [] };
}

/** Public services requests are stored separately, never in generic contact messages. */
export async function submitServiceIntake(params: {
  idempotencyKey: string;
  identity: ServiceIdentity;
  serviceId: string;
  subcategory?: string | null;
  productId?: string | null;
  name: string;
  contact: string;
  description: string;
  serviceName: string;
  slotId?: string;
  attachment?: File | null;
}): Promise<{ id: string; dashboard: boolean }> {
  const form = new FormData();
  form.set("serviceId", params.serviceId);
  form.set("subcategory", params.subcategory ?? "");
  form.set("name", params.name);
  form.set("contact", params.contact);
  form.set("description", params.description);
  form.set("slotId", params.slotId ?? "");
  if (params.attachment) form.set("attachment", params.attachment, params.attachment.name);
  const response = await fetch("/api/services/requests", {
    method: "POST",
    credentials: "include",
    headers: { "Idempotency-Key": params.idempotencyKey },
    body: form,
  });
  const data = await response.json().catch(() => ({})) as { trackingId?: string; message?: string };
  if (!response.ok) throw new Error(data.message || "درخواست ثبت نشد. لطفاً دوباره تلاش کن.");
  if (!data.trackingId) throw new Error("پاسخ ثبت درخواست معتبر نبود.");
  return { id: data.trackingId, dashboard: false };
}
