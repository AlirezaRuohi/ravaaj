"use client";

import { useState } from "react";
import { RawagSelect } from "@/components/forms/RawagSelect";

const options = [
  { value: "product", label: "محصول" },
  { value: "service", label: "خدمت" },
  ...Array.from({ length: 28 }, (_, index) => ({
    value: `additional-${index + 1}`,
    label: `گزینه آزمایشی بلند شماره ${index + 1}`,
  })),
];

export default function Phase8SelectFixture() {
  const [type, setType] = useState("product");
  return (
    <div data-testid="phase8-select-fixture" className="min-w-0 max-w-full">
      <RawagSelect label="نوع محتوا" value={type} onChange={setType} options={options} />
      <output data-testid="phase8-selected" className="mt-2 block text-xs font-bold text-violet-700">{type}</output>
    </div>
  );
}
