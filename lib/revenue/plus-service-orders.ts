import { PLUS_ADDONS } from "@/lib/revenue/plus-v2-addons";

export const SERVICE_ORDER_ENTITY = "rawag_plus_service_orders";
export const SERVICE_ORDER_PRODUCT_REQUIRED = new Set([
 "content-boost","feedback-forms-reactions","advanced-analytics-report","special-badges-themes",
 "linkedin-introduction","article-with-link","followers-campaign"
]);
export const SERVICE_ORDER_STATUSES = ["submitted", "reviewing", "in_progress", "completed", "rejected", "cancelled"] as const;
export type ServiceOrderStatus = (typeof SERVICE_ORDER_STATUSES)[number];

export type ServiceOrderData = {
  serviceId: string;
  serviceTitle: string;
  workspaceId: string;
  createdByUserId: string;
  description: string;
  productId?: string | null;
  productTitle?: string | null;
  quantity: number;
  pricingMode: "quote" | "fixed" | "monthly";
  unitPriceToman: number | null;
  referenceUrl: string | null;
  status: ServiceOrderStatus;
  adminNote: string | null;
  requestedAt: string;
  updatedAt: string;
};

export const SERVICE_ORDER_STATUS_LABELS: Record<ServiceOrderStatus, string> = {
  submitted: "ثبت شده",
  reviewing: "در حال بررسی",
  in_progress: "در حال انجام",
  completed: "انجام شده",
  rejected: "رد شده",
  cancelled: "لغو شده",
};

export const SERVICE_ORDER_TRANSITIONS: Record<ServiceOrderStatus, readonly ServiceOrderStatus[]> = {
  submitted: ["reviewing", "rejected", "cancelled"],
  reviewing: ["in_progress", "rejected", "cancelled"],
  in_progress: ["completed", "rejected"],
  completed: [],
  rejected: [],
  cancelled: [],
};

export function mayTransitionServiceOrder(from: ServiceOrderStatus, to: ServiceOrderStatus) {
  return SERVICE_ORDER_TRANSITIONS[from]?.includes(to) === true;
}

export function getServiceOrderAddon(id: string) {
  return PLUS_ADDONS.find((addon) => addon.id === id) ?? null;
}

export function readServiceOrderData(value: unknown): ServiceOrderData | null {
  if (!value || Array.isArray(value) || typeof value !== "object") return null;
  const v = value as Partial<ServiceOrderData>;
  if (!v.serviceId || !getServiceOrderAddon(v.serviceId) || !v.workspaceId || !v.createdByUserId
      || typeof v.description !== "string" || !v.requestedAt || !v.updatedAt
      || !SERVICE_ORDER_STATUSES.includes(v.status as ServiceOrderStatus)) return null;
  return {
    serviceId: v.serviceId,
    serviceTitle: typeof v.serviceTitle === "string" ? v.serviceTitle : getServiceOrderAddon(v.serviceId)!.title,
    workspaceId: v.workspaceId,
    createdByUserId: v.createdByUserId,
    description: v.description,
    productId: typeof v.productId === "string" ? v.productId : null,
    productTitle: typeof v.productTitle === "string" ? v.productTitle : null,
    quantity: typeof v.quantity === "number" && Number.isInteger(v.quantity) && v.quantity > 0 ? v.quantity : 1,
    pricingMode: v.pricingMode === "fixed" || v.pricingMode === "monthly" ? v.pricingMode : "quote",
    unitPriceToman: Number.isSafeInteger(v.unitPriceToman) && Number(v.unitPriceToman) > 0 ? Number(v.unitPriceToman) : null,
    referenceUrl: typeof v.referenceUrl === "string" ? v.referenceUrl : null,
    status: v.status as ServiceOrderStatus,
    adminNote: typeof v.adminNote === "string" ? v.adminNote : null,
    requestedAt: v.requestedAt,
    updatedAt: v.updatedAt,
  };
}

export const SERVICE_ORDER_FIELD_HINTS: Record<string, string> = {
  "ad-free": "حساب و مدت موردنیازت برای حذف تبلیغات را توضیح بده.",
  "prelaunch-chat": "نام محصول در انتظار لانچ و سؤال اصلی‌ات از سازنده را بنویس.",
  "partner-offers": "دسته محصولات و نوع پیشنهادهایی که دنبالش هستی را توضیح بده.",
  "product-selection-guide": "نوع محصول، بودجه، گزینه‌ها و اولویت‌هایت را بنویس.",
  "personal-alerts": "علاقه‌مندی‌ها، محدوده بودجه و نوع اعلان موردنظرت را بنویس.",
  "priority-support": "موضوع پشتیبانی، مشکل فعلی و نتیجه‌ای که انتظار داری را بنویس.",
  "content-boost": "لینک محتوا، بازه ۷ یا ۱۴ روزه و هدف بوست را بنویس.",
  "feedback-forms-reactions": "لینک محتوا و نوع بازخوردی که می‌خواهی جمع کنی را بنویس.",
  "advanced-conversation-management": "فضای کاری و حجم تقریبی گفت‌وگوها را توضیح بده.",
  "advanced-analytics-report": "محصول، شاخص‌ها و بازه مورد نیاز گزارش را مشخص کن.",
  "special-badges-themes": "صفحه یا محصول موردنظر و نوع طرح دلخواه را توضیح بده.",
  "linkedin-introduction": "لینک محصول و پیام اصلی معرفی در لینکدین را بنویس.",
  "article-with-link": "لینک محصول، موضوع، مخاطب هدف و لینک مقصد مقاله را بنویس.",
  "followers-campaign": "لینک محصول، مخاطبان هدف و ظرفیت پیشنهادی را بنویس.",
  "message-credit": "حجم پیامک و کاربرد مجاز آن را توضیح بده؛ ارسال نیازمند رضایت مخاطب است.",
  "extra-member": "فضای کاری و تعداد اعضای اضافی موردنیاز را بنویس.",
  "extra-media-space": "میزان فضای بیشتر موردنیازت و کاربردش را بنویس.",
  "launch-growth-review-session": "موضوع جلسه، مرحله محصول و مدت ۲۰ یا ۴۵ دقیقه‌ای را بنویس.",
};
