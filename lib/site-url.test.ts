import assert from "node:assert/strict";
import test from "node:test";
import { getPublicSiteUrl } from "./site-url";

test("legacy Rawag origins resolve to the canonical Ravaaj domain", () => {
  const original = process.env.NEXT_PUBLIC_SITE_URL;

  try {
    process.env.NEXT_PUBLIC_SITE_URL = "https://rawag.ir";
    assert.equal(getPublicSiteUrl(), "https://www.ravaaj.ir");

    process.env.NEXT_PUBLIC_SITE_URL = "https://www.rawag.ir/path";
    assert.equal(getPublicSiteUrl(), "https://www.ravaaj.ir");

    process.env.NEXT_PUBLIC_SITE_URL = "https://ravaaj.ir/";
    assert.equal(getPublicSiteUrl(), "https://www.ravaaj.ir");

    process.env.NEXT_PUBLIC_SITE_URL = "https://www.ravaaj.ir/";
    assert.equal(getPublicSiteUrl(), "https://www.ravaaj.ir");

    process.env.NEXT_PUBLIC_SITE_URL = "https://rawag-preview.vercel.app/path";
    assert.equal(getPublicSiteUrl(), "https://rawag-preview.vercel.app");

    process.env.NEXT_PUBLIC_SITE_URL = "not-a-url";
    assert.equal(getPublicSiteUrl(), "https://www.ravaaj.ir");

    delete process.env.NEXT_PUBLIC_SITE_URL;
    assert.equal(getPublicSiteUrl(), "https://www.ravaaj.ir");
  } finally {
    if (original === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = original;
  }
});
