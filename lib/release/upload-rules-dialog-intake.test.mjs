import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("upload rules dialog accepts pasted or dropped files while its portal is open", () => {
  const source = readFileSync("components/media/UploadRulesDialog.tsx", "utf8");
  assert.match(source, /document\.addEventListener\("paste", handlePaste, true\)/);
  assert.match(source, /document\.addEventListener\("dragover", handleDragOver, true\)/);
  assert.match(source, /document\.addEventListener\("drop", handleDrop, true\)/);
  assert.match(source, /filesFromClipboard\(event\.clipboardData\)/);
  assert.match(source, /hasFileDrag\(event\.dataTransfer\.types\)/);
  assert.match(source, /if \(!files\.length \|\| loading \|\| !capabilityEnabled\) return/);
  assert.match(source, /validateUploadFile\(file, \{ \.\.\.rule, maxBytes: effectiveMaxBytes \}\)/);
  assert.match(source, /onClose\(\);\s*onFiles\(selected\);/);
  assert.match(source, /document\.removeEventListener\("drop", handleDrop, true\)/);
});

test("product badge and product media both hand off dialog files to their existing upload handlers", () => {
  const source = readFileSync("components/creator/ProductSubmitForm.tsx", "utf8");
  assert.match(source, /onFiles=\{\(files\) => \{ void uploadBadgeImage\(files\[0\]\); \}\}/);
  for (const [key, handler] of [["icon", "uploadIcon"], ["cover", "uploadCover"], ["gallery", "uploadGallery"], ["video", "uploadVideo"]]) {
    assert.ok(source.includes(`uploadRule?.rule.key === "${key}"`), key);
    assert.ok(source.includes(`void ${handler}(`), handler);
  }
});
