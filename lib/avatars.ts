// آواتارهای آمادهٔ مشترک بین داشبورد و هدر سایت
export type ReadyAvatar = {
  id: string;
  label: string;
  initials: string;
  background: string;
  decoration: string;
  image?: string; // برای آواتارهای تصویری (لوگوی رواج)
};

export const readyAvatars: ReadyAvatar[] = [
  { id: "ravag", label: "رواج", initials: "ر", background: "linear-gradient(135deg, #6D28D9 0%, #7C3AED 55%, #A855F7 100%)", decoration: "bg-violet-100 text-violet-700", image: "/icons/ravaj.svg" },
  { id: "ravag2", label: "رواج ۲", initials: "ر", background: "linear-gradient(135deg, #4C1D95 0%, #6D28D9 55%, #8B5CF6 100%)", decoration: "bg-violet-100 text-violet-700", image: "/icons/ravaj2.svg" },
  { id: "violet", label: "بنفش رواج", initials: "MP", background: "linear-gradient(135deg, #6D28D9 0%, #8B5CF6 52%, #C084FC 100%)", decoration: "bg-violet-100 text-violet-700" },
  { id: "emerald", label: "سبز رشد", initials: "ر", background: "linear-gradient(135deg, #059669 0%, #34D399 55%, #A7F3D0 100%)", decoration: "bg-emerald-100 text-emerald-700" },
  { id: "amber", label: "طلایی لانچ", initials: "ل", background: "linear-gradient(135deg, #D97706 0%, #F59E0B 55%, #FDE68A 100%)", decoration: "bg-amber-100 text-amber-700" },
  { id: "rose", label: "صورتی محصول", initials: "پ", background: "linear-gradient(135deg, #E11D48 0%, #FB7185 55%, #FDA4AF 100%)", decoration: "bg-rose-100 text-rose-700" },
  { id: "slate", label: "مینیمال تیره", initials: "S", background: "linear-gradient(135deg, #0F172A 0%, #334155 55%, #94A3B8 100%)", decoration: "bg-slate-100 text-slate-700" },
  { id: "sky", label: "آبی سازنده", initials: "A", background: "linear-gradient(135deg, #2563EB 0%, #38BDF8 55%, #BAE6FD 100%)", decoration: "bg-sky-100 text-sky-700" },
];

export function avatarById(id?: string | null): ReadyAvatar | undefined {
  if (!id) return undefined;
  // پسوندِ ":i" یعنی «روی این آواتار، مخففِ نام نمایش داده شود» — برای lookup حذفش می‌کنیم.
  const base = id.endsWith(":i") ? id.slice(0, -2) : id;
  return readyAvatars.find((a) => a.id === base);
}

// مخففِ نام برای آواتارهای گرادینتی: حرفِ اولِ دو کلمهٔ اول، یا دو حرفِ اولِ یک نام.
export function avatarInitials(name?: string | null): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ر";
  if (parts.length === 1) return parts[0].slice(0, 2);
  return (parts[0][0] ?? "") + (parts[1][0] ?? "");
}
