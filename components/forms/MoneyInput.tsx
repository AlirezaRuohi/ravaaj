"use client";

import { useRef, type ChangeEvent, type InputHTMLAttributes, type KeyboardEvent } from "react";
import { formatMoneyInput, moneyInputDigits } from "@/lib/format/money-input";

type MoneyInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> & {
  value: string | number | null | undefined;
  onValueChange: (rawDigits: string) => void;
};

function cursorPositionForDigitCount(formatted: string, digitCount: number): number {
  if (digitCount <= 0) return 0;
  let encountered = 0;
  for (let index = 0; index < formatted.length; index += 1) {
    if (/\d/.test(formatted[index])) encountered += 1;
    if (encountered === digitCount) return index + 1;
  }
  return formatted.length;
}

export default function MoneyInput({ value, onValueChange, inputMode = "numeric", dir = "ltr", onKeyDown: externalOnKeyDown, ...props }: MoneyInputProps) {
  const pendingFrame = useRef<number | null>(null);

  function updateValue(input: HTMLInputElement, raw: string, digitsBeforeCaret: number) {
    if (pendingFrame.current !== null) window.cancelAnimationFrame(pendingFrame.current);
    onValueChange(raw);
    pendingFrame.current = window.requestAnimationFrame(() => {
      pendingFrame.current = null;
      if (document.activeElement !== input || moneyInputDigits(input.value) !== raw) return;
      const formatted = formatMoneyInput(raw);
      if (input.value !== formatted) input.value = formatted;
      const position = cursorPositionForDigitCount(formatted, digitsBeforeCaret);
      input.setSelectionRange(position, position);
    });
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const cursor = input.selectionStart ?? input.value.length;
    updateValue(input, moneyInputDigits(input.value), moneyInputDigits(input.value.slice(0, cursor)).length);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    externalOnKeyDown?.(event);
    if (event.defaultPrevented) return;
    const input = event.currentTarget;
    if (input.selectionStart !== input.selectionEnd) return;
    const cursor = input.selectionStart;
    if (cursor === null) return;
    if (event.key === "Backspace" && cursor > 0 && /[,٬،]/.test(input.value[cursor - 1])) {
      event.preventDefault();
      const before = moneyInputDigits(input.value.slice(0, cursor));
      const after = moneyInputDigits(input.value.slice(cursor));
      updateValue(input, before.slice(0, -1) + after, Math.max(0, before.length - 1));
    } else if (event.key === "Delete" && /[,٬،]/.test(input.value[cursor] ?? "")) {
      event.preventDefault();
      const before = moneyInputDigits(input.value.slice(0, cursor));
      const after = moneyInputDigits(input.value.slice(cursor));
      updateValue(input, before + after.slice(1), before.length);
    }
  }

  return (
    <input
      {...props}
      type="text"
      inputMode={inputMode}
      dir={dir}
      value={formatMoneyInput(value)}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
    />
  );
}
