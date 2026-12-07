"use client";

import { useEffect } from "react";
import responsiveStyles from "./about-responsive.module.css";
import photoStyles from "./about-team-photos.module.css";

const ALIREZA_LINKEDIN = "https://www.linkedin.com/in/alireza-rohi-b60465230/";

export default function AboutMotion() {
  useEffect(() => {
    const items = Array.from(
      document.querySelectorAll<HTMLElement>("[data-about-reveal]"),
    );
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let observer: IntersectionObserver | null = null;

    const team = document.getElementById("team");
    const memberCards = team?.querySelectorAll<HTMLElement>("article");
    const photoSlots = team?.querySelectorAll<HTMLElement>("[aria-label^='جای عکس']");

    if (photoSlots?.[0]) {
      photoSlots[0].setAttribute("aria-label", "عکس علیرضا روحی");
      photoSlots[0].setAttribute("role", "img");
    }
    if (photoSlots?.[1]) {
      photoSlots[1].setAttribute("aria-label", "عکس مهدیار شعبان‌نیا");
      photoSlots[1].setAttribute("role", "img");
    }

    const alirezaCard = memberCards?.[0];
    const mahdiarCard = memberCards?.[1];
    const alirezaGithub = alirezaCard?.querySelector<HTMLAnchorElement>(
      'a[href="https://github.com/AlirezaRuohi"]',
    );
    const mahdiarLinkedIn = mahdiarCard?.querySelector<HTMLAnchorElement>(
      'a[href*="linkedin.com/in/mahdiar-shabannia"]',
    );
    const alirezaLinksGrid = alirezaGithub?.parentElement;

    if (
      alirezaLinksGrid &&
      mahdiarLinkedIn &&
      !alirezaCard?.querySelector<HTMLAnchorElement>('a[href*="linkedin.com/in/alireza-rohi-b60465230"]')
    ) {
      const linkedIn = mahdiarLinkedIn.cloneNode(true) as HTMLAnchorElement;
      linkedIn.href = ALIREZA_LINKEDIN;
      alirezaLinksGrid.classList.remove("grid-cols-1");
      alirezaLinksGrid.classList.add("grid-cols-2");
      alirezaLinksGrid.appendChild(linkedIn);
    }

    if (reduceMotion || typeof IntersectionObserver === "undefined") {
      items.forEach((item) => item.setAttribute("data-visible", "true"));
    } else if (items.length) {
      const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
      items.forEach((item, index) => {
        item.style.setProperty("--about-delay", `${Math.min(index * 55, 330)}ms`);
        const initiallyVisible = item.getBoundingClientRect().top <= viewportHeight * 1.12;
        item.setAttribute("data-visible", initiallyVisible ? "true" : "false");
      });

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

      items.forEach((item) => {
        if (item.getAttribute("data-visible") !== "true") observer?.observe(item);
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

  return (
    <span
      className={`${responsiveStyles.responsiveHook} ${photoStyles.photoHook}`}
      aria-hidden="true"
    />
  );
}
