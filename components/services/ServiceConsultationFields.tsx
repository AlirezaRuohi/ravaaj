"use client";

import { useEffect, useMemo, useState } from "react";
import DatePicker from "react-multi-date-picker";
import DateObject from "react-date-object";
import persian from "react-date-object/calendars/persian";
import gregorian from "react-date-object/calendars/gregorian";
import persianFa from "react-date-object/locales/persian_fa";
import "react-multi-date-picker/styles/colors/purple.css";

type Slot = { id: string; day: string; time: string; startsAt: string; endsAt: string };
type Props = {
  slotId: string;
  onSlotIdChange: (value: string) => void;
  attachment: File | null;
  onAttachmentChange: (value: File | null) => void;
  disabled?: boolean;
};

function dateObject(day: string) {
  return new DateObject({ date: new Date(day + "T12:00:00"), calendar: gregorian }).convert(persian, persianFa);
}

function jalaliLabel(day: string) {
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    year: "numeric", month: "long", day: "numeric", weekday: "long", timeZone: "Asia/Tehran",
  }).format(new Date(day + "T12:00:00Z"));
}

export function ServiceConsultationFields({ slotId, onSlotIdChange, attachment, onAttachmentChange, disabled = false }: Props) {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedDay, setSelectedDay] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [fileError, setFileError] = useState("");

  useEffect(() => {
    let live = true;
    fetch("/api/services/slots", { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "دریافت زمان‌ها ناموفق بود.");
        if (live) setSlots(data.slots || []);
      })
      .catch(() => { if (live) setError("فعلاً امکان دریافت زمان‌های مشاوره وجود ندارد."); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, []);

  const availableDays = useMemo(() => new Set(slots.map((slot) => slot.day)), [slots]);
  const daySlots = useMemo(() => slots.filter((slot) => slot.day === selectedDay), [slots, selectedDay]);

  return (
    <section className="space-y-3 rounded-2xl border border-violet-100 bg-violet-50/40 p-4 text-right" dir="rtl">
      <div>
        <h3 className="text-sm font-bold text-slate-900">چه زمانی برای تماس راحت‌تری؟</h3>
        <p className="mt-1 text-xs leading-6 text-slate-600">تاریخ و ساعت به‌وقت ایران هستند. انتخاب زمان به معنی تأیید قطعی جلسه نیست و تیم رواج آن را هماهنگ می‌کند.</p>
      </div>
      {loading ? <p className="text-sm text-slate-500">در حال دریافت زمان‌های آزاد...</p> : null}
      {error ? <p role="status" className="text-xs text-amber-700">{error} می‌توانی بدون انتخاب زمان درخواستت را ثبت کنی.</p> : null}
      {!loading && !error && slots.length === 0 ? (
        <p className="text-xs text-slate-600">هنوز زمان مشخصی اعلام نشده است؛ درخواستت را ثبت کن تا برای هماهنگی تماس بگیریم.</p>
      ) : null}
      {slots.length > 0 ? (
        <>
          <div className="flex flex-col gap-2">
            <label className="text-xs font-semibold text-slate-700" htmlFor="services-persian-date">تاریخ مناسب (شمسی)</label>
            <DatePicker
              id="services-persian-date"
              calendar={persian}
              locale={persianFa}
              value={selectedDay ? dateObject(selectedDay) : null}
              onChange={(item) => {
                const single = Array.isArray(item) ? item[0] : item;
                const gregorianKey = single ? new DateObject(single).convert(gregorian).format("YYYY-MM-DD") : "";
                setSelectedDay(gregorianKey);
                onSlotIdChange("");
              }}
              mapDays={({ date }) => ({ disabled: !availableDays.has(new DateObject(date).convert(gregorian).format("YYYY-MM-DD")) })}
              format="YYYY/MM/DD"
              calendarPosition="bottom-right"
              className="purple"
              inputClass="w-full rounded-xl border border-violet-200 bg-white px-3 py-3 text-right text-sm text-slate-900 outline-none focus:border-violet-500"
              placeholder="یک تاریخ از زمان‌های آزاد انتخاب کن"
              disabled={disabled}
            />
          </div>
          {selectedDay ? (
            <div className="space-y-2">
              <p className="text-xs text-slate-700">{jalaliLabel(selectedDay)} — ساعت‌های قابل انتخاب:</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="ساعت مشاوره">
                {daySlots.map((slot) => (
                  <button key={slot.id} type="button" disabled={disabled} onClick={() => onSlotIdChange(slot.id)}
                    aria-pressed={slotId === slot.id}
                    className={slotId === slot.id
                      ? "rounded-xl border border-violet-600 bg-violet-600 px-4 py-2 text-sm font-bold text-white"
                      : "rounded-xl border border-violet-200 bg-white px-4 py-2 text-sm text-slate-800 hover:border-violet-500"}>
                    {slot.time}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          <button type="button" disabled={disabled} onClick={() => { setSelectedDay(""); onSlotIdChange(""); }}
            className="text-xs font-medium text-violet-700 underline underline-offset-4">
            بدون انتخاب زمان؛ با من هماهنگ کنید
          </button>
        </>
      ) : null}
      <div className="border-t border-violet-100 pt-3">
        <label htmlFor="services-attachment" className="block text-xs font-semibold text-slate-700">فایل مرتبط (اختیاری)</label>
        <input id="services-attachment" type="file" disabled={disabled} accept=".pdf,.jpg,.jpeg,.png,.webp"
          className="mt-2 block w-full rounded-xl border border-violet-200 bg-white p-2 text-xs"
          onChange={(event) => {
            const file = event.target.files?.[0] ?? null;
            const validType = file && ["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(file.type);
            if (file && (!validType || file.size > 3 * 1024 * 1024 || file.size === 0)) {
              setFileError("فایل باید PDF یا تصویر JPG، PNG، WEBP و حداکثر ۳ مگابایت باشد.");
              onAttachmentChange(null);
              event.target.value = "";
            } else {
              setFileError("");
              onAttachmentChange(file);
            }
          }}
        />
        {attachment ? <p className="mt-2 text-xs text-emerald-700">فایل انتخاب‌شده: {attachment.name}
          <button type="button" disabled={disabled} className="mr-2 text-violet-700 underline" onClick={() => onAttachmentChange(null)}>حذف فایل</button>
        </p> : null}
        {fileError ? <p className="mt-2 text-xs text-red-700" role="alert">{fileError}</p> : null}
        <p className="mt-1 text-xs text-slate-500">از ارسال رمز عبور، اطلاعات بانکی و مدارک خیلی حساس در این فرم خودداری کن.</p>
      </div>
    </section>
  );
}
