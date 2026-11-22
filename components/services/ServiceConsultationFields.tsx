"use client";
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Calendar } from "react-multi-date-picker";
import DateObject from "react-date-object";
import persian from "react-date-object/calendars/persian";
import gregorian from "react-date-object/calendars/gregorian";
import persianFa from "react-date-object/locales/persian_fa";
import { ChevronLeft, ChevronRight, Clock3, Upload, ShieldCheck, FileText } from "lucide-react";
import ui from "./ServiceRequestDialog.module.css";
import "react-multi-date-picker/styles/colors/purple.css";

type Slot = { id: string; day: string; time: string; startsAt: string; endsAt: string };
type ScheduleProps = { slotId: string; onSlotIdChange: (id: string) => void; disabled?: boolean };
type AttachmentProps = { attachment: File | null; onAttachmentChange: (file: File | null) => void; disabled?: boolean };
type LegacyProps = ScheduleProps & AttachmentProps;

function jalali(day: string) {
  return new DateObject({ date: new Date(day + "T12:00:00Z"), calendar: gregorian }).convert(persian, persianFa);
}
function gregorianKey(date: DateObject) {
  return new DateObject(date).convert(gregorian).format("YYYY-MM-DD");
}
function toPersianDigits(value: string) {
  return value.replace(/[0-9]/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]);
}

export function ServiceConsultationSchedule({ slotId, onSlotIdChange, disabled = false }: ScheduleProps) {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedDay, setSelectedDay] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/services/slots", { cache: "no-store" })
      .then(async (response) => {
        const json = await response.json();
        if (!response.ok) throw new Error(json.message || "دریافت زمان‌ها ناموفق بود.");
        const available: Slot[] = Array.isArray(json.slots) ? json.slots : [];
        if (!active) return;
        setSlots(available);
        setSelectedDay((old) => available.some((slot) => slot.day === old) ? old : (available[0]?.day ?? ""));
      })
      .catch(() => { if (active) setError("دریافت زمان‌های آزاد فعلاً ممکن نیست."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const availableDays = useMemo(() => new Set(slots.map((slot) => slot.day)), [slots]);
  const daySlots = useMemo(() => slots.filter((slot) => slot.day === selectedDay), [slots, selectedDay]);

  return (
    <>
      <div className={ui.scheduleHeader}>
        <span className={ui.scheduleTitle}>چه زمانی برایتان مناسب‌تره؟ <span className={ui.optional}>اختیاری</span></span>
        <span className={ui.clock} aria-hidden="true"><Clock3 size={19} /></span>
      </div>
      <div className={ui.calendarSurface} aria-label="تقویم شمسی برای انتخاب زمان تماس">
        <Calendar
          calendar={persian}
          locale={persianFa}
          value={selectedDay ? jalali(selectedDay) : undefined}
          currentDate={selectedDay ? jalali(selectedDay) : undefined}
          onChange={(date) => {
            const key = date ? gregorianKey(date) : "";
            setSelectedDay(key);
            onSlotIdChange("");
          }}
          mapDays={({ date }) => ({ disabled: disabled || !availableDays.has(gregorianKey(date)) })}
          renderButton={(direction: string, handleClick: () => void, unavailable?: boolean) => (
            <button type="button" className={ui.navArrow} onClick={handleClick} disabled={disabled || unavailable}
              aria-label={direction === "right" ? "ماه بعد" : "ماه قبل"}>
              {direction === "right" ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
            </button>
          )}
          className="purple"
          shadow={false}
          weekStartDayIndex={0}
        />
      </div>
      <p className={ui.timesTitle}>ساعت‌های پیشنهادی</p>
      {loading ? <p className={ui.timeMessage} role="status">در حال دریافت زمان‌های آزاد...</p> : null}
      {error ? <p className={ui.timeMessage} role="status">{error}</p> : null}
      {!loading && !error && slots.length === 0 ? <p className={ui.timeMessage}>فعلاً زمان آزادی برای انتخاب ثبت نشده است.</p> : null}
      {daySlots.length > 0 ? (
        <div className={ui.times} role="group" aria-label="ساعت‌های پیشنهادی تماس">
          {daySlots.map((slot) => (
            <button key={slot.id} type="button" className={ui.time} aria-pressed={slotId === slot.id}
              disabled={disabled} onClick={() => onSlotIdChange(slot.id)} dir="ltr">
              {toPersianDigits(slot.time)}
            </button>
          ))}
        </div>
      ) : null}
      <div className={ui.infoNote}>
        <ShieldCheck size={18} aria-hidden="true" />
        <span>اطلاعات شما فقط برای بررسی درخواست و هماهنگی استفاده می‌شود.</span>
      </div>
    </>
  );
}

export function ServiceConsultationAttachment({ attachment, onAttachmentChange, disabled = false }: AttachmentProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState("");
  const [dragging, setDragging] = useState(false);

  function selectFile(file: File | null) {
    if (file && (!["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size === 0 || file.size > 3 * 1024 * 1024)) {
      setFileError("فایل باید PDF، JPG، PNG یا WEBP و حداکثر ۳ مگابایت باشد.");
      onAttachmentChange(null);
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    setFileError("");
    onAttachmentChange(file);
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    if (!disabled) selectFile(event.dataTransfer.files?.[0] ?? null);
  }

  function onChange(event: ChangeEvent<HTMLInputElement>) {
    selectFile(event.target.files?.[0] ?? null);
  }

  function removeFile() {
    onAttachmentChange(null);
    setFileError("");
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div className={ui.field}>
      <span className={ui.uploadLabel}>فایل مرتبط (اختیاری)</span>
      <label htmlFor="services-attachment" className={ui.uploadBox} data-dragging={dragging}
        onDragOver={(event) => { event.preventDefault(); if (!disabled) setDragging(true); }}
        onDragLeave={() => setDragging(false)} onDrop={onDrop}>
        <span className={ui.uploadIcon}><Upload size={20} aria-hidden="true" /></span>
        <span className={ui.uploadCopy}>
          <strong>فایل پروژه یا توضیحات تکمیلی</strong>
          <small>PDF یا تصویر، حداکثر ۳ مگابایت</small>
        </span>
        <span className={ui.uploadPick}>انتخاب فایل</span>
      </label>
      <input ref={inputRef} id="services-attachment" className={ui.visuallyHidden} type="file"
        accept=".pdf,.jpg,.jpeg,.png,.webp" disabled={disabled} onChange={onChange} />
      {attachment ? (
        <div className={ui.fileSelected}>
          <FileText size={15} aria-hidden="true" />
          <span className={ui.fileSelectedName} title={attachment.name}>{attachment.name}</span>
          <button type="button" className={ui.fileRemove} disabled={disabled} onClick={removeFile}>حذف فایل</button>
        </div>
      ) : null}
      {fileError ? <p className={ui.fileError} role="alert">{fileError}</p> : null}
    </div>
  );
}

// Backwards-compatible export for other service surfaces.
export function ServiceConsultationFields(props: LegacyProps) {
  return (
    <div className="space-y-4">
      <ServiceConsultationSchedule slotId={props.slotId} onSlotIdChange={props.onSlotIdChange} disabled={props.disabled} />
      <ServiceConsultationAttachment attachment={props.attachment} onAttachmentChange={props.onAttachmentChange} disabled={props.disabled} />
    </div>
  );
}
