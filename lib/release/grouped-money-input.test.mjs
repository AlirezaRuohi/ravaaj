import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import typescript from "typescript";

const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");
const source = read("lib/format/money-input.ts");
const compiled = typescript.transpileModule(source, { compilerOptions: { module: typescript.ModuleKind.ESNext, target: typescript.ScriptTarget.ES2022 } }).outputText;
const { formatMoneyInput, moneyInputDigits } = await import("data:text/javascript;base64," + Buffer.from(compiled).toString("base64"));

test("money grouping accepts English, Persian, Arabic and pasted separators without changing the underlying amount", () => {
  for (const [raw, expected] of [
    ["", ""], ["0", "0"], ["123", "123"], ["1000", "1,000"], ["1000000", "1,000,000"],
    ["۱۲۳۴۵۶۷۸۹", "123,456,789"], ["١٢٣٤٥٦٧", "1,234,567"], ["1,200,000", "1,200,000"],
    ["۱٬۲۳۴٬۵۶۷", "1,234,567"], ["۱۲۳،۴۵۶", "123,456"], ["0000123", "0,000,123"],
  ]) {
    assert.equal(formatMoneyInput(raw), expected, raw);
    assert.equal(moneyInputDigits(formatMoneyInput(raw)), moneyInputDigits(raw), raw);
  }
});

test("money display leaves historical descriptive prices intact until edited", () => {
  assert.equal(formatMoneyInput("توافقی"), "توافقی");
  assert.equal(formatMoneyInput("رایگان"), "رایگان");
  assert.equal(formatMoneyInput(null), "");
  assert.equal(formatMoneyInput(1250000), "1,250,000");
});

test("shared component preserves raw digits, caret and separator deletion instead of submitting commas", () => {
  const input = read("components/forms/MoneyInput.tsx");
  assert.match(input, /onValueChange\(raw\)/);
  assert.match(input, /moneyInputDigits\(input.value.slice\(0, cursor\)\)/);
  assert.match(input, /cursorPositionForDigitCount/);
  assert.match(input, /onKeyDown=\{handleKeyDown\}/);
  assert.match(input, /event.key === "Backspace"/);
  assert.match(input, /event.key === "Delete"/);
});

test("finance entry points preserve grouped amount inputs without submitting formatted values", () => {
  const sources = [
    "components/creator/CampaignSubmitForm.tsx",
    "components/needs/NeedSubmitForm.tsx",
    "app/admin/_components/AdminNeedSubmitForm.tsx",
    "app/admin/_components/ContentAdminClient.tsx",
    "app/admin/_components/ActionHub.tsx",
    "app/admin/rawag-plus/RawagPlusAdminClient.tsx",
    "app/(dashboard)/me/_components/DashboardShared.tsx",
    "app/needs/[slug]/NeedDetailsClient.tsx",
    "app/needs/[slug]/NeedDetailsClient.tsx",
  ];
  for (const path of sources) {
    const code = read(path);
    assert.match(code, /import MoneyInput from "@\/components\/forms\/MoneyInput";/, path);
    assert.match(code, /<MoneyInput\b/, path);
  }
  assert.match(read("app/admin/_components/ContentAdminClient.tsx"), /onValueChange=\{\(v\) => set\("targetAmount", v\)\}/);
  assert.match(read("app/admin/rawag-plus/RawagPlusAdminClient.tsx"), /monthlyPrice: Number\(price\)/);
  const wallet = read("app/(dashboard)/me/_components/WalletDashboardPanel.tsx");
  assert.match(wallet, /parseLocalizedIntegerAmount\(amountInput/);
  assert.match(wallet, /value=\{amountInput\}/);
  assert.match(wallet, /setAmountInput\(preset\.toLocaleString\("fa-IR"\)\)/);
  assert.match(wallet, /body: JSON\.stringify\(\{ amount: validatedAmount \}\)/);
});
