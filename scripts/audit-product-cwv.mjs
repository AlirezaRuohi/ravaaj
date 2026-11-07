#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { parsePageSpeedResult, CWV_THRESHOLDS } from "../lib/seo/product-web-vitals.mjs";

const args = process.argv.slice(2);
const option = (flag) => args[args.indexOf(flag) + 1];
const file = option("--input");
const url = option("--url");
const strategy = option("--strategy") || "mobile";
const help = () => process.stderr.write("Usage: node scripts/audit-product-cwv.mjs --url https://www.ravaaj.ir/products [--strategy mobile|desktop]\n  or: node scripts/audit-product-cwv.mjs --input pagespeed-response.json\n");
if (args.includes("--help")) { help(); process.exit(0); }
if (!file && !url) { help(); process.exit(2); }
if (!["mobile", "desktop"].includes(strategy)) { help(); process.exit(2); }

try {
  let response;
  if (file) {
    response = JSON.parse(readFileSync(file, "utf8"));
  } else {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || !["www.ravaaj.ir", "ravaaj.ir"].includes(parsed.hostname))
      throw new Error("Only official production URLs may be audited (Preview has noindex / no real CrUX field data)");
    const request = new URL("https://www.googleapis.com/pagespeedonline/v5/runPagespeed");
    request.searchParams.set("url", parsed.href);
    request.searchParams.set("strategy", strategy);
    request.searchParams.append("category", "performance");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    try {
      const res = await fetch(request, { signal: controller.signal });
      response = await res.json();
      if (!res.ok) throw new Error(`PageSpeed HTTP ${res.status}: ${response?.error?.message || "unavailable or rate-limited"}`);
    } finally {
      clearTimeout(timer);
    }
  }

  const data = parsePageSpeedResult(response);
  const units = { LCP: "ms", INP: "ms", CLS: "" };
  process.stdout.write(`Page: ${data.page || "unknown"} | strategy: ${strategy}\n`);
  for (const metric of ["LCP", "INP", "CLS"]) {
    const value = data.field.values[metric];
    const origin = data.originField.values[metric];
    const lab = data.lab.values[metric];
    process.stdout.write(`${metric}: URL p75=${value === null ? "NO DATA" : value + units[metric]} | origin p75=${origin === null ? "NO DATA" : origin + units[metric]} | lab=${lab == null ? "NO DATA" : lab + units[metric]} | target ≤${CWV_THRESHOLDS[metric]} | ${data.verdict[metric]}\n`);
  }
  process.stdout.write(`Lighthouse TBT (NOT real INP): ${data.lab.values.TBT == null ? "NO DATA" : data.lab.values.TBT + "ms"}\n`);
  process.stdout.write("Note: A missing URL-level CrUX sample is not a passing Core Web Vitals result. Test real users separately by mobile/desktop.\n");
} catch (error) {
  process.stderr.write(`CWV audit unavailable: ${error instanceof Error ? error.message : "unknown error"}\n`);
  process.exitCode = 1;
}
