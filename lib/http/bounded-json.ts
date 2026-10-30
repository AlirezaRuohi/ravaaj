export type BoundedJsonObjectResult =
  | { ok: true; value: Record<string, unknown> }
  | { ok: false; status: 400 | 413; message: string };

/**
 * Read a JSON object without buffering an unbounded request body first.
 *
 * Route handlers in this project use cookie-authenticated mutations, so body
 * limits are part of the abuse boundary. Checking byte length only after
 * `request.text()` has already buffered the payload is not a real memory bound;
 * this reader stops as soon as the configured ceiling is crossed.
 */
export async function readBoundedJsonObject(
  request: Request,
  maxBytes: number,
): Promise<BoundedJsonObjectResult> {
  const safeMaxBytes = Number.isFinite(maxBytes) ? Math.max(1, Math.floor(maxBytes)) : 1;
  const declaredLength = request.headers.get("content-length")?.trim();
  if (declaredLength) {
    const parsedLength = Number(declaredLength);
    if (Number.isFinite(parsedLength) && parsedLength > safeMaxBytes) {
      return { ok: false, status: 413, message: "حجم درخواست بیش از حد مجاز است." };
    }
  }

  if (!request.body) return { ok: true, value: {} };

  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let totalBytes = 0;
  let text = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > safeMaxBytes) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, status: 413, message: "حجم درخواست بیش از حد مجاز است." };
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  } catch {
    return { ok: false, status: 400, message: "اطلاعات ارسالی معتبر نیست." };
  } finally {
    reader.releaseLock();
  }

  if (!text.trim()) return { ok: true, value: {} };
  try {
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, status: 400, message: "اطلاعات ارسالی معتبر نیست." };
    }
    return { ok: true, value: parsed as Record<string, unknown> };
  } catch {
    return { ok: false, status: 400, message: "اطلاعات ارسالی معتبر نیست." };
  }
}
