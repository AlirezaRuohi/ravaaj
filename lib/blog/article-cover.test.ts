import assert from "node:assert/strict";
import test from "node:test";
import { blogArticleCoverUpdateSchema } from "./article-store";

test("a cover-only update accepts a published article's media URL without changing its status", () => {
  const body = blogArticleCoverUpdateSchema.parse({
    coverImage: " /media/blog-cover.webp ",
  });
  assert.deepEqual(body, { coverImage: "/media/blog-cover.webp" });
  assert.equal(Object.keys(body).length, 1);

  const external = blogArticleCoverUpdateSchema.parse({
    coverImage: "https://cdn.example.com/blog/cover.webp",
  });
  assert.equal(external.coverImage, "https://cdn.example.com/blog/cover.webp");
});

test("a cover-only update can restore the default auto-generated cover", () => {
  assert.deepEqual(blogArticleCoverUpdateSchema.parse({ coverImage: "" }), { coverImage: "" });
});

test("a cover-only update rejects status changes and other article fields", () => {
  assert.equal(blogArticleCoverUpdateSchema.safeParse({ coverImage: "/media/new.webp", status: "published" }).success, false);
  assert.equal(blogArticleCoverUpdateSchema.safeParse({ coverImage: "/media/new.webp", title: "Changed" }).success, false);
  assert.equal(blogArticleCoverUpdateSchema.safeParse({ coverImage: "/media/new.webp", seoTitle: "Changed" }).success, false);
  assert.equal(blogArticleCoverUpdateSchema.safeParse({}).success, false);
});

test("a cover-only update rejects unsafe or invalid URLs", () => {
  for (const coverImage of ["javascript:alert(1)", "data:image/svg+xml,<svg/>", "file:///tmp/test", "https://" + "a".repeat(1200)]) {
    assert.equal(blogArticleCoverUpdateSchema.safeParse({ coverImage }).success, false, coverImage.slice(0, 20));
  }
  assert.equal(blogArticleCoverUpdateSchema.safeParse({ coverImage: 123 }).success, false);
});
