"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Image from "next/image";
import { FormEvent, useEffect, useRef, useState } from "react";
import { Bell, ChevronDown, Menu, Search, UserRound, X } from "lucide-react";
import AuthModal from "../auth/AuthModal";

type RavajHeaderProps = {
  className?: string;
  onSearch?: (value: string) => void;
};

type NavItem = {
  label: string;
  href: string;
  title: string;
  ariaLabel: string;
  description: string;
};

type RavajLogoIconProps = {
  src: string;
  label: string;
  className?: string;
  fallbackClassName?: string;
  imageClassName?: string;
  priority?: boolean;
  sizes?: string;
};

const SITE_NAME = "رواج";
const SITE_TAGLINE = "شروع دیده‌شدن محصول‌های نو";
const SEARCH_PATH = "/search";
const DEFAULT_LOGO_SRC = "/icons/ravaj.svg";

const navItems: NavItem[] = [
  {
    label: "خانه",
    href: "/",
    title: "صفحه اصلی رواج",
    ariaLabel: "رفتن به صفحه اصلی رواج",
    description: "کشف محصولات تازه، ایده‌های نو و نیازهای بازار در رواج",
  },
  {
    label: "محصولات",
    href: "/products",
    title: "محصولات تازه در رواج",
    ariaLabel: "مشاهده محصولات تازه در رواج",
    description: "لیست محصولات نو، ابزارها و سرویس‌های تازه قابل کشف در رواج",
  },
  {
    label: "دعوت‌های همراهی",
    href: "/hamrahi",
    title: "دعوت‌های همراهی و حمایت اولیه",
    ariaLabel: "مشاهده دعوت‌های همراهی و حمایت اولیه در رواج",
    description: "همراهی با ایده‌ها، کمپین‌ها و محصول‌هایی که در مسیر ساخته‌شدن هستند",
  },
  {
    label: "کاش یکی می‌ساخت",
    href: "/needs",
    title: "نیازهای بازار؛ کاش یکی می‌ساخت",
    ariaLabel: "مشاهده نیازهای بازار در بخش کاش یکی می‌ساخت",
    description: "نیازهای واقعی کاربران که می‌توانند شروع یک محصول تازه باشند",
  },
  {
    label: "جعبه کشف هفتگی",
    href: "/weekly-discovery",
    title: "جعبه کشف هفتگی رواج",
    ariaLabel: "مشاهده جعبه کشف هفتگی رواج",
    description: "منتخب هفتگی محصولات، ایده‌ها و فرصت‌های تازه برای کشف زودتر",
  },
];

function RavajLogoIcon({
  src,
  label,
  className = "",
  fallbackClassName = "",
  imageClassName = "",
  priority = false,
  sizes = "56px",
}: RavajLogoIconProps) {
  const normalizedSrc = (() => {
    const trimmedSrc = src?.trim();

    if (!trimmedSrc) return "";
    if (
      trimmedSrc.startsWith("/") ||
      trimmedSrc.startsWith("http://") ||
      trimmedSrc.startsWith("https://") ||
      trimmedSrc.startsWith("data:")
    ) {
      return trimmedSrc;
    }

    return `/${trimmedSrc}`;
  })();

  const [hasImageError, setHasImageError] = useState(false);

  useEffect(() => {
    setHasImageError(false);
  }, [normalizedSrc]);

  const shouldShowFallback = !normalizedSrc || hasImageError;

  return (
    <span
      className={`relative grid shrink-0 place-items-center overflow-hidden ${className}`}
    >
      {shouldShowFallback ? (
        <span
          className={`grid h-full w-full place-items-center bg-gradient-to-br from-[#6D28D9] via-[#7A2CF1] to-[#FBBF24] font-black text-white ${fallbackClassName}`}
        >
          ر
        </span>
      ) : (
        <Image
          src={normalizedSrc}
          alt={label}
          fill
          unoptimized
          priority={priority}
          sizes={sizes}
          draggable={false}
          className={`object-contain ${imageClassName}`}
          onError={() => setHasImageError(true)}
        />
      )}
    </span>
  );
}

export default function RavajHeader({
  className = "",
  onSearch,
}: RavajHeaderProps) {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [open, setOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");

  const pathname = usePathname();
  const router = useRouter();

  function isActiveNavItem(href: string) {
    const cleanPathname = pathname.split("?")[0].replace(/\/$/, "") || "/";
    const cleanHref = href.replace(/\/$/, "") || "/";

    if (cleanHref === "/") return cleanPathname === "/";
    return cleanPathname === cleanHref || cleanPathname.startsWith(`${cleanHref}/`);
  }


  const desktopInputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!isSearchOpen) return;

    const timer = window.setTimeout(() => {
      if (window.innerWidth >= 1200) {
        desktopInputRef.current?.focus();
        return;
      }

      mobileInputRef.current?.focus();
    }, 90);

    return () => window.clearTimeout(timer);
  }, [isSearchOpen]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const value = searchValue.trim();
    if (!value) return;

    onSearch?.(value);
    setIsSearchOpen(false);
    setIsMenuOpen(false);

    router.push(`${SEARCH_PATH}?q=${encodeURIComponent(value)}`);
  }

  function closeSearch() {
    setSearchValue("");
    setIsSearchOpen(false);
  }

  function toggleSearch() {
    if (isSearchOpen) {
      closeSearch();
      return;
    }

    setIsSearchOpen(true);
    setIsMenuOpen(false);
  }

  function toggleMenu() {
    setIsMenuOpen((value) => !value);
    setIsSearchOpen(false);
  }

  return (
    <>
      <style>{`
        .ravaj-header-panel {
          opacity: 0;
          transform: translate3d(0, -18px, 0) scale(0.985);
          animation: ravajHeaderEnter 650ms cubic-bezier(0.22, 1, 0.36, 1) 80ms
            both;
          will-change: transform, opacity;
        }

        .ravaj-header-item {
          opacity: 0;
          transform: translate3d(0, -8px, 0);
          animation: ravajHeaderItemEnter 520ms cubic-bezier(0.22, 1, 0.36, 1)
            both;
          will-change: transform, opacity;
        }

        .ravaj-header-item-logo {
          animation-delay: 220ms;
        }

        .ravaj-header-item-nav {
          animation-delay: 300ms;
        }

        .ravaj-header-item-actions {
          animation-delay: 380ms;
        }

        @keyframes ravajHeaderEnter {
          0% {
            opacity: 0;
            transform: translate3d(0, -18px, 0) scale(0.985);
          }
          100% {
            opacity: 1;
            transform: translate3d(0, 0, 0) scale(1);
          }
        }

        @keyframes ravajHeaderItemEnter {
          0% {
            opacity: 0;
            transform: translate3d(0, -8px, 0);
          }
          100% {
            opacity: 1;
            transform: translate3d(0, 0, 0);
          }
        }



        .ravaj-search-dropdown {
          transform-origin: top center;
          will-change: transform, opacity, filter;
        }

        .ravaj-search-dropdown[data-open="true"] {
          animation: ravajSearchDropdownIn 420ms cubic-bezier(0.22, 1, 0.36, 1)
            both;
        }

        .ravaj-search-dropdown[data-open="false"] {
          animation: ravajSearchDropdownOut 260ms cubic-bezier(0.4, 0, 0.2, 1)
            both;
        }

        @keyframes ravajSearchDropdownIn {
          0% {
            opacity: 0;
            transform: translate3d(0, -14px, 0) scale(0.96);
            filter: blur(4px);
          }
          65% {
            opacity: 1;
            transform: translate3d(0, 1px, 0) scale(1);
            filter: blur(0);
          }
          100% {
            opacity: 1;
            transform: translate3d(0, 0, 0) scale(1);
            filter: blur(0);
          }
        }

        @keyframes ravajSearchDropdownOut {
          0% {
            opacity: 1;
            transform: translate3d(0, 0, 0) scale(1);
            filter: blur(0);
          }
          100% {
            opacity: 0;
            transform: translate3d(0, -10px, 0) scale(0.97);
            filter: blur(3px);
          }
        }


        .ravaj-floating-search-shell {
          filter:
            drop-shadow(0 18px 34px rgba(109, 40, 217, 0.24))
            drop-shadow(0 6px 14px rgba(17, 24, 39, 0.10))
            drop-shadow(0 0 26px rgba(251, 191, 36, 0.14));
        }

        .ravaj-floating-search-shell:focus-within {
          filter:
            drop-shadow(0 22px 46px rgba(109, 40, 217, 0.30))
            drop-shadow(0 8px 18px rgba(17, 24, 39, 0.12))
            drop-shadow(0 0 34px rgba(251, 191, 36, 0.18));
        }

        .ravaj-search-input::-webkit-search-cancel-button,
        .ravaj-search-input::-webkit-search-decoration,
        .ravaj-search-input::-webkit-search-results-button,
        .ravaj-search-input::-webkit-search-results-decoration {
          -webkit-appearance: none;
          appearance: none;
          display: none;
        }

        .ravaj-search-input[type="search"] {
          -webkit-appearance: textfield;
          appearance: textfield;
        }

        .ravaj-search-input::-ms-clear,
        .ravaj-search-input::-ms-reveal {
          display: none;
          width: 0;
          height: 0;
        }

        @media (min-width: 1120px) and (max-width: 1199px) {
          .ravaj-header-panel {
            justify-content: space-between;
          }

          .ravaj-header-item-logo {
            margin-left: 0;
          }

          .ravaj-header-item-nav {
            position: absolute;
            left: 50%;
            translate: -50% 0;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .ravaj-header-panel,
          .ravaj-header-item,
          .ravaj-search-dropdown {
            animation: none;
            opacity: 1;
            transform: none;
            will-change: auto;
          }
        }
      `}</style>

      <header
        id="site-header"
        dir="rtl"
        role="banner"
        aria-label="سربرگ اصلی رواج"
        itemScope
        itemType="https://schema.org/WPHeader"
        className={`sticky top-0 z-50 w-full -mb-[64px] py-0 sm:-mb-[72px] xl:-mb-[84px] ${className}`}
        style={{ transform: "translateZ(0)" }}
      >
        <div className="mx-auto w-full max-w-[1560px] px-2 sm:px-4 lg:px-4 xl:px-6 2xl:px-8">
          <div
            className="ravaj-header-panel relative z-20 flex h-[64px] items-center justify-between gap-2 px-2 transition-colors duration-200 sm:h-[72px] sm:gap-3 sm:px-3 min-[1120px]:gap-3 min-[1200px]:gap-3 min-[1280px]:gap-4 xl:h-[84px] xl:px-5"
            style={{
              borderRadius: "0 0 28px 28px",
              border: "1px solid rgba(236, 239, 245, 0.95)",
              borderTop: 0,
              background: "rgba(255, 255, 255, 0.94)",
              boxShadow: "0 18px 50px rgba(17, 24, 39, 0.08)",
              contain: "paint",
            }}
          >
            <Link
              href="/"
              aria-label={`${SITE_NAME} | ${SITE_TAGLINE}`}
              title={`${SITE_NAME} | ${SITE_TAGLINE}`}
              className="ravaj-header-item ravaj-header-item-logo group flex min-w-0 items-center gap-2 sm:gap-3"
            >
              <RavajLogoIcon
                src={DEFAULT_LOGO_SRC}
                label={`${SITE_NAME}؛ ${SITE_TAGLINE}`}
                priority
                sizes="(min-width: 1280px) 56px, (min-width: 640px) 48px, 44px"
                className="h-11 w-11 rounded-[16px] shadow-[0_14px_34px_rgba(109,40,217,.22)] transition duration-300 group-hover:scale-105 sm:h-12 sm:w-12 xl:h-14 xl:w-14"
                fallbackClassName="text-xl sm:text-2xl xl:text-3xl"
              />

              <span className="hidden min-w-0 flex-col leading-none sm:flex lg:max-w-[170px] xl:max-w-none">
                <strong className="text-xl font-black tracking-[-0.05em] text-[#111827] xl:text-2xl">
                  {SITE_NAME}
                </strong>
                <span className="mt-1.5 whitespace-nowrap text-[10px] font-black text-[#7A8190] xl:mt-2 xl:text-xs">
                  {SITE_TAGLINE}
                </span>
              </span>
            </Link>

            <nav
              className="ravaj-header-item ravaj-header-item-nav hidden lg:block"
              aria-label="ناوبری اصلی رواج"
              itemScope
              itemType="https://schema.org/SiteNavigationElement"
            >
              <ul className="m-0 flex list-none items-center gap-0.5 rounded-full border border-[#EEF2F7] bg-white/72 p-1 shadow-[0_14px_36px_rgba(17,24,39,.05)] xl:gap-1 xl:p-1.5">
                {navItems.map((item) => {
                  const isActive = isActiveNavItem(item.href);

                  return (
                    <li
                      key={item.href}
                      className="m-0 list-none p-0"
                      itemScope
                      itemType="https://schema.org/SiteNavigationElement"
                    >
                      <Link
                        href={item.href}
                        title={item.title}
                        aria-label={item.ariaLabel}
                        aria-current={isActive ? "page" : undefined}
                        itemProp="url"
                        className={`group relative isolate block overflow-hidden rounded-full px-2 py-2 text-[12px] font-black transition duration-300 min-[1280px]:px-2.5 min-[1360px]:px-3 min-[1440px]:py-2.5 min-[1440px]:text-sm 2xl:px-5 focus-visible:outline focus-visible:outline-4 focus-visible:outline-[#D4BBFF] ${
                          isActive
                            ? "text-[#6D28D9]"
                            : "text-[#4B5563] hover:text-[#111827]"
                        }`}
                      >
                        <span
                          className={`absolute inset-0 -z-10 rounded-full transition duration-300 ${
                            isActive
                              ? "bg-[#F5EFFF] opacity-100 shadow-[inset_0_0_0_1px_rgba(212,187,255,.75)]"
                              : "scale-90 bg-gradient-to-l from-[#F5EFFF] to-[#FFF9E8] opacity-0 group-hover:scale-100 group-hover:opacity-100"
                          }`}
                        />
                        <span className="absolute inset-x-5 bottom-1 h-[2px] origin-center scale-x-0 rounded-full bg-gradient-to-l from-[#6D28D9] to-[#FBBF24] transition duration-300 group-hover:scale-x-100" />
                        <span
                          itemProp="name"
                          className="relative z-10 inline-block transition duration-300 group-hover:-translate-y-0.5"
                        >
                          {item.label}
                        </span>
                        <meta itemProp="description" content={item.description} />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <div
              dir="ltr"
              className="ravaj-header-item ravaj-header-item-actions flex shrink-0 items-center justify-end gap-1 min-[1280px]:gap-1.5 min-[1440px]:gap-2 2xl:gap-3"
            >
              <form
                id="ravaj-desktop-search"
                dir="rtl"
                role="search"
                aria-label="جستجو در محصولات، ایده‌ها و نیازهای رواج"
                action={SEARCH_PATH}
                method="GET"
                onSubmit={submitSearch}
                className={`relative hidden h-12 min-[1360px]:h-[52px] min-[1440px]:h-14 items-center overflow-hidden rounded-[27px] border border-[#EEF2F7] bg-white text-[#111827] shadow-[0_16px_38px_rgba(17,24,39,.08)] transition-[width,box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:shadow-[0_22px_54px_rgba(109,40,217,.12)] min-[1200px]:flex ${
                  isSearchOpen ? "w-[285px] min-[1200px]:w-[270px] min-[1240px]:w-[290px] min-[1360px]:w-[330px] min-[1440px]:w-[380px] 2xl:w-[440px]" : "w-12 min-[1280px]:w-14"
                }`}
              >
                <button
                  type="button"
                  aria-label="باز کردن جستجو در رواج"
                  aria-controls="ravaj-desktop-search"
                  aria-expanded={isSearchOpen}
                  onClick={toggleSearch}
                  className="group absolute right-0 top-0 z-20 grid h-12 w-12 min-[1360px]:h-[52px] min-[1360px]:w-[52px] min-[1440px]:h-14 min-[1440px]:w-14 shrink-0 cursor-pointer place-items-center rounded-[27px] bg-white text-[#111827] transition duration-300 hover:text-[#6D28D9] focus-visible:outline focus-visible:outline-4 focus-visible:outline-[#D4BBFF]"
                >
                  <Search className="h-6 w-6 min-[1440px]:h-7 min-[1440px]:w-7 stroke-[2.5] transition duration-300 group-hover:rotate-[-6deg] group-hover:scale-110" />
                </button>

                <input
                  ref={desktopInputRef}
                  dir="rtl"
                  name="q"
                  type="search"
                  autoComplete="off"
                  enterKeyHint="search"
                  aria-label="عبارت جستجو در رواج"
                  value={searchValue}
                  onChange={(event) => setSearchValue(event.target.value)}
                  placeholder="محصول، ایده یا نیازت رو جستجو کن..."
                  className={`ravaj-search-input h-full w-full min-w-0 border-0 bg-transparent pr-[52px] pl-[44px] min-[1360px]:pr-14 min-[1360px]:pl-12 min-[1440px]:pr-16 min-[1440px]:pl-14 text-right text-[12px] min-[1240px]:text-[13px] min-[1440px]:text-sm font-bold text-[#111827] outline-none transition-opacity duration-200 placeholder:text-right placeholder:text-[#9CA3AF] ${
                    isSearchOpen
                      ? "opacity-100 delay-100"
                      : "pointer-events-none opacity-0"
                  }`}
                />

                <button
                  type="button"
                  aria-label="بستن جستجو"
                  onClick={closeSearch}
                  tabIndex={isSearchOpen ? 0 : -1}
                  className={`group absolute left-1.5 top-1/2 z-20 grid h-8 w-8 min-[1360px]:h-9 min-[1360px]:w-9 min-[1440px]:h-10 min-[1440px]:w-10 -translate-y-1/2 shrink-0 place-items-center rounded-2xl text-[#111827] transition duration-300 focus-visible:outline focus-visible:outline-4 focus-visible:outline-[#D4BBFF] ${
                    isSearchOpen
                      ? "pointer-events-auto translate-x-0 scale-100 cursor-pointer opacity-100 hover:bg-[#F3F4F6] hover:text-[#6D28D9]"
                      : "pointer-events-none -translate-x-2 scale-90 opacity-0"
                  }`}
                >
                  <X className="h-6 w-6 transition duration-300 group-hover:rotate-90 group-hover:scale-105" />
                </button>
              </form>

              <button
                type="button"
                aria-label="باز کردن جستجو در رواج"
                aria-controls="ravaj-mobile-search"
                aria-expanded={isSearchOpen}
                onClick={toggleSearch}
                className="group grid h-11 w-11 cursor-pointer place-items-center rounded-[16px] border border-[#EEF2F7] bg-white text-[#111827] shadow-[0_12px_30px_rgba(17,24,39,.07)] transition duration-300 hover:bg-[#F5EFFF] hover:text-[#6D28D9] hover:shadow-[0_18px_42px_rgba(109,40,217,.12)] focus-visible:outline focus-visible:outline-4 focus-visible:outline-[#D4BBFF] sm:h-12 sm:w-12 min-[1200px]:hidden"
              >
                <Search className="h-6 w-6 stroke-[2.5] transition duration-300 group-hover:rotate-[-6deg] group-hover:scale-110" />
              </button>

              {!isLoggedIn ? (
                <button
                  type="button"
                  aria-label="ورود یا ثبت نام در رواج"
                  title="ورود یا ثبت‌نام در رواج"
                  onClick={() => setOpen(true)}
                  className="group hidden h-12 cursor-pointer items-center justify-center gap-2 rounded-[18px] bg-gradient-to-l from-[#5A1FD3] via-[#6424DA] to-[#7A2CF1] px-3 text-xs font-black text-white shadow-[0_18px_45px_rgba(109,40,217,.26)] transition duration-300 hover:shadow-[0_24px_60px_rgba(109,40,217,.36)] focus-visible:outline focus-visible:outline-4 focus-visible:outline-[#D4BBFF] lg:inline-flex min-[1120px]:h-11 min-[1120px]:gap-1.5 min-[1120px]:rounded-[16px] min-[1120px]:px-2.5 min-[1120px]:text-[11px] min-[1280px]:h-12 min-[1280px]:gap-2 min-[1280px]:px-3 min-[1280px]:text-xs min-[1440px]:h-14 min-[1440px]:gap-3 min-[1440px]:rounded-[20px] min-[1440px]:px-4 min-[1440px]:text-sm 2xl:px-6 2xl:text-base"
                >
                  <span>ورود / ثبت‌نام</span>
                  <UserRound className="h-5 w-5 min-[1440px]:h-6 min-[1440px]:w-6 stroke-[2.3] transition duration-300 group-hover:scale-110" />
                </button>
              ) : (
                <div className="hidden items-center gap-2 lg:flex">
                  <button
                    type="button"
                    aria-label="اعلان‌ها"
                    className="group relative grid h-14 w-14 cursor-pointer place-items-center rounded-[20px] border border-[#EEF2F7] bg-white text-[#111827] shadow-[0_16px_38px_rgba(17,24,39,.08)] transition duration-300 hover:bg-[#FBFAFF] hover:text-[#6D28D9] hover:shadow-[0_22px_54px_rgba(109,40,217,.14)] focus-visible:outline focus-visible:outline-4 focus-visible:outline-[#D4BBFF]"
                  >
                    <Bell className="h-6 w-6 stroke-[2.4] transition duration-300 group-hover:-rotate-12 group-hover:scale-110" />
                    <span className="absolute right-3 top-3 h-2.5 w-2.5 rounded-full bg-[#6D28D9] ring-2 ring-white" />
                  </button>

                  <button
                    type="button"
                    aria-label="پنل کاربری"
                    className="group inline-flex h-14 cursor-pointer items-center justify-center gap-3 rounded-[20px] border border-[#EEF2F7] bg-white px-3 text-[#111827] shadow-[0_16px_38px_rgba(17,24,39,.08)] transition duration-300 hover:bg-[#FBFAFF] hover:shadow-[0_24px_60px_rgba(109,40,217,.14)] focus-visible:outline focus-visible:outline-4 focus-visible:outline-[#D4BBFF]"
                  >
                    <RavajLogoIcon
                      src={DEFAULT_LOGO_SRC}
                      label="لوگوی رواج"
                      sizes="40px"
                      className="h-10 w-10 rounded-2xl shadow-[0_10px_26px_rgba(109,40,217,.22)] transition duration-300 group-hover:scale-105"
                      fallbackClassName="text-sm"
                    />
                    <span dir="rtl" className="text-right leading-none">
                      <strong className="block text-sm font-black text-[#111827]">
                        سلام، رواجی
                      </strong>
                      <span className="mt-1 block text-[11px] font-bold text-[#6B7280]">
                        حساب کاربری
                      </span>
                    </span>
                    <ChevronDown className="h-4 w-4 text-[#6B7280] transition duration-300 group-hover:rotate-180" />
                  </button>
                </div>
              )}

              <button
                type="button"
                aria-label="باز کردن منوی اصلی رواج"
                aria-controls="ravaj-mobile-menu"
                aria-expanded={isMenuOpen}
                onClick={toggleMenu}
                className="group grid h-11 w-11 cursor-pointer place-items-center rounded-[16px] border border-[#EEF2F7] bg-white text-[#111827] shadow-[0_12px_30px_rgba(17,24,39,.07)] transition duration-300 hover:bg-[#F5EFFF] hover:text-[#6D28D9] hover:shadow-[0_18px_42px_rgba(109,40,217,.12)] focus-visible:outline focus-visible:outline-4 focus-visible:outline-[#D4BBFF] sm:h-12 sm:w-12 lg:hidden"
              >
                {isMenuOpen ? (
                  <X className="h-5 w-5 transition duration-300 group-hover:rotate-90" />
                ) : (
                  <Menu className="h-6 w-6 transition duration-300 group-hover:scale-110" />
                )}
              </button>
            </div>
          </div>

          <div
            data-open={isSearchOpen}
            className={`ravaj-search-dropdown absolute inset-x-0 top-[70px] z-10 mx-auto w-[min(calc(100%-72px),560px)] overflow-visible rounded-[22px] transition-[opacity,transform,visibility] duration-300 ease-[cubic-bezier(.22,1,.36,1)] sm:top-[80px] lg:top-[80px] min-[1200px]:hidden ${
              isSearchOpen
                ? "visible pointer-events-auto translate-y-1 scale-100 opacity-100"
                : "invisible pointer-events-none -translate-y-3 scale-[0.98] opacity-0"
            }`}
            aria-hidden={!isSearchOpen}
          >
            <div className="min-h-0 overflow-hidden rounded-[34px]">
              <div className="ravaj-floating-search-shell overflow-visible rounded-[27px] bg-transparent p-0">
                <form
                  id="ravaj-mobile-search"
                  dir="rtl"
                  role="search"
                  aria-label="جستجو در محصولات، ایده‌ها و نیازهای رواج"
                  action={SEARCH_PATH}
                  method="GET"
                  onSubmit={submitSearch}
                  className="flex h-12 items-center gap-2 rounded-[27px] border-[3px] border-[#6D28D9] bg-white px-3 shadow-[inset_0_0_0_2px_rgba(255,255,255,.98),0_12px_28px_rgba(109,40,217,.22),0_4px_12px_rgba(17,24,39,.10)] transition duration-300 focus-within:border-[#5B21B6] focus-within:shadow-[inset_0_0_0_2px_rgba(255,255,255,.98),0_14px_34px_rgba(109,40,217,.26),0_5px_14px_rgba(17,24,39,.12)] sm:h-[54px] sm:px-3.5"
                >
                  <Search className="h-[22px] w-[22px] shrink-0 text-[#6D28D9]" />
                  <input
                    ref={mobileInputRef}
                    dir="rtl"
                    name="q"
                    type="search"
                    autoComplete="off"
                    enterKeyHint="search"
                    aria-label="عبارت جستجو در رواج"
                    value={searchValue}
                    onChange={(event) => setSearchValue(event.target.value)}
                    placeholder="محصول، ایده یا نیازت رو جستجو کن..."
                    tabIndex={isSearchOpen ? 0 : -1}
                    className="ravaj-search-input h-full min-w-0 flex-1 border-0 bg-transparent px-2 text-right text-[13px] font-bold text-[#111827] outline-none placeholder:text-right placeholder:text-[#9CA3AF] sm:text-sm"
                  />
                  <button
                    type="button"
                    aria-label="بستن جستجو"
                    onClick={closeSearch}
                    tabIndex={isSearchOpen ? 0 : -1}
                    className="group grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-[12px] text-[#111827] transition duration-300 hover:bg-[#F5EFFF] hover:text-[#6D28D9]"
                  >
                    <X className="h-6 w-6 transition duration-300 group-hover:rotate-90" />
                  </button>
                </form>
              </div>
            </div>
          </div>

          <div
            id="ravaj-mobile-menu"
            className={`grid rounded-[28px] overflow-hidden transition-[grid-template-rows,opacity,transform,margin] duration-500 ease-[cubic-bezier(.22,1,.36,1)] lg:hidden ${
              isMenuOpen
                ? "mt-2 grid-rows-[1fr] translate-y-0 opacity-100"
                : "mt-0 grid-rows-[0fr] -translate-y-3 opacity-0"
            }`}
            aria-hidden={!isMenuOpen}
          >
            <div className="min-h-0 overflow-hidden rounded-[28px]">
              <div className="overflow-hidden rounded-[28px] border border-[#EEF2F7] bg-white/95 p-2 shadow-[0_18px_55px_rgba(17,24,39,.09)]">
                <nav aria-label="منوی موبایل رواج">
                  <ul className="m-0 grid list-none gap-1 p-0">
                    {navItems.map((item, index) => {
                    const isActive = isActiveNavItem(item.href);

                    return (
                      <li key={item.href} className="m-0 list-none p-0">
                        <Link
                          href={item.href}
                          title={item.title}
                          aria-label={item.ariaLabel}
                          aria-current={isActive ? "page" : undefined}
                        style={{
                          transitionDelay: isMenuOpen ? `${index * 45}ms` : "0ms",
                        }}
                        className={`group flex items-center justify-between rounded-2xl px-4 py-3 text-right text-sm font-black transition duration-300 ${
                          isMenuOpen
                            ? "translate-y-0 opacity-100"
                            : "-translate-y-2 opacity-0"
                        } ${
                          isActive
                            ? "bg-[#F5EFFF] text-[#6D28D9]"
                            : "text-[#4B5563] hover:bg-[#F5EFFF] hover:text-[#6D28D9]"
                        }`}
                        >
                          <span className="transition duration-300 group-hover:-translate-x-1">
                            {item.label}
                          </span>
                          {isActive ? (
                            <span className="h-2 w-2 rounded-full bg-[#6D28D9] shadow-[0_0_0_5px_rgba(109,40,217,.10)]" />
                          ) : (
                            <span
                              className="h-2 w-2 rounded-full bg-transparent"
                              aria-hidden="true"
                            />
                          )}
                        </Link>
                      </li>
                    );
                  })}
                  </ul>
                </nav>

                <div className="mt-2 border-t border-[#EEF2F7] pt-2">
                  {!isLoggedIn ? (
                    <button
                      type="button"
                      aria-label="ورود یا ثبت نام در رواج"
                      title="ورود یا ثبت‌نام در رواج"
                      onClick={() => {
                        setOpen(true);
                        setIsMenuOpen(false);
                      }}
                      className={`inline-flex w-full cursor-pointer items-center justify-center gap-3 rounded-2xl bg-gradient-to-l from-[#5A1FD3] via-[#6424DA] to-[#7A2CF1] px-4 py-3.5 text-sm font-black text-white shadow-[0_18px_45px_rgba(109,40,217,.22)] transition duration-300 hover:shadow-[0_24px_60px_rgba(109,40,217,.32)] ${
                        isMenuOpen
                          ? "translate-y-0 opacity-100 delay-150"
                          : "-translate-y-2 opacity-0"
                      }`}
                    >
                      <span>ورود / ثبت‌نام</span>
                      <UserRound className="h-5 w-5" />
                    </button>
                  ) : (
                    <div
                      className={`flex items-center justify-between rounded-2xl bg-[#F5EFFF] p-3 transition duration-300 ${
                        isMenuOpen
                          ? "translate-y-0 opacity-100 delay-150"
                          : "-translate-y-2 opacity-0"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <RavajLogoIcon
                          src={DEFAULT_LOGO_SRC}
                          label="لوگوی رواج"
                          sizes="40px"
                          className="h-10 w-10 rounded-2xl"
                          fallbackClassName="text-sm"
                        />
                        <div className="text-right">
                          <strong className="block text-sm font-black text-[#111827]">
                            سلام، رواجی
                          </strong>
                          <span className="text-xs font-bold text-[#6B7280]">
                            وارد شده‌اید
                          </span>
                        </div>
                      </div>
                      <Bell className="h-5 w-5 text-[#6D28D9]" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        <AuthModal open={open} onClose={() => setOpen(false)} />
      </header>
    </>
  );
}
