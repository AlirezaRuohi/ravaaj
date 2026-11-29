export const TICKET_FILE_LIMIT = 3 * 1024 * 1024;
export const TICKET_FILE_ACCEPT = "image/png,image/jpeg,image/webp,application/pdf";

export type TicketAttachment = { name: string; size: number; href: string };

export const TICKET_PRIORITIES = ["normal", "important", "urgent"] as const;
export type TicketPriority = typeof TICKET_PRIORITIES[number];

export function ticketPriorityLabel(priority: string | null | undefined) {
  return priority === "urgent" ? "فوری" : priority === "important" ? "مهم" : "معمولی";
}

export function ticketRequest(fields: Record<string, string>, attachment: File | null) {
  if (!attachment) return { headers: { "Content-Type": "application/json" }, body: JSON.stringify(fields) };
  const body = new FormData();
  for (const [key, value] of Object.entries(fields)) body.set(key, value);
  body.set("attachment", attachment);
  return { body };
}
