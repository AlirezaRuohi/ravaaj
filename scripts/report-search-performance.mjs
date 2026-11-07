#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { buildSearchPerformanceReport, renderSearchPerformanceMarkdown } from "../lib/seo/search-performance.mjs";

const args = process.argv.slice(2);
const option = (flag) => args[args.indexOf(flag) + 1];
const file = option("--input");
const end = option("--end");
if (!file || !end || args.includes("--help")) {
  process.stderr.write("Usage: node scripts/report-search-performance.mjs --input path/to/gsc-rows.json --end YYYY-MM-DD\n");
  process.stderr.write("Input: Google Search Console export array of {date,page,clicks,impressions,position} (never credentials).\n");
  process.exit(args.includes("--help") ? 0 : 2);
}
try {
  const source = JSON.parse(readFileSync(file, "utf8"));
  const rows = Array.isArray(source) ? source : source.data;
  const result = buildSearchPerformanceReport(rows, end);
  process.stdout.write(renderSearchPerformanceMarkdown(result));
} catch (error) {
  process.stderr.write(`Search Console report failed: ${error instanceof Error ? error.message : "unknown error"}\n`);
  process.exitCode = 1;
}
