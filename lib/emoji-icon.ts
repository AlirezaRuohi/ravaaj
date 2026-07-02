// آیکون ایموجی تولیدشده برای موجودیت‌هایی که آیکون اختصاصی ندارند.
// خروجی برای یک seed ثابت همیشه یکسان است (deterministic) تا هر محصول/نیاز/همراهی
// آیکون پایدار خودش را داشته باشد.
const EMOJIS = [
  "🚀", "💡", "🎯", "✨", "🛠️", "📦", "🌱", "⚡", "🎨", "📱",
  "🧩", "🔔", "💜", "🧠", "📊", "🛒", "🎓", "🩺", "🏷️", "🌟",
  "🔧", "📚", "🎟️", "🧭", "🪄", "🧪", "🎧", "💎", "🗂️", "🌈",
];

export function emojiFor(seed: string | null | undefined): string {
  const s = (seed ?? "").trim();
  if (!s) return "✨";
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) >>> 0;
  }
  return EMOJIS[h % EMOJIS.length];
}
