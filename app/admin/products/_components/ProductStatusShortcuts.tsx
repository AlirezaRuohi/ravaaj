import { Button } from "../../_components/AdminPrimitives";

const choices = [
  { value: "", label: "همه محصولات" },
  { value: "pending_review", label: "در صف بررسی" },
  { value: "needs_edit", label: "نیازمند اصلاح" },
  { value: "published", label: "منتشرشده" },
  { value: "draft", label: "پیش‌نویس" },
] as const;

export function ProductStatusShortcuts({ value, onChange }: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div role="group" aria-label="فیلتر سریع وضعیت محصول" className="flex flex-wrap gap-2">
      {choices.map((choice) => (
        <Button
          key={choice.value}
          type="button"
          size="sm"
          variant={value === choice.value ? "primary" : "secondary"}
          aria-pressed={value === choice.value}
          onClick={() => onChange(choice.value)}
        >
          {choice.label}
        </Button>
      ))}
    </div>
  );
}
