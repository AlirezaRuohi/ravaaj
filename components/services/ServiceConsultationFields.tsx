"use client";

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Upload, FileText } from "lucide-react";
import ui from "./ServiceRequestDialog.module.css";

type AttachmentProps = { attachment: File | null; onAttachmentChange: (file: File | null) => void; disabled?: boolean };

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
