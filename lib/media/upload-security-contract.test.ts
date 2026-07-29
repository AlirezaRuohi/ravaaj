import assert from "node:assert/strict";
import test from "node:test";
import { uploadManagedMedia } from "./client-upload";

test("uploadManagedMedia sends the actual File through the managed endpoint", async () => {
  const originalFetch = globalThis.fetch;
  const file = new File([new Uint8Array([1, 2, 3])], "sample.png", {
    type: "image/png",
  });
  const form = new FormData();
  form.set("file", file);
  form.set("kind", "image");
  let received: File | null = null;
  globalThis.fetch = (async (input, init) => {
    const url = String(input);
    if (url === "/api/upload/capabilities") {
      return Response.json({
        uploads: true,
        images: true,
        videos: false,
        pdf: false,
        gif: false,
        maxImageBytes: 6 * 1024 * 1024,
        maxVideoBytes: 80 * 1024 * 1024,
      });
    }
    assert.equal(url, "/api/upload");
    assert.equal(init?.method, "POST");
    assert.ok(init?.body instanceof FormData);
    const candidate = init.body.get("file");
    received = candidate instanceof File ? candidate : null;
    return Response.json({ ok: true, media: { id: "MED-1" } });
  }) as typeof fetch;
  try {
    const response = await uploadManagedMedia(form);
    assert.equal(response.ok, true);
    assert.equal(received, file);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
