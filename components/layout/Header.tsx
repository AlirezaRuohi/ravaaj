"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { Bell, ChevronDown, Menu, Search, UserRound, X } from "lucide-react";
import AuthModal from "../auth/AuthModal";

type RavajHeaderProps = {
  className?: string;
  onSearch?: (value: string) => void;
};

const navItems = [
  { label: "خانه", href: "#", active: true },
  { label: "محصولات", href: "#" },
  { label: "دعوت‌های همراهی", href: "#" },
  { label: "کاش یکی می‌ساخت", href: "#" },
  { label: "جعبه کشف هفتگی", href: "#" },
];

export default function RavajHeader({
  className = "",
  onSearch,
}: RavajHeaderProps) {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [open, setOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");

  const desktopInputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!isSearchOpen) return;

    const timer = window.setTimeout(() => {
      if (window.innerWidth >= 1280) {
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

        @media (prefers-reduced-motion: reduce) {
          .ravaj-header-panel,
          .ravaj-header-item {
            animation: none;
            opacity: 1;
            transform: none;
            will-change: auto;
          }
        }
      `}</style>

      <header
        dir="rtl"
        className={`sticky top-0 z-50 w-full -mb-[64px] py-0 sm:-mb-[72px] xl:-mb-[84px] ${className}`}
        style={{ transform: "translateZ(0)" }}
      >
        <div className="mx-auto w-full max-w-[1370px] px-3 sm:px-5 lg:px-6 xl:px-8">
          <div
            className="ravaj-header-panel flex h-[64px] items-center justify-between gap-2 px-2 transition-colors duration-200 sm:h-[72px] sm:gap-3 sm:px-3 xl:h-[84px] xl:px-5"
            style={{
              borderRadius: "0 0 28px 28px",
              border: "1px solid rgba(236, 239, 245, 0.95)",
              borderTop: 0,
              background: "rgba(255, 255, 255, 0.94)",
              boxShadow: "0 18px 50px rgba(17, 24, 39, 0.08)",
              contain: "paint",
            }}
          >
            <a
              href="#"
              className="ravaj-header-item ravaj-header-item-logo group flex min-w-0 items-center gap-2 sm:gap-3"
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[16px] bg-gradient-to-br from-[#6D28D9] via-[#7A2CF1] to-[#FBBF24] text-xl font-black text-white shadow-[0_14px_34px_rgba(109,40,217,.22)] transition duration-300 group-hover:scale-105 sm:h-12 sm:w-12 sm:text-2xl xl:h-14 xl:w-14 xl:text-3xl">
                ر
              </span>

              <span className="hidden min-w-0 flex-col leading-none sm:flex">
                <strong className="text-xl font-black tracking-[-0.05em] text-[#111827] xl:text-2xl">
                  رواج
                </strong>
                <span className="mt-1.5 text-[11px] font-black text-[#7A8190] xl:mt-2 xl:text-xs">
                  کشف محصولات تازه
                </span>
              </span>
            </a>

            <nav
              className="ravaj-header-item ravaj-header-item-nav hidden xl:block"
              aria-label="ناوبری اصلی"
            >
              <div className="flex items-center gap-1 rounded-full border border-[#EEF2F7] bg-white/72 p-1.5 shadow-[0_14px_36px_rgba(17,24,39,.05)]">
                {navItems.map((item) => (
                  <a
                    key={item.label}
                    href={item.href}
                    className={`group relative isolate overflow-hidden rounded-full px-3 py-2.5 text-sm font-black 2xl:px-5 transition duration-300 focus-visible:outline focus-visible:outline-4 focus-visible:outline-[#D4BBFF] ${
                      item.active
                        ? "text-[#6D28D9]"
                        : "text-[#4B5563] hover:text-[#111827]"
                    }`}
                  >
                    <span
                      className={`absolute inset-0 -z-10 rounded-full transition duration-300 ${
                        item.active
                          ? "bg-[#F5EFFF] opacity-100 shadow-[inset_0_0_0_1px_rgba(212,187,255,.75)]"
                          : "scale-90 bg-gradient-to-l from-[#F5EFFF] to-[#FFF9E8] opacity-0 group-hover:scale-100 group-hover:opacity-100"
                      }`}
                    />
                    <span className="absolute inset-x-5 bottom-1 h-[2px] origin-center scale-x-0 rounded-full bg-gradient-to-l from-[#6D28D9] to-[#FBBF24] transition duration-300 group-hover:scale-x-100" />
                    <span className="relative z-10 inline-block transition duration-300 group-hover:-translate-y-0.5">
                      {item.label}
                    </span>
                  </a>
                ))}
              </div>
            </nav>

            <div
              dir="ltr"
              className="ravaj-header-item ravaj-header-item-actions flex shrink-0 items-center justify-end gap-2 2xl:gap-3"
            >
              <form
                dir="rtl"
                onSubmit={submitSearch}
                className={`relative hidden h-14 items-center overflow-hidden rounded-[20px] border border-[#EEF2F7] bg-white text-[#111827] shadow-[0_16px_38px_rgba(17,24,39,.08)] transition-[width,box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:shadow-[0_22px_54px_rgba(109,40,217,.12)] xl:flex ${
                  isSearchOpen ? "w-[280px] 2xl:w-[340px]" : "w-14"
                }`}
              >
                <button
                  type="button"
                  aria-label="جستجو"
                  onClick={toggleSearch}
                  className="group absolute right-0 top-0 z-20 grid h-14 w-14 shrink-0 cursor-pointer place-items-center rounded-[20px] bg-white text-[#111827] transition duration-300 hover:text-[#6D28D9] focus-visible:outline focus-visible:outline-4 focus-visible:outline-[#D4BBFF]"
                >
                  <Search className="h-7 w-7 stroke-[2.5] transition duration-300 group-hover:rotate-[-6deg] group-hover:scale-110" />
                </button>

                <input
                  ref={desktopInputRef}
                  dir="rtl"
                  value={searchValue}
                  onChange={(event) => setSearchValue(event.target.value)}
                  placeholder="جستجو در رواج..."
                  className={`h-full w-full min-w-0 border-0 bg-transparent pr-16 pl-14 text-right text-sm font-bold text-[#111827] outline-none transition-opacity duration-200 placeholder:text-right placeholder:text-[#9CA3AF] ${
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
                  className={`group absolute left-2 top-1/2 z-20 grid h-10 w-10 -translate-y-1/2 shrink-0 place-items-center rounded-2xl text-[#111827] transition duration-300 focus-visible:outline focus-visible:outline-4 focus-visible:outline-[#D4BBFF] ${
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
                aria-label="جستجو"
                onClick={toggleSearch}
                className="group grid h-11 w-11 cursor-pointer place-items-center rounded-[16px] border border-[#EEF2F7] bg-white text-[#111827] shadow-[0_12px_30px_rgba(17,24,39,.07)] transition duration-300 hover:bg-[#F5EFFF] hover:text-[#6D28D9] hover:shadow-[0_18px_42px_rgba(109,40,217,.12)] focus-visible:outline focus-visible:outline-4 focus-visible:outline-[#D4BBFF] sm:h-12 sm:w-12 xl:hidden"
              >
                <Search className="h-6 w-6 stroke-[2.5] transition duration-300 group-hover:rotate-[-6deg] group-hover:scale-110" />
              </button>

              {!isLoggedIn ? (
                <button
                  type="button"
                  aria-label="ورود یا ثبت نام"
                  onClick={() => setOpen(true)}
                  className="group hidden h-14 cursor-pointer items-center justify-center gap-3 rounded-[20px] bg-gradient-to-l from-[#5A1FD3] via-[#6424DA] to-[#7A2CF1] px-4 text-sm 2xl:px-6 2xl:text-base font-black text-white shadow-[0_18px_45px_rgba(109,40,217,.26)] transition duration-300 hover:shadow-[0_24px_60px_rgba(109,40,217,.36)] focus-visible:outline focus-visible:outline-4 focus-visible:outline-[#D4BBFF] xl:inline-flex"
                >
                  <span>ورود / ثبت‌نام</span>
                  <UserRound className="h-6 w-6 stroke-[2.3] transition duration-300 group-hover:scale-110" />
                </button>
              ) : (
                <div className="hidden items-center gap-2 xl:flex">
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
                    <span className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-[#6D28D9] to-[#FBBF24] text-sm font-black text-white shadow-[0_10px_26px_rgba(109,40,217,.22)] transition duration-300 group-hover:scale-105">
                      ر
                    </span>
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
                aria-label="باز کردن منو"
                onClick={toggleMenu}
                className="group grid h-11 w-11 cursor-pointer place-items-center rounded-[16px] border border-[#EEF2F7] bg-white text-[#111827] shadow-[0_12px_30px_rgba(17,24,39,.07)] transition duration-300 hover:bg-[#F5EFFF] hover:text-[#6D28D9] hover:shadow-[0_18px_42px_rgba(109,40,217,.12)] focus-visible:outline focus-visible:outline-4 focus-visible:outline-[#D4BBFF] sm:h-12 sm:w-12 xl:hidden"
              >
                {isMenuOpen ? (
                  <X className="h-6 w-6 transition duration-300 group-hover:rotate-90" />
                ) : (
                  <Menu className="h-6 w-6 transition duration-300 group-hover:scale-110" />
                )}
              </button>
            </div>
          </div>

          <div
            className={`grid rounded-[34px] overflow-hidden transition-[grid-template-rows,opacity,transform,margin] duration-500 ease-[cubic-bezier(.22,1,.36,1)] xl:hidden ${
              isSearchOpen
                ? "mt-3 grid-rows-[1fr] translate-y-0 opacity-100"
                : "mt-0 grid-rows-[0fr] -translate-y-3 opacity-0"
            }`}
            aria-hidden={!isSearchOpen}
          >
            <div className="min-h-0 overflow-hidden rounded-[34px]">
              <div className="overflow-hidden rounded-[34px] bg-[#F7F8FC]/95 p-2 shadow-[0_18px_48px_rgba(17,24,39,.06)]">
                <form
                  dir="rtl"
                  onSubmit={submitSearch}
                  className="flex h-14 items-center gap-3 overflow-hidden rounded-[28px] border border-[#D9C7FF] bg-white px-4 shadow-[0_18px_50px_rgba(109,40,217,.10)] transition duration-300 focus-within:border-[#B99CFF] focus-within:shadow-[0_22px_64px_rgba(109,40,217,.16)]"
                >
                  <Search className="h-6 w-6 shrink-0 text-[#6D28D9]" />
                  <input
                    ref={mobileInputRef}
                    dir="rtl"
                    value={searchValue}
                    onChange={(event) => setSearchValue(event.target.value)}
                    placeholder="جستجو در رواج..."
                    tabIndex={isSearchOpen ? 0 : -1}
                    className="h-full min-w-0 flex-1 border-0 bg-transparent px-2 text-right text-sm font-black text-[#111827] outline-none placeholder:text-right placeholder:text-[#9CA3AF]"
                  />
                  <button
                    type="button"
                    aria-label="بستن جستجو"
                    onClick={closeSearch}
                    tabIndex={isSearchOpen ? 0 : -1}
                    className="group grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-2xl text-[#111827] transition duration-300 hover:bg-[#F5EFFF] hover:text-[#6D28D9]"
                  >
                    <X className="h-6 w-6 transition duration-300 group-hover:rotate-90" />
                  </button>
                </form>
              </div>
            </div>
          </div>

          <div
            className={`grid rounded-[28px] overflow-hidden transition-[grid-template-rows,opacity,transform,margin] duration-500 ease-[cubic-bezier(.22,1,.36,1)] xl:hidden ${
              isMenuOpen
                ? "mt-2 grid-rows-[1fr] translate-y-0 opacity-100"
                : "mt-0 grid-rows-[0fr] -translate-y-3 opacity-0"
            }`}
            aria-hidden={!isMenuOpen}
          >
            <div className="min-h-0 overflow-hidden rounded-[28px]">
              <div className="overflow-hidden rounded-[28px] border border-[#EEF2F7] bg-white/95 p-2 shadow-[0_18px_55px_rgba(17,24,39,.09)]">
                <div className="grid gap-1">
                  {navItems.map((item, index) => (
                    <a
                      key={item.label}
                      href={item.href}
                      style={{
                        transitionDelay: isMenuOpen ? `${index * 45}ms` : "0ms",
                      }}
                      className={`group flex items-center justify-between rounded-2xl px-4 py-3 text-right text-sm font-black transition duration-300 ${
                        isMenuOpen
                          ? "translate-y-0 opacity-100"
                          : "-translate-y-2 opacity-0"
                      } ${
                        item.active
                          ? "bg-[#F5EFFF] text-[#6D28D9]"
                          : "text-[#4B5563] hover:bg-[#F5EFFF] hover:text-[#6D28D9]"
                      }`}
                    >
                      <span className="transition duration-300 group-hover:-translate-x-1">
                        {item.label}
                      </span>
                      {item.active ? (
                        <span className="h-2 w-2 rounded-full bg-[#6D28D9] shadow-[0_0_0_5px_rgba(109,40,217,.10)]" />
                      ) : (
                        <span
                          className="h-2 w-2 rounded-full bg-transparent"
                          aria-hidden="true"
                        />
                      )}
                    </a>
                  ))}
                </div>

                <div className="mt-2 border-t border-[#EEF2F7] pt-2">
                  {!isLoggedIn ? (
                    <button
                      type="button"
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
                        <span className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-[#6D28D9] to-[#FBBF24] text-sm font-black text-white">
                          ر
                        </span>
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
