"use client";

import { useRef, useState, type DragEvent, type ClipboardEvent, type ReactNode } from "react";
import { filesFromClipboard, hasFileDrag } from "@/lib/media/file-intake";

type Props = {
  children: ReactNode;
  onFiles: (files: File[]) => void;
  disabled?: boolean;
  multiple?: boolean;
  className?: string;
  ariaLabel: string;
};

export function FileDropPasteArea({ children, onFiles, disabled = false, multiple = false, className = "", ariaLabel }: Props) {
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);

  function enter(event: DragEvent<HTMLDivElement>) {
    if (disabled || !hasFileDrag(event.dataTransfer.types)) return;
    event.preventDefault();
    dragDepth.current += 1;
    setDragging(true);
  }
  function leave(event: DragEvent<HTMLDivElement>) {
    if (!hasFileDrag(event.dataTransfer.types)) return;
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (!dragDepth.current) setDragging(false);
  }
  function over(event: DragEvent<HTMLDivElement>) {
    if (!disabled && hasFileDrag(event.dataTransfer.types)) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
    }
  }
  function drop(event: DragEvent<HTMLDivElement>) {
    if (!hasFileDrag(event.dataTransfer.types) && !event.dataTransfer.files.length) return;
    event.preventDefault();
    event.stopPropagation();
    dragDepth.current = 0;
    setDragging(false);
    if (disabled) return;
    const files = Array.from(event.dataTransfer.files);
    if (files.length) onFiles(multiple ? files : files.slice(0, 1));
  }
  function paste(event: ClipboardEvent<HTMLDivElement>) {
    if (disabled) return;
    const files = filesFromClipboard(event.clipboardData);
    if (!files.length) return;
    event.preventDefault();
    event.stopPropagation();
    onFiles(multiple ? files : files.slice(0, 1));
  }
  return (
    <div
      className={`${className} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2 ${dragging ? "ring-2 ring-violet-400 ring-offset-2" : ""}`}
      tabIndex={disabled ? -1 : 0}
      role="group"
      aria-label={ariaLabel}
      onDragEnter={enter}
      onDragLeave={leave}
      onDragOver={over}
      onDrop={drop}
      onPaste={paste}
    >
      {children}
    </div>
  );
}
