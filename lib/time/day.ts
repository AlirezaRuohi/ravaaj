// سیستم واحدِ «روز / ۲۴ ساعت» برای کل سایت.
// همه‌جا «امروز» را بر مبنای منطقه‌ی زمانی ایران حساب می‌کنیم تا با تقویمِ کاربر یکی باشد،
// نه با ساعتِ UTCِ سرور. ایران از سال ۲۰۲۲ ساعتِ تابستانی ندارد، پس آفست ثابت +۰۳:۳۰ است.

const TEHRAN_OFFSET_MS = (3 * 60 + 30) * 60 * 1000; // ‪+03:30‬

/**
 * ابتدای «امروزِ» تهران (نیمه‌شبِ محلی) به‌صورت یک لحظه‌ی واقعی (UTC).
 * برای کوئری‌های `createdAt >= startOfTehranDay()` استفاده می‌شود.
 */
export function startOfTehranDay(now: Date = new Date()): Date {
  // زمانِ دیواریِ تهران را به‌شکلِ UTC بازنمایی می‌کنیم، روز را صفر می‌کنیم، بعد به لحظه‌ی واقعی برمی‌گردانیم.
  const wall = new Date(now.getTime() + TEHRAN_OFFSET_MS);
  wall.setUTCHours(0, 0, 0, 0);
  return new Date(wall.getTime() - TEHRAN_OFFSET_MS);
}

/** ابتدای «فردا»ی تهران (پایانِ بازه‌ی امروز). */
export function endOfTehranDay(now: Date = new Date()): Date {
  return new Date(startOfTehranDay(now).getTime() + 24 * 60 * 60 * 1000);
}

/** آیا این تاریخ در «امروزِ» تهران است؟ */
export function isToday(date: Date | string, now: Date = new Date()): boolean {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return false;
  return d >= startOfTehranDay(now) && d < endOfTehranDay(now);
}

/** لحظه‌ی N ساعت پیش (پنجره‌ی لغزان). */
export function hoursAgo(hours: number, now: Date = new Date()): Date {
  return new Date(now.getTime() - hours * 60 * 60 * 1000);
}

/** لحظه‌ی «۲۴ ساعت پیش» — برای بازه‌ی لغزانِ ۲۴ ساعته. */
export function last24h(now: Date = new Date()): Date {
  return hoursAgo(24, now);
}

/** آیا این تاریخ در ۲۴ ساعتِ گذشته است؟ */
export function isWithin24h(date: Date | string, now: Date = new Date()): boolean {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return false;
  return d >= last24h(now) && d <= now;
}
