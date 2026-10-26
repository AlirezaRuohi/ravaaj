import assert from "node:assert/strict";
import test from "node:test";
import { validateProductSubmissionStep } from "./submission-validation";

const mediaIssues = (coverImageUrl: unknown, galleryUrls: unknown, requirePublicationFields = true) =>
  validateProductSubmissionStep({ coverImageUrl, galleryUrls }, 2, { requirePublicationFields });

test("product review requires both cover and a separate gallery image", () => {
  const issues = mediaIssues("", []);
  assert.deepEqual(issues.map((issue) => issue.field), ["coverImageUrl", "galleryUrls"]);
});

test("product review rejects a missing cover even if gallery exists", () => {
  assert.deepEqual(mediaIssues("", ["https://cdn.example.com/detail.webp"]).map((issue) => issue.field), ["coverImageUrl"]);
});

test("product review rejects a gallery with only the same image as cover", () => {
  const cover = "https://cdn.example.com/cover.webp";
  assert.deepEqual(mediaIssues(cover, [cover, " "]).map((issue) => issue.field), ["galleryUrls"]);
});

test("product review accepts a cover and at least one different gallery image", () => {
  const cover = "https://cdn.example.com/cover.webp";
  assert.deepEqual(mediaIssues(cover, [cover, "https://cdn.example.com/screenshot.webp"]), []);
});

test("drafts can be saved without images", () => {
  assert.deepEqual(mediaIssues("", [], false), []);
});
