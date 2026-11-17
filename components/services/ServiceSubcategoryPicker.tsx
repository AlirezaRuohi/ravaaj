"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronDown } from "lucide-react";
import styles from "./ServiceSubcategoryPicker.module.css";

type SubcategoryOption = { value: string; label: string };
type Props = {
  value: string;
  onChange: (value: string) => void;
  options: SubcategoryOption[];
  disabled?: boolean;
};

export default function ServiceSubcategoryPicker({ value, onChange, options, disabled = false }: Props) {
  const controlId = useId();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const choices = [{ value: "", label: "مطمئن نیستم و نیاز به مشاوره دارم" }, ...options, { value: "سایر", label: "سایر" }];
  const selectedIndex = Math.max(0, choices.findIndex((option) => option.value === value));
  const selectedText = choices[selectedIndex].label;

  useEffect(() => {
    if (!expanded) return;
    function outside(event: PointerEvent | FocusEvent) {
      if (event.target instanceof Node && !wrapperRef.current?.contains(event.target)) setExpanded(false);
    }
    function closeWithEscape(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setExpanded(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", closeWithEscape, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", closeWithEscape, true);
    };
  }, [expanded]);

  useEffect(() => {
    if (!expanded) return;
    listRef.current?.querySelector<HTMLElement>(`[data-option-index="${activeIndex}"]`)?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, expanded]);

  function toggle() {
    if (disabled) return;
    setActiveIndex(selectedIndex);
    setExpanded((isOpen) => !isOpen);
  }

  function select(valueToSelect: string) {
    onChange(valueToSelect);
    setExpanded(false);
    triggerRef.current?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Home" || event.key === "End") {
      event.preventDefault();
      if (!expanded) {
        setActiveIndex(selectedIndex);
        setExpanded(true);
        return;
      }
      if (event.key === "Home") setActiveIndex(0);
      else if (event.key === "End") setActiveIndex(choices.length - 1);
      else setActiveIndex((current) => (current + (event.key === "ArrowDown" ? 1 : -1) + choices.length) % choices.length);
    } else if ((event.key === "Enter" || event.key === " ") && expanded) {
      event.preventDefault();
      select(choices[activeIndex].value);
    } else if (event.key === "Escape" && expanded) {
      event.preventDefault();
      setExpanded(false);
    }
  }

  return (
    <div className={`${styles.field} ${expanded ? styles.expanded : ""}`} ref={wrapperRef}>
      <label id={`${controlId}-label`} htmlFor={controlId} className={styles.label}>زیرگروه <span>(اختیاری)</span></label>
      <button
        id={controlId}
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={expanded}
        aria-controls={`${controlId}-list`}
        aria-labelledby={`${controlId}-label`}
        aria-activedescendant={expanded ? `${controlId}-choice-${activeIndex}` : undefined}
        className={`${styles.trigger} ${expanded ? styles.open : ""}`}
        onClick={toggle}
        onKeyDown={onKeyDown}
        disabled={disabled}
      >
        <span className={styles.selected} title={selectedText}>{selectedText}</span>
        <ChevronDown size={19} aria-hidden="true" className={styles.chevron} />
      </button>
      {expanded ? (
        <div id={`${controlId}-list`} ref={listRef} role="listbox" aria-labelledby={`${controlId}-label`} className={styles.options}>
          {choices.map((option, index) => (
            <button
              id={`${controlId}-choice-${index}`}
              key={option.value}
              data-option-index={index}
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={option.value === value}
              onPointerEnter={() => setActiveIndex(index)}
              onClick={() => select(option.value)}
              className={`${styles.option} ${option.value === value ? styles.chosen : ""} ${activeIndex === index ? styles.active : ""}`}
            >
              <span>{option.label}</span>
              {option.value === value ? <Check size={17} aria-hidden="true" /> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
