"use client";

import { useEffect } from "react";
import responsiveStyles from "./about-responsive.module.css";

export default function AboutMotion() {
  useEffect(() => {
    const items = Array.from(
      document.querySelectorAll<HTMLElement>("[data-about-reveal]"),
    );
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let observer: IntersectionObserver | null = null;

    const team = document.getElementById("team");
    const memberHeadings = team?.querySelectorAll<HTMLElement>("article h3");
    const photoSlots = team?.querySelectorAll<HTMLElement>("[aria-label^='جای عکس']");
    const teamIntro = team?.querySelector<HTMLElement>("div[data-about-reveal] > p");

    if (memberHeadings?.[0]) memberHeadings[0].textContent = "علیرضا روحی";
    if (memberHeadings?.[1]) memberHeadings[1].textContent = "مهدیار";
    if (photoSlots?.[0]) photoSlots[0].setAttribute("aria-label", "جای عکس علیرضا روحی");
    if (photoSlots?.[1]) photoSlots[1].setAttribute("aria-label", "جای عکس مهدیار");
    if (teamIntro) {
      teamIntro.textContent =
        "علیرضا بخش اصلی رواج را می‌سازد و مهدیار در تست‌های امنیتی و بررسی مستقل نسخه‌ها همراه رواج است. تیم کوچک است، اما همین باعث شده تصمیم‌ها نزدیک به خود محصول و بر اساس چیزی که واقعاً در استفاده می‌بینیم گرفته شوند.";
    }

    if (reduceMotion) {
      items.forEach((item) => item.setAttribute("data-visible", "true"));
    } else if (items.length) {
      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.setAttribute("data-visible", "true");
            observer?.unobserve(entry.target);
          });
        },
        {
          rootMargin: "0px 0px 14% 0px",
          threshold: 0.08,
        },
      );

      items.forEach((item, index) => {
        item.style.setProperty("--about-delay", `${Math.min(index * 55, 330)}ms`);
        observer?.observe(item);
      });
    }

    const handleAnchorClick = (event: MouseEvent) => {
      if (reduceMotion) return;

      const element = event.target instanceof Element ? event.target : null;
      const anchor = element?.closest<HTMLAnchorElement>('a[href^="#"]');
      const hash = anchor?.getAttribute("href");

      if (!anchor || !hash || hash === "#") return;

      const target = document.querySelector<HTMLElement>(hash);
      if (!target) return;

      event.preventDefault();
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      window.history.replaceState(null, "", hash);
    };

    document.addEventListener("click", handleAnchorClick);

    return () => {
      observer?.disconnect();
      document.removeEventListener("click", handleAnchorClick);
    };
  }, []);

  return <span className={responsiveStyles.responsiveHook} aria-hidden="true" />;
}
