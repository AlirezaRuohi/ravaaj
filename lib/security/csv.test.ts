import assert from "node:assert/strict";
import test from "node:test";
import { csvCell } from "./csv";

test("CSV text beginning with spreadsheet formulas is inert", () => {
  for (const prefix of ["=", "+", "-", "@"]) {
    const input = prefix + "HYPERLINK(\"https://example.invalid\",\"open\")";
    assert.equal(csvCell(input), '"' + "'" + input.replaceAll('"', '""') + '"');
  }
});

test("CSV prefix sanitization includes whitespace, RTL marks and control characters", () => {
  for (const prefix of [" ", "\t", "\r", "\n", "\uFEFF", "\u200B", "\u200F", "\u202E", " \t"]) {
    const input = prefix + "=2+2";
    assert.equal(csvCell(input), '"' + "'" + input.replaceAll('"', '""') + '"');
  }
  assert.equal(csvCell("\tordinary text"), '"\'\tordinary text"');
});

test("CSV keeps normal text quoted and escapes commas, quotes and newlines", () => {
  assert.equal(csvCell('literal "quoted", value'), '"literal ""quoted"", value"');
  assert.equal(csvCell("کلیک از گوگل"), '"کلیک از گوگل"');
  assert.equal(csvCell("نام\nعادی"), '"نام\nعادی"');
  assert.equal(csvCell(null), '""');
  assert.equal(csvCell(-123), '"-123"');
  assert.equal(csvCell(42), '"42"');
});
