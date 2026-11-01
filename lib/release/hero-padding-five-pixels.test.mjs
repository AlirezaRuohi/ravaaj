import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("homepage hero keeps responsive spacing and gains exactly five pixels at each breakpoint", () => {
  const source = readFileSync("components/Banner/banner.tsx", "utf8");
  assert.match(source, /id="ravaj-hero"/);
  for (const utility of ["pt-[85px]", "sm:pt-[125px]", "md:pt-[105px]", "lg:pt-[105px]", "xl:pt-[65px]"]) {
    assert.ok(source.includes(utility), `Missing ${utility}`);
  }
  for (const utility of ["pb-10", "sm:pb-12", "md:pb-12", "lg:pb-14", "xl:pb-14"]) {
    assert.ok(source.includes(utility), `Changed original bottom padding ${utility}`);
  }
});
