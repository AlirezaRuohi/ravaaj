import type { ReactNode } from "react";

export default function CategoriesLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <style>{`
        main[dir="rtl"] > section[aria-labelledby="categories-hero-title"] {
          direction: ltr !important;
        }

        main[dir="rtl"] > section[aria-labelledby="categories-hero-title"] > * {
          direction: rtl;
        }

        nav[aria-label="میانبر دسته‌های محصولات"] {
          display: none !important;
        }
      `}</style>
      {children}
    </>
  );
}
