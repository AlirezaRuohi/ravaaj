"use client";

import { Badge } from "./AdminPrimitives";
import {
  CONTACT_MESSAGE_STATUSES,
  contactMessageStatusLabel,
  contactMessageStatusTone,
  contactReplyStatusLabel,
} from "@/lib/admin/contact-inbox";

export type InboxListItem = {
  id: string;
  name: string;
  contact: string;
  subject: string;
  excerpt: string;
  status: string;
  riskLevel: string;
  createdAt: string;
  updatedAt: string;
  replyCount: number;
  noteCount: number;
};

export type InboxListMeta = {
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
  sort: string;
};

export type InboxListResponse = {
  items: InboxListItem[];
  meta: InboxListMeta;
  counts: { byStatus: Record<string, number>; new: number; total: number };
  filters: { q: string; status: string; from: string; to: string; sort: string };
};

export type InboxStatusEvent = {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  note: string | null;
  changedByAdminId: string | null;
  changedByEmail: string | null;
  createdAt: string;
  synthetic?: boolean;
};

export type InboxNote = {
  id: string;
  body: string;
  authorEmail: string | null;
  createdAt: string;
};

export type InboxReply = {
  id: string;
  subject: string;
  body: string;
  status: string;
  attempts: number;
  sentAt: string | null;
  lastError: string | null;
  createdByEmail: string | null;
  sentByEmail: string | null;
  createdAt: string;
  updatedAt: string;
};

export type InboxMessage = {
  id: string;
  name: string;
  contact: string;
  subject: string;
  body: string;
  excerpt: string;
  status: string;
  riskLevel: string;
  createdAt: string;
  updatedAt: string;
  user: { id: string; name: string | null; email: string } | null;
  attachment: { name: string; contentType: string; size: number | null; downloadUrl: string } | null;
  statusEvents: InboxStatusEvent[];
  notes: InboxNote[];
  replies: InboxReply[];
};

export const inboxStatusOptions = [
  { value: "all", label: "همه وضعیت‌ها" },
  ...CONTACT_MESSAGE_STATUSES.map((status) => ({ value: status, label: contactMessageStatusLabel(status) })),
];

export const inboxSortOptions = [
  { value: "newest", label: "جدیدترین پیام‌ها" },
  { value: "oldest", label: "قدیمی‌ترین پیام‌ها" },
];

export const inboxChangeStatusOptions = CONTACT_MESSAGE_STATUSES.map((status) => ({
  value: status,
  label: contactMessageStatusLabel(status),
}));

export function InboxStatusBadge({ status }: { status: string }) {
  return <Badge tone={contactMessageStatusTone(status)}>{contactMessageStatusLabel(status)}</Badge>;
}

export function ReplyStatusBadge({ status }: { status: string }) {
  const tone = status === "sent" ? "emerald" : status === "failed" ? "rose" : status === "sending" ? "amber" : "slate";
  return <Badge tone={tone}>{contactReplyStatusLabel(status)}</Badge>;
}

const dateTimeFormatter = new Intl.DateTimeFormat("fa-IR", {
  timeZone: "Asia/Tehran",
  year: "numeric",
  month: "short",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

const dateFormatter = new Intl.DateTimeFormat("fa-IR", {
  timeZone: "Asia/Tehran",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function formatInboxDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return dateTimeFormatter.format(date);
}

export function formatInboxDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return dateFormatter.format(date);
}

export function isEmailContact(value: string): boolean {
  const email = value.trim();
  const at = email.indexOf("@");
  return at > 0 && at === email.lastIndexOf("@") && email.indexOf(".", at) > at + 1 && !/\s/u.test(email);
}
