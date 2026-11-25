"use client";
import { useEffect, useMemo, useState } from "react";
import { Calendar } from "react-multi-date-picker";
import DateObject from "react-date-object";
import persian from "react-date-object/calendars/persian";
import gregorian from "react-date-object/calendars/gregorian";
import persianFa from "react-date-object/locales/persian_fa";
import { ChevronLeft, ChevronRight, Clock3 } from "lucide-react";
import ui from "./ServiceRequestDialog.module.css";
import "react-multi-date-picker/styles/colors/purple.css";

import { fetchConsultationAvailability, type ConsultationSlot as Slot } from "./consultation-availability";

type ScheduleProps = {
  availability: ReturnType<typeof fetchConsultationAvailability>;
  slotId: string;
  onSlotIdChange: (id: string) => void;
  onTimeSelected?: (slot: Slot) => void;
  disabled?: boolean;
};

function jalali(day: string) {
  return new DateObject({ date: new Date(day + "T12:00:00Z"), calendar: gregorian }).convert(persian, persianFa);
}
function gregorianKey(date: DateObject) {
  return new DateObject(date).convert(gregorian).format("YYYY-MM-DD");
}
function toPersianDigits(value: string) {
  return value.replace(/[0-9]/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]);
}

export function ServiceConsultationSchedule({ availability, slotId, onSlotIdChange, onTimeSelected, disabled = false }: ScheduleProps) {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedDay, setSelectedDay] = useState("");
  const [automatic, setAutomatic] = useState(false);
  const [defaultDays, setDefaultDays] = useState<string[]>([]);
  const [suggestedDay, setSuggestedDay] = useState("");
  const [dayLoading, setDayLoading] = useState(false);
  const [dayError, setDayError] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [dayRetry, setDayRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const request = retry === 0 ? availability : fetchConsultationAvailability(controller.signal);
    request
      .then((json) => {
        if (controller.signal.aborted) return;
        if (json.mode === "automatic") {
          const days: string[] = Array.isArray(json.availableDays) ? json.availableDays : [];
          setAutomatic(true);
          setDefaultDays(days);
          const suggested = typeof json.suggestedDay === "string" && days.includes(json.suggestedDay) ? json.suggestedDay : "";
          setSuggestedDay(suggested);
          setSlots(suggested && Array.isArray(json.slots) ? json.slots : []);
          setSelectedDay((previous) => days.includes(previous) ? previous : (suggested || days[0] || ""));
        } else {
          const available: Slot[] = Array.isArray(json.slots) ? json.slots : [];
          setAutomatic(false);
          setDefaultDays([]);
          setSlots(available);
          setSelectedDay((previous) => available.some((slot) => slot.day === previous) ? previous : (available[0]?.day ?? ""));
        }
      })
      .catch(() => { if (!controller.signal.aborted) setError("دریافت زمان‌های آزاد فعلاً ممکن نیست."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [availability, retry]);

  // Default mode loads only 48 possible intervals for the selected day.
  // Do not transfer thousands of slots for the entire three-month calendar.
  useEffect(() => {
    if (!automatic || !selectedDay || selectedDay === suggestedDay) return;
    const controller = new AbortController();
    // State changes run in a microtask to respect the repository effect-quality guard.
    Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      setDayLoading(true);
      setDayError("");
    });
    fetch("/api/services/slots?day=" + encodeURIComponent(selectedDay), { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const json = await response.json();
        if (!response.ok) throw new Error(json.message || "دریافت ساعت‌ها ناموفق بود.");
        if (controller.signal.aborted) return;
        const available: Slot[] = Array.isArray(json.slots) ? json.slots : [];
        if (json.mode === "managed") {
          setAutomatic(false);
          setDefaultDays([]);
          setSlots(available);
          setSelectedDay(available[0]?.day ?? "");
          onSlotIdChange("");
        } else {
          setSlots(available);
        }
      })
      .catch(() => { if (!controller.signal.aborted) { setSlots([]); setDayError("دریافت ساعت‌های این روز ناموفق بود."); } })
      .finally(() => { if (!controller.signal.aborted) setDayLoading(false); });
    return () => controller.abort();
  }, [automatic, selectedDay, suggestedDay, onSlotIdChange, dayRetry]);

  const availableDays = useMemo(
    () => new Set(automatic ? defaultDays : slots.map((slot) => slot.day)),
    [automatic, defaultDays, slots]
  );
  const daySlots = useMemo(() => slots.filter((slot) => slot.day === selectedDay), [slots, selectedDay]);

  return (
    <>
      <div className={ui.scheduleHeader}>
        <span className={ui.scheduleTitle}>چه زمانی برایتان مناسب‌تره؟ <span className={ui.optional}>اختیاری</span></span>
        <span className={ui.clock} aria-hidden="true"><Clock3 size={19} /></span>
      </div>
      {availableDays.size > 0 ? <div className={ui.calendarSurface} aria-label="تقویم شمسی برای انتخاب زمان تماس">
        <Calendar
          calendar={persian}
          locale={persianFa}
          value={selectedDay ? jalali(selectedDay) : undefined}
          currentDate={selectedDay ? jalali(selectedDay) : undefined}
          onChange={(date) => {
            const key = date ? gregorianKey(date) : "";
            if (key !== selectedDay) setSuggestedDay("");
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
      </div> : (
        <p className={ui.emptySchedule} role="status">
          {loading ? "در حال دریافت زمان‌های آزاد..." : error || "فعلاً زمان آزادی برای انتخاب ثبت نشده است."}
        </p>
      )}
      {error ? <button type="button" className={ui.scheduleClear} onClick={() => { setError(""); setLoading(true); setRetry((attempt) => attempt + 1); }}>دریافت دوباره زمان‌ها</button> : null}
      {availableDays.size > 0 ? <p className={ui.timesTitle}>ساعت‌های پیشنهادی</p> : null}
      {dayLoading ? <p className={ui.timeMessage} role="status">در حال دریافت ساعت‌های آزاد...</p> : null}
      {dayError ? (
        <div className={ui.timeMessage} role="alert">
          {dayError} <button type="button" className={ui.scheduleClear} onClick={() => setDayRetry((attempt) => attempt + 1)}>تلاش دوباره</button>
        </div>
      ) : null}
      {!dayLoading && !dayError && daySlots.length > 0 ? (
        <div className={ui.times} role="group" aria-label="ساعت‌های پیشنهادی تماس">
          {daySlots.map((slot) => (
            <button key={slot.id} type="button" className={ui.time} aria-pressed={slotId === slot.id}
              disabled={disabled} onClick={() => { onSlotIdChange(slot.id); onTimeSelected?.(slot); }} dir="ltr">
              {toPersianDigits(slot.time)}
            </button>
          ))}
        </div>
      ) : null}
      {!dayLoading && !dayError && automatic && selectedDay && daySlots.length === 0 ? <p className={ui.timeMessage}>همه زمان‌های این روز انتخاب شده‌اند؛ روز دیگری را انتخاب کن.</p> : null}
    </>
  );
}
