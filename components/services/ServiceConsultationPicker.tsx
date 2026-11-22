"use client";

import { useState } from "react";
import { CalendarDays, ChevronLeft, ShieldCheck, X } from "lucide-react";
import { ServiceConsultationSchedule } from "./ServiceConsultationFields";
import { useServiceRequestDialog } from "./useServiceRequestDialog";
import ui from "./ServiceRequestDialog.module.css";

type Props = { slotId: string; onSlotIdChange: (id: string) => void; disabled?: boolean };

export function ServiceConsultationPicker({ slotId, onSlotIdChange, disabled = false }: Props) {
  const { dialogRef, openDialog, closeDialog } = useServiceRequestDialog();
  const [hasOpened, setHasOpened] = useState(false);
  const [selectedLabel, setSelectedLabel] = useState("");
  const hasSelection = Boolean(slotId && selectedLabel);

  function openPicker() {
    if (disabled) return;
    setHasOpened(true);
    openDialog();
  }

  function clearSelection() {
    onSlotIdChange("");
    setSelectedLabel("");
  }

  return (
    <div className={ui.pickerField}>
      <button type="button" className={ui.pickerTrigger} onClick={openPicker} disabled={disabled}
        aria-haspopup="dialog" aria-label={hasSelection ? "تغییر زمان تماس انتخاب‌شده" : "انتخاب زمان مناسب تماس"}>
        <span className={ui.pickerTriggerIcon} aria-hidden="true"><CalendarDays size={21} /></span>
        <span className={ui.pickerTriggerCopy}>
          <strong>{hasSelection ? "زمان تماس انتخاب‌شده" : "انتخاب زمان مناسب تماس"}</strong>
          <span>{hasSelection ? selectedLabel : "اختیاری"}</span>
        </span>
        <ChevronLeft className={ui.pickerTriggerChevron} size={20} aria-hidden="true" />
      </button>

      <dialog ref={dialogRef} className={ui.scheduleDialog}
        aria-labelledby="service-schedule-title"
        onCancel={(event) => { event.preventDefault(); event.stopPropagation(); closeDialog(); }}
        onClick={(event) => { if (event.target === event.currentTarget) closeDialog(); }}>
        <div className={ui.scheduleDialogFrame} dir="rtl">
          <header className={ui.scheduleDialogHeader}>
            <div className={ui.titleGroup}>
              <span className={ui.titleIcon} aria-hidden="true"><CalendarDays size={22} /></span>
              <h3 id="service-schedule-title">انتخاب زمان تماس</h3>
            </div>
            <button type="button" className={ui.close} onClick={closeDialog} aria-label="بستن انتخاب زمان">
              <X size={19} aria-hidden="true" />
            </button>
          </header>
          <div className={ui.scheduleDialogBody}>
            {hasOpened ? (
              <ServiceConsultationSchedule
                slotId={slotId}
                onSlotIdChange={onSlotIdChange}
                onTimeSelected={(slot) => {
                  const dateLabel = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
                    year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Tehran"
                  }).format(new Date(slot.day + "T12:00:00Z"));
                  const timeLabel = slot.time.replace(/[0-9]/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]);
                  setSelectedLabel(dateLabel + "، ساعت " + timeLabel);
                }}
              />
            ) : null}
          </div>
          <footer className={ui.scheduleDialogFooter}>
            <button type="button" className={ui.scheduleConfirm} onClick={closeDialog} disabled={!slotId}>
              تأیید زمان
            </button>
            {slotId ? (
              <button type="button" className={ui.scheduleClear} onClick={clearSelection}>حذف انتخاب</button>
            ) : (
              <button type="button" className={ui.scheduleClear} onClick={closeDialog}>بازگشت به فرم</button>
            )}
          </footer>
        </div>
      </dialog>
    </div>
  );
}

export function ServiceRequestPrivacyNote() {
  return (
    <div className={ui.privacyCompact}>
      <ShieldCheck size={16} aria-hidden="true" />
      <span>اطلاعات شما فقط برای بررسی درخواست و هماهنگی استفاده می‌شود.</span>
    </div>
  );
}
