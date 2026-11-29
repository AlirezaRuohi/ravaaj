"use client";

import { Download, Paperclip, X } from "lucide-react";
import { TICKET_FILE_ACCEPT, TICKET_FILE_LIMIT, type TicketAttachment } from "@/lib/support/ticket-files";

export function TicketAttachmentField({ file, onChange, disabled }: {
  file: File | null; onChange: (file: File | null) => void; disabled?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2 rounded-2xl border border-dashed border-violet-200 bg-violet-50/45 px-3 py-2">
      <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-2 text-xs font-black text-violet-800 focus-within:ring-2 focus-within:ring-violet-400">
        <Paperclip className="h-4 w-4 shrink-0" aria-hidden="true" />
        {file ? "تغییر پیوست" : "پیوست فایل"}
        <input
          className="sr-only" type="file" accept={TICKET_FILE_ACCEPT} disabled={disabled}
          onChange={(event) => {
            const selected = event.currentTarget.files?.[0];
            if (selected) onChange(selected);
            event.currentTarget.value = "";
          }}
        />
      </label>
      {file ? (
        <>
          <span className="min-w-0 max-w-full break-all text-xs font-bold text-slate-700" dir="auto">{file.name}</span>
          <button type="button" className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-slate-600 hover:bg-white" disabled={disabled} aria-label="حذف پیوست" onClick={() => onChange(null)}>
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
          {file.size > TICKET_FILE_LIMIT ? <p role="alert" className="text-xs font-bold text-rose-700">حجم فایل بیشتر از ۳ مگابایت است.</p> : null}
        </>
      ) : <span className="text-xs font-semibold text-slate-600">تصویر یا PDF، حداکثر ۳ مگابایت</span>}
    </div>
  );
}

export function TicketAttachmentLink({ attachment }: { attachment?: TicketAttachment | null }) {
  if (!attachment || typeof attachment.name !== "string" || !/^\/api\/me\/support\/[a-z0-9-]+\?attachment=[a-z0-9-]+$/i.test(attachment.href)) return null;
  return <a
    href={attachment.href} download
    className="mt-2 inline-flex min-h-9 max-w-full items-center gap-2 rounded-xl border border-violet-100 bg-white px-3 py-1.5 text-xs font-bold text-violet-800 hover:bg-violet-50"
  >
    <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
    <span className="break-all" dir="auto">{attachment.name}</span>
  </a>;
}
