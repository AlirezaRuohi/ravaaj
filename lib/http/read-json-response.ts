export async function readJsonResponse<T>(
  response: Response,
  fallbackMessage: string,
): Promise<T> {
  const text = await response.text();
  if (!text.trim()) {
    throw new Error(
      response.ok
        ? `${fallbackMessage}: سرور پاسخ خالی برگرداند.`
        : `${fallbackMessage}: خطای ${response.status} از سرور دریافت شد.`,
    );
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(
      `${fallbackMessage}: پاسخ سرور قابل خواندن نبود (${response.status}).`,
    );
  }
}
