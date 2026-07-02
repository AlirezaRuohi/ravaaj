import { avatarById, avatarInitials } from "@/lib/avatars";

// آواتارِ کاربر:
//  • عکس آپلودی (data:/http/مسیر) → همان عکس (object-cover)
//  • آواتار تصویری (لوگوی رواج / رواج۲) → تصویر
//  • آواتار گرادینتی بدونِ پسوند → فقط رنگ (بدون متن)
//  • آواتار گرادینتی با پسوند ":i" → رنگ + مخففِ نام
//  • خالی/ناشناخته → پیش‌فرضِ رواج (برای کاربرانِ تازه ثبت‌نام‌شده)
export function UserAvatar({
  avatar,
  name,
  className = "",
  imgClassName,
}: {
  avatar?: string | null;
  name?: string | null;
  className?: string;
  imgClassName?: string;
}) {
  const base = `grid place-items-center overflow-hidden font-black text-white ${className}`;
  const isUrl = !!avatar && (avatar.startsWith("data:") || avatar.startsWith("http") || avatar.startsWith("/"));

  if (isUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <span className={`${base} bg-white`}><img src={avatar as string} alt="آواتار کاربر" className={imgClassName ?? "h-full w-full object-cover"} /></span>;
  }

  const showInitials = !!avatar && avatar.endsWith(":i");
  const av = avatarById(avatar);

  if (av?.image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <span className={`${base} bg-white`}><img src={av.image} alt={av.label} className={imgClassName ?? "h-full w-full object-contain p-0.5"} /></span>;
  }

  // بدونِ آواتار یا آواتارِ ناشناخته → لوگوی رواج به‌عنوان پیش‌فرض
  if (!av) {
    const ravag = avatarById("ravag");
    // eslint-disable-next-line @next/next/no-img-element
    return <span className={`${base} bg-white`}><img src={ravag?.image} alt="رواج" className={imgClassName ?? "h-full w-full object-contain p-0.5"} /></span>;
  }

  // آواتارِ گرادینتی: متن فقط وقتی کاربر مخففِ نام را خواسته باشد، در غیر این صورت بدونِ متن.
  return (
    <span className={base} style={{ background: av.background }}>
      {showInitials ? avatarInitials(name) : null}
    </span>
  );
}
