type GalleryUploadDisplayInput = {
  total: number;
  completed: number;
  failed: number;
  active: boolean;
  currentIndex: number;
  percentage: number;
};

export function galleryUploadDisplay({ total, completed, failed, active, currentIndex, percentage }: GalleryUploadDisplayInput) {
  const single = total === 1;
  const processed = completed + failed;
  const fa = (value: number) => value.toLocaleString("fa-IR");
  const title = active
    ? single ? "در حال آپلود تصویر گالری" : "در حال آپلود تصاویر گالری"
    : single ? failed ? "آپلود تصویر ناموفق بود" : "تصویر گالری آپلود شد"
    : failed ? "آپلود تصاویر پایان یافت" : "تصاویر گالری آپلود شدند";
  const summary = total <= 1 ? null : processed === 0
    ? fa(total) + " تصویر انتخاب شده"
    : fa(processed) + " از " + fa(total) + " تصویر بررسی شد" + (failed ? " · " + fa(failed) + " ناموفق" : "");
  const progressLabel = active
    ? currentIndex >= 0 ? single ? "در حال ارسال تصویر" : "در حال ارسال تصویر " + fa(currentIndex + 1) : "آماده‌سازی تصویر…"
    : failed ? single ? "برای آپلود دوباره تلاش کنید" : "برای فایل‌های ناموفق دوباره تلاش کنید" : "آپلود تکمیل شد";
  const rounded = Math.round(Math.max(0, Math.min(100, percentage)));
  return { title, summary, progressLabel, percentageLabel: rounded > 0 ? fa(rounded) + "٪" : null };
}
