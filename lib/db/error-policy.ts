import { databaseErrorCodes, isDatabaseSchemaDriftError } from "./schema-compat";

export type DatabaseFailure = { status: number; body: { code: string; message: string } };

export function databaseFailure(error: unknown): DatabaseFailure | null {
  const { code, databaseCode } = databaseErrorCodes(error);
  const raw = code === "P2010" ? databaseCode : "";
  const failure = (status: number, code: string, message: string): DatabaseFailure => ({ status, body: { code, message } });
  if (isDatabaseSchemaDriftError(error)) {
    return failure(503, "DATABASE_SCHEMA_PENDING", "این بخش به‌دلیل ناهماهنگی نسخه اطلاعات موقتاً در دسترس نیست. کمی بعد دوباره تلاش کن؛ اگر مشکل ادامه داشت، به پشتیبانی اطلاع بده.");
  }
  if (["P1000", "P1001", "P1002", "P1003", "P1008", "P1010", "P1011", "P1017", "P2024", "P2037"].includes(code)
      || /^(08|53)/.test(raw) || ["57P01", "57P02", "57P03"].includes(raw)) {
    return failure(503, "DATABASE_UNAVAILABLE", "ارتباط با سرویس ذخیره اطلاعات برقرار نیست. کمی بعد دوباره تلاش کن.");
  }
  if (code === "P2002" || raw === "23505") {
    return failure(409, "DUPLICATE_RECORD", "اطلاعاتی با همین مشخصات قبلاً ثبت شده است. مورد ثبت‌شده را بررسی کن یا شناسه دیگری انتخاب کن.");
  }
  if (["P2003", "P2014"].includes(code) || raw === "23503") {
    return failure(409, "RELATED_RECORD_CONFLICT", "این تغییر با اطلاعات مرتبط سازگار نیست. صفحه را تازه کن و ارتباط‌های این مورد را بررسی کن.");
  }
  if (["P2001", "P2025"].includes(code)) {
    return failure(404, "RECORD_NOT_FOUND", "مورد انتخاب‌شده دیگر وجود ندارد. صفحه را تازه کن و دوباره انتخاب کن.");
  }
  if (code === "P2034" || ["40001", "40P01"].includes(raw)) {
    return failure(409, "CONCURRENT_UPDATE", "اطلاعات هم‌زمان تغییر کرده است. صفحه را تازه کن و تغییرت را دوباره ثبت کن.");
  }
  return null;
}
