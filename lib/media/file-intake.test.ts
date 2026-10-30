import assert from "node:assert/strict";
import test from "node:test";
import { filesFromClipboard, hasFileDrag } from "./file-intake";

function clipboard(files: File[], items: Array<{ kind: string; getAsFile: () => File | null }> = []) {
  return { files, items } as unknown as Pick<DataTransfer, "files" | "items">;
}

test("detects file drags without intercepting text", () => {
  assert.equal(hasFileDrag(["Files", "text/plain"]), true);
  assert.equal(hasFileDrag(["text/plain"]), false);
});
test("uses clipboard file list without duplicating items", () => {
  const image = new File(["pixels"], "image.png", { type: "image/png" });
  assert.deepEqual(filesFromClipboard(clipboard([image], [{ kind: "file", getAsFile: () => image }])), [image]);
});
test("accepts clipboard image items", () => {
  const image = new File(["pixels"], "pasted.png", { type: "image/png" });
  assert.deepEqual(filesFromClipboard(clipboard([], [
    { kind: "string", getAsFile: () => null },
    { kind: "file", getAsFile: () => image },
    { kind: "file", getAsFile: () => null },
  ])), [image]);
});
test("does not consume ordinary text paste", () => {
  assert.deepEqual(filesFromClipboard(clipboard([], [{ kind: "string", getAsFile: () => null }])), []);
});
