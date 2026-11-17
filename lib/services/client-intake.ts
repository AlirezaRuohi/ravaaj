export type ServiceProductOption = { id: string; slug: string; title: string };
export type ServiceIdentity = { mode: "guest" | "member"; products: ServiceProductOption[]; workspaceId?: string };

// Public preview: the service-order infrastructure is not enabled on the Railway branch.
// Route every request through the existing validated contact endpoint.
export async function loadServiceIdentity(): Promise<ServiceIdentity> {
  return { mode: "guest", products: [] };
}
export async function submitServiceIntake(params: {
  identity: ServiceIdentity;
  serviceId: string;
  subcategory?: string | null;
  productId?: string | null;
  name: string;
  contact: string;
  description: string;
  serviceName: string;
}): Promise<{ id: string; dashboard: boolean }> {
  const message = ["دسته خدمات: " + params.serviceName,
    params.subcategory ? "زیرگروه: " + params.subcategory : "",
    "", "شرح درخواست:", params.description].filter(Boolean).join("\n");
  const response = await fetch("/api/contact", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: params.name, contact: params.contact,
      subject: "درخواست خدمات رواج", message,
    }),
  });
  const data = await response.json().catch(() => ({})) as { trackingId?: string; message?: string };
  if (!response.ok) throw new Error(data.message || "درخواست ثبت نشد. لطفاً دوباره تلاش کن.");
  if (!data.trackingId) throw new Error("پاسخ ثبت درخواست معتبر نبود.");
  return { id: data.trackingId, dashboard: false };
}
