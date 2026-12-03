"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ResilientImage } from "@/components/media/ResilientImage";
import { FormEvent, useCallback, useEffect, useRef, useState, type ReactNode, type RefObject, type SyntheticEvent } from "react";
import { createPortal } from "react-dom";
import { Bell, Check, CheckCheck, ChevronDown, LoaderCircle, Menu, Search, UserRound, X } from "lucide-react";
import { useHeaderUser, type HeaderUser } from "@/lib/hooks/useHeaderUser";
import { IdentityAvatar } from "@/components/identity/IdentityAvatar";
import { useHasMounted } from "@/lib/hooks/useHasMounted";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import dynamic from "next/dynamic";
import { startHeaderNotificationPolling } from "@/lib/notifications/header-polling";
import { safeNotificationActionHref } from "@/lib/notifications/action-href";
import { recordNotificationActionClick } from "@/lib/notifications/observation-client";

const AuthModal = dynamic(() => import("@/components/auth/AuthModal"), { ssr: false });

// Popovers render through a portal so they remain correctly positioned above the header
// without relying on the header panel's containment or overflow.
function HeaderPopover({
  open,
  onClose,
  anchorRef,
  width = 240,
  children,
}: {
  open: boolean;
  onClose: () => void;
  anchorRef: RefObject<HTMLButtonElement | null>;
  width?: number;
  children: ReactNode;
}) {
  const mounted = useHasMounted();
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null);


  useEffect(() => {
    if (!open) return;
    const update = () => {
      const el = anchorRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const w = Math.min(width, window.innerWidth - 16);
      // align the panel's right edge with the button (RTL), then clamp on-screen
      let left = r.right - w;
      left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
      setPos({ top: r.bottom + 10, left, width: w });
    };
    const cancelInitialUpdate = scheduleEffectTask(update);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      cancelInitialUpdate();
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open, anchorRef, width]);

  if (!mounted || !open || !pos) return null;

  const stopPanelEvent = (event: SyntheticEvent<HTMLDivElement>) => {
    event.stopPropagation();
    const nativeEvent = event.nativeEvent as Event & { stopImmediatePropagation?: () => void };
    nativeEvent.stopImmediatePropagation?.();
  };

  return createPortal(
    <>
      <div onPointerDown={onClose} className="fixed inset-0 z-[9990]" aria-hidden="true" />
      <div
        dir="rtl"
        tabIndex={-1}
        onPointerDown={stopPanelEvent}
        onMouseDown={stopPanelEvent}
        onClick={stopPanelEvent}
        style={{ position: "fixed", top: pos.top, left: pos.left, width: pos.width }}
        className="pointer-events-auto z-[9991] max-h-[70vh] overflow-y-auto rounded-[20px] border border-[#EEF2F7] bg-white p-2 shadow-[0_24px_60px_rgba(17,24,39,.18)]"
      >
        {children}
      </div>
    </>,
    document.body,
  );
}

function dashboardPaymentNotificationHref(targetHref: string | null | undefined): string | null {
  const raw = targetHref?.trim();
  if (!raw?.startsWith("/") || raw.startsWith("//")) return null;

  try {
    const parsed = new URL(raw, "https://ravaj.local");
    if (!["/payment/success", "/payment/failed", "/payment/receipt"].includes(parsed.pathname)) return null;
    const orderCode = parsed.searchParams.get("order")?.trim();
    return orderCode
      ? `/me?view=payments&payment=${encodeURIComponent(orderCode)}`
      : "/me?view=payments";
  } catch {
    return null;
  }
}

type RavajHeaderProps = {
  className?: string;
  onSearch?: (value: string) => void;
  initialUser?: HeaderUser | null;
};

type NotificationBellButtonProps = {
  unread: number;
  open: boolean;
  onClick: (button: HTMLButtonElement) => void;
  variant: "compact" | "desktop";
};

function NotificationBellButton({ unread, open, onClick, variant }: NotificationBellButtonProps) {
  const compact = variant === "compact";
  const unreadLabel = unread > 0 ? `${unread.toLocaleString("fa-IR")} اعلان علامت‌نخورده` : "بدون اعلان علامت‌نخورده";

  return (
    <button
      type="button"
      onClick={(event) => onClick(event.currentTarget)}
      aria-label={`اعلان‌ها؛ ${unreadLabel}`}
      aria-expanded={open}
      aria-haspopup="dialog"
      aria-controls="ravaj-header-notifications"
      data-header-notification-bell={variant}
      data-unread-count={unread}
      className={
        compact
          ? "group relative grid h-11 w-11 cursor-pointer place-items-center rounded-[16px] border border-[#EEF2F7] bg-white text-[#111827] shadow-[0_12px_30px_rgba(17,24,39,.07)] transition duration-300 hover:bg-[#F5EFFF] hover:text-[#6D28D9] hover:shadow-[0_18px_42px_rgba(109,40,217,.12)] focus-visible:outline focus-visible:outline-4 focus-visible:outline-[#D4BBFF] sm:h-12 sm:w-12 min-[1200px]:hidden"
          : "group relative hidden h-14 w-14 cursor-pointer place-items-center rounded-[20px] border border-[#EEF2F7] bg-white text-[#111827] shadow-[0_16px_38px_rgba(17,24,39,.08)] transition duration-300 hover:bg-[#FBFAFF] hover:text-[#6D28D9] hover:shadow-[0_22px_54px_rgba(109,40,217,.14)] focus-visible:outline focus-visible:outline-4 focus-visible:outline-[#D4BBFF] min-[1200px]:grid"
      }
    >
      <Bell className="h-6 w-6 stroke-[2.4] transition duration-300 group-hover:-rotate-12 group-hover:scale-110" />
      {unread > 0 ? (
        <span
          aria-hidden="true"
          data-header-notification-badge
          className={`absolute z-30 grid min-w-5 place-items-center rounded-full bg-rose-500 px-1 font-black leading-none text-white ring-2 ring-white ${
            compact
              ? "right-0 top-0 h-5 text-[10px] sm:right-0.5 sm:top-0.5"
              : "right-0.5 top-0.5 h-5 text-[10px]"
          }`}
        >
          {unread.toLocaleString("fa-IR")}
        </span>
      ) : null}
    </button>
  );
}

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
const DISCOVERY_PREFETCH = new Set(["/products", "/needs", "/hamrahi"]);
const DEFAULT_LOGO_SRC = "/icons/ravaj-header.webp";

const navItems: NavItem[] = [
  {
    label: "خانه",
    href: "/",
    title: "صفحه اصلی رواج",
    ariaLabel: "رفتن به صفحه اصلی رواج",
    description: "کشف محصولات، ثبت نیاز و همراهی با سازنده‌ها در رواج",
  },
  {
    label: "محصولات",
    href: "/products",
    title: "محصولات تازه در رواج",
    ariaLabel: "مشاهده محصولات تازه در رواج",
    description: "لیست محصولات نو، ابزارها و سرویس‌های تازه قابل کشف در رواج",
  },
  {
    label: "همراهی‌ها",
    href: "/hamrahi",
    title: "همراهی‌ها؛ مشارکت در ساخت و عرضه محصولات",
    ariaLabel: "مشاهده همراهی‌ها در رواج",
    description: "مشارکت با محصولاتی که برای ساخت، تکمیل یا عرضه به همراه نیاز دارند",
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
    description: "منتخب هفتگی محصولات، نیازها و همراهی‌های تازه برای کشف زودتر",
  },
];

function RavajLogoIcon({
  src,
  label,
  className = "",
  fallbackClassName = "",
  imageClassName = "",
  priority = false,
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

  const fallback = (
    <span className={`grid h-full w-full place-items-center bg-gradient-to-br from-[#6D28D9] via-[#7A2CF1] to-[#FBBF24] font-black text-white ${fallbackClassName}`}>
      ر
    </span>
  );

  return (
    <span
      className={`relative grid shrink-0 place-items-center overflow-hidden ${className}`}
    >
      {!normalizedSrc ? fallback : (
        <ResilientImage
          src={normalizedSrc}
          alt={label}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
          draggable={false}
          className={`absolute inset-0 h-full w-full object-contain ${imageClassName}`}
          fallback={fallback}
        />
      )}
    </span>
  );
}

export default function RavajHeader({
  className = "",
  onSearch,
  initialUser,
}: RavajHeaderProps) {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { user, loading: userLoading, refresh } = useHeaderUser(initialUser);
  const isLoggedIn = Boolean(user);
  const authPending = userLoading && !user;
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalHasOpened, setAuthModalHasOpened] = useState(false);
  const openAuthModal = () => {
    setAuthModalHasOpened(true);
    setAuthModalOpen(true);
  };
  const displayName = user?.name?.trim() || "رواجی";
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const bellBtnRef = useRef<HTMLButtonElement | null>(null);
  const scrollProgressRef = useRef<HTMLDivElement | null>(null);

  // اعلان‌های واقعیِ کاربر در آیکون زنگِ هدر
  type HeaderNotif = { id: string; type?: string | null; title: string; body: string | null; entityType: string | null; entitySlug: string | null; discussionId: string | null; targetHref: string | null; read: boolean; createdAt: string };
  const [notifs, setNotifs] = useState<HeaderNotif[]>([]);
  const [unread, setUnread] = useState(0);
  const [notificationBusyId, setNotificationBusyId] = useState<string | null>(null);
  const [notificationMarkAllBusy, setNotificationMarkAllBusy] = useState(false);
  const [notificationError, setNotificationError] = useState("");
  const notifSignatureRef = useRef("");
  const notificationViewKey = (n: HeaderNotif) => {
    const haystack = [n.type, n.entityType, n.entitySlug, n.title, n.body].filter(Boolean).join(" ").toLowerCase();
    if (["support", "ticket", "تیکت", "پشتیبانی"].some((key) => haystack.includes(key))) return "support";
    if (["reply", "discussion", "comment", "گفت‌وگو", "کامنت"].some((key) => haystack.includes(key))) return "messages";
    if (["wallet", "credit", "wallet_topup", "wallet_referral", "wallet_adjustment", "اعتبار هدیه", "کیف پول", "شارژ کیف پول"].some((key) => haystack.includes(key))) return "wallet";
    if (["referral", "invite", "دعوت", "معرفی"].some((key) => haystack.includes(key))) return "invite";
    if (["payment", "refund", "پرداخت", "بازپرداخت"].some((key) => haystack.includes(key))) return "payments";
    return undefined;
  };
  const publishNotificationSnapshot = useCallback((items: HeaderNotif[], count: number, force = false) => {
    const signature = `${count}:${items.map((item) => item.id).join(",")}`;
    if (!force && notifSignatureRef.current === signature) return;
    notifSignatureRef.current = signature;
    window.dispatchEvent(new CustomEvent("ravaj:notifications-sync", { detail: { notifications: items, unread: count } }));
  }, []);
  const notifyNotificationsChanged = (items = notifs, count = unread) => {
    publishNotificationSnapshot(items, count, true);
    window.dispatchEvent(new Event("ravaj:notifications-changed"));
  };

  useEffect(() => {
    if (authPending || !isLoggedIn) return;
    return startHeaderNotificationPolling({
      enabled: true,
      load: (signal) => {
        return fetch("/api/me/notifications", { credentials: "include", cache: "no-store", signal })
          .then(async (response) => {
            if (!response.ok) throw new Error("notifications request failed");
            return response.json() as Promise<{ notifications?: HeaderNotif[]; unread?: number; loggedIn?: boolean }>;
          })
          .then((d) => {
            if (signal.aborted) return;
            const hasSession = d.loggedIn === true;
            if (!hasSession) {
              setNotifs([]);
              setUnread(0);
              publishNotificationSnapshot([], 0);
              return;
            }
            const items = (d.notifications ?? [])
              .filter((n: HeaderNotif) => !n.read)
              .sort((a: HeaderNotif, b: HeaderNotif) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
            const count = d.unread ?? items.length;
            setNotifs(items);
            setUnread(count);
            publishNotificationSnapshot(items, count);
          });
      },
    });
  }, [authPending, isLoggedIn, publishNotificationSnapshot]);

  const markOneNotifRead = async (id: string) => {
    if (notificationBusyId || notificationMarkAllBusy) return;
    const previousNotifs = notifs;
    const previousUnread = unread;
    const nextNotifs = notifs.filter((n) => n.id !== id);
    const nextUnread = Math.max(0, unread - 1);
    setNotificationBusyId(id);
    setNotificationError("");
    setNotifs(nextNotifs);
    setUnread(nextUnread);
    publishNotificationSnapshot(nextNotifs, nextUnread, true);

    try {
      const response = await fetch("/api/me/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ ids: [id] }),
      });
      const result = await response.json().catch(() => ({})) as { ok?: boolean; unread?: number };
      if (!response.ok || result.ok !== true) throw new Error("mark read failed");
      const confirmedUnread = typeof result.unread === "number" ? result.unread : nextUnread;
      setUnread(confirmedUnread);
      notifyNotificationsChanged(nextNotifs, confirmedUnread);
    } catch {
      setNotifs(previousNotifs);
      setUnread(previousUnread);
      publishNotificationSnapshot(previousNotifs, previousUnread, true);
      setNotificationError("خوانده‌کردن اعلان انجام نشد. دوباره تلاش کن.");
    } finally {
      setNotificationBusyId(null);
    }
  };

  const markAllHeaderNotificationsRead = async () => {
    if (notificationMarkAllBusy || notificationBusyId || unread === 0) return;
    const previousNotifs = notifs;
    const previousUnread = unread;
    setNotificationMarkAllBusy(true);
    setNotificationError("");
    setNotifs([]);
    setUnread(0);
    publishNotificationSnapshot([], 0, true);

    try {
      const response = await fetch("/api/me/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ all: true }),
      });
      const result = await response.json().catch(() => ({})) as { ok?: boolean };
      if (!response.ok || result.ok !== true) throw new Error("mark all read failed");
      notifyNotificationsChanged([], 0);
    } catch {
      setNotifs(previousNotifs);
      setUnread(previousUnread);
      publishNotificationSnapshot(previousNotifs, previousUnread, true);
      setNotificationError("خوانده‌کردن همه اعلان‌ها انجام نشد.");
    } finally {
      setNotificationMarkAllBusy(false);
    }
  };
  const notifHref = (n: HeaderNotif) => {
    const paymentDashboardHref = dashboardPaymentNotificationHref(n.targetHref);
    if (paymentDashboardHref) return paymentDashboardHref;
    const directHref = safeNotificationActionHref(n.targetHref);
    if (directHref) return directHref;
    if (notificationViewKey(n) === "wallet") return "/me?view=wallet";
    if (notificationViewKey(n) === "payments") return "/me?view=payments";
    if (notificationViewKey(n) === "support") return "/me?view=support";
    if (!n.entityType || !n.entitySlug) return "/me?view=messages";
    const prefix = n.entityType === "product" ? "/products/" : n.entityType === "need" ? "/needs/" : "/hamrahi/";
    const base = `${prefix}${encodeURIComponent(n.entitySlug)}`;
    return n.discussionId ? `${base}?discussion=${encodeURIComponent(n.discussionId)}#discussions` : base;
  };

  const notificationActionLabel = (n: HeaderNotif) => {
    const view = notificationViewKey(n);
    if (view === "support") return "مشاهده تیکت پشتیبانی";
    if (view === "messages") return "مشاهده گفت‌وگو";
    if (view === "wallet") return "مشاهده کیف پول";
    if (view === "invite") return "مشاهده دعوت‌ها";
    if (view === "payments") return "مشاهده پرداخت‌ها و رسیدها";
    if (n.entityType === "campaign") return "مشاهده همراهی";
    if (n.entityType === "product") return "مشاهده محصول";
    if (n.entityType === "need") return "مشاهده نیاز";
    return "مشاهده اعلان";
  };
  const showNotificationBell = isLoggedIn;

  const pathname = usePathname();
  const router = useRouter();
  const discoveryTimer = useRef<number | undefined>(undefined);
  const recentPrefetch = useRef(new Map<string, number>());
  const stopDiscoveryPrefetch = useCallback(() => window.clearTimeout(discoveryTimer.current), []);
  useEffect(() => stopDiscoveryPrefetch, [stopDiscoveryPrefetch]);

  function prefetchDiscovery(href: string) {
    if (!DISCOVERY_PREFETCH.has(href) || href === pathname) return;
    if (href === "/needs" && (isLoggedIn || authPending)) return;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (connection?.saveData || connection?.effectiveType?.endsWith("2g")) return;
    stopDiscoveryPrefetch();
    discoveryTimer.current = window.setTimeout(() => {
      const last = recentPrefetch.current.get(href);
      if (last !== undefined && performance.now() - last < 30_000) return;
      recentPrefetch.current.set(href, performance.now());
      router.prefetch(href);
    }, 120);
  }

  const showScrollProgress = ![
    "/me",
    "/admin",
    "/creator",
    "/auth",
    "/auth2",
  ].some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

  useEffect(() => {
    if (!showScrollProgress) return;

    let frame = 0;
    let observer: ResizeObserver | null = null;

    const update = () => {
      frame = 0;
      const root = document.documentElement;
      const maximumScroll = Math.max(0, root.scrollHeight - window.innerHeight);
      const progress = maximumScroll > 0
        ? Math.min(1, Math.max(0, window.scrollY / maximumScroll))
        : 0;
      const percentage = Math.round(progress * 100);

      const bar = scrollProgressRef.current;
      if (bar) {
        bar.style.setProperty("--ravaj-scroll-progress-width", `${progress * 100}%`);
        bar.style.setProperty("--ravaj-scroll-progress-opacity", progress >= 0.003 ? "1" : "0");
        bar.setAttribute("aria-valuenow", String(percentage));
      }

    };

    const scheduleUpdate = () => {
      if (frame) return;
      frame = requestAnimationFrame(update);
    };

    const cancelInitialUpdate = scheduleEffectTask(update);
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });

    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(scheduleUpdate);
      observer.observe(document.documentElement);
      observer.observe(document.body);
    }

    return () => {
      cancelInitialUpdate();
      if (frame) cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, [pathname, showScrollProgress]);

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

  function toggleNotifications(anchor: HTMLButtonElement) {
    bellBtnRef.current = anchor;
    setIsSearchOpen(false);
    setIsMenuOpen(false);
    setNotificationError("");
    setNotifOpen((value) => !value);
  }

  function toggleSearch() {
    if (isSearchOpen) {
      closeSearch();
      return;
    }

    setIsSearchOpen(true);
    setIsMenuOpen(false);
    setNotifOpen(false);
  }

  function toggleMenu() {
    setIsMenuOpen((value) => !value);
    setIsSearchOpen(false);
    setNotifOpen(false);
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

        .ravaj-scroll-progress-fill {
          --ravaj-scroll-progress-width: 0%;
          --ravaj-scroll-progress-opacity: 0;
          position: absolute;
          right: 0;
          top: 0;
          width: var(--ravaj-scroll-progress-width);
          height: 4px;
          overflow: hidden;
          border-radius: 9999px;
          opacity: var(--ravaj-scroll-progress-opacity);
          will-change: width, opacity;
          background: linear-gradient(
            90deg,
            #c4b5fd 0%,
            #9f7aea 24%,
            #7c3aed 58%,
            #5b21b6 100%
          );
          box-shadow:
            inset 0 1px 0 rgba(255, 255, 255, 0.68),
            0 0 7px rgba(124, 58, 237, 0.34),
            0 2px 8px rgba(76, 29, 149, 0.16);
          transition: opacity 140ms ease-out;
        }

        .ravaj-scroll-progress-fill::before {
          content: "";
          position: absolute;
          inset: 0;
          border-radius: inherit;
          background: linear-gradient(
            180deg,
            rgba(255, 255, 255, 0.42) 0%,
            rgba(255, 255, 255, 0.08) 48%,
            rgba(255, 255, 255, 0) 100%
          );
          pointer-events: none;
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
          .ravaj-search-dropdown,
          .ravaj-scroll-progress-fill {
            animation: none;
            opacity: 1;
            will-change: auto;
          }

          .ravaj-header-panel,
          .ravaj-header-item,
          .ravaj-search-dropdown {
            transform: none;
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
        className={`sticky top-0 z-50 w-full -mb-[var(--site-header-height)] py-0 ${className}`}
        style={{ transform: "translateZ(0)" }}
      >
        <div className="mx-auto w-full max-w-[1500px] px-3 sm:px-5 lg:px-8">
          <div
            className="ravaj-header-panel relative z-20 flex h-[var(--site-header-height)] items-center justify-between gap-2 px-2 transition-colors duration-200 sm:gap-3 sm:px-3 min-[1120px]:gap-3 min-[1200px]:gap-3 min-[1280px]:gap-4 xl:px-5"
            style={{
              borderRadius: "0 0 28px 28px",
              border: "1px solid rgba(236, 239, 245, 0.95)",
              borderTop: 0,
              background: "rgba(255, 255, 255, 0.94)",
              boxShadow: "0 18px 50px rgba(17, 24, 39, 0.08)",
              contain: "layout",
            }}
          >
            {showScrollProgress ? (
              <div
                className="ravaj-scroll-progress-layer pointer-events-none absolute inset-x-3 top-1 z-40 h-4 overflow-visible sm:inset-x-4 xl:inset-x-5"
              >
                <div
                  ref={scrollProgressRef}
                  role="progressbar"
                  aria-label="میزان پیمایش صفحه"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={0}
                  className="ravaj-scroll-progress-fill"
                />
              </div>
            ) : null}

            <Link
              href="/"
              aria-label={`${SITE_NAME} | ${SITE_TAGLINE}`}
              data-tooltip={`${SITE_NAME} | ${SITE_TAGLINE}`}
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
              className="ravaj-header-item ravaj-header-item-nav relative hidden lg:block"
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
                        prefetch={DISCOVERY_PREFETCH.has(item.href) ? false : undefined}
                        onMouseEnter={() => prefetchDiscovery(item.href)}
                        onMouseLeave={stopDiscoveryPrefetch}
                        onFocus={() => prefetchDiscovery(item.href)}
                        onBlur={stopDiscoveryPrefetch}
                        onNavigate={stopDiscoveryPrefetch}
                        data-tooltip={item.title}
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
                aria-label="جست‌وجو در محصولات، نیازها و همراهی‌های رواج"
                action={SEARCH_PATH}
                method="GET"
                onSubmit={submitSearch}
                className={`relative hidden h-12 min-[1360px]:h-[52px] min-[1440px]:h-14 items-center overflow-hidden rounded-[27px] border border-[#EEF2F7] bg-white text-[#111827] shadow-[0_16px_38px_rgba(17,24,39,.08)] transition-[width,box-shadow] duration-300 hover:shadow-[0_22px_54px_rgba(109,40,217,.12)] min-[1200px]:flex ${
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
                  placeholder="محصول، نیاز یا همراهی را جست‌وجو کن..."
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

              {showNotificationBell ? (
                <NotificationBellButton
                  unread={unread}
                  open={notifOpen}
                  onClick={toggleNotifications}
                  variant="compact"
                />
              ) : null}

              {showNotificationBell ? (
                <NotificationBellButton
                  unread={unread}
                  open={notifOpen}
                  onClick={toggleNotifications}
                  variant="desktop"
                />
              ) : null}

              {authPending ? (
                <div
                  aria-hidden="true"
                  className="hidden h-14 w-[180px] items-center gap-3 rounded-[20px] border border-[#EEF2F7] bg-white px-3 lg:flex"
                >
                  <span className="h-10 w-10 shrink-0 animate-pulse rounded-2xl bg-violet-100/70" />
                  <span className="min-w-0 flex-1 space-y-2">
                    <span className="block h-3 w-24 animate-pulse rounded-full bg-slate-200" />
                    <span className="block h-2.5 w-16 animate-pulse rounded-full bg-slate-100" />
                  </span>
                </div>
              ) : !isLoggedIn ? (
                <button
                  type="button"
                  onClick={() => openAuthModal()}
                  aria-label="ورود یا ثبت نام در رواج"
                  data-tooltip="ورود یا ثبت‌نام در رواج"
                  className="group hidden h-12 cursor-pointer items-center justify-center gap-2 rounded-[18px] bg-gradient-to-l from-[#5A1FD3] via-[#6424DA] to-[#7A2CF1] px-3 text-xs font-black text-white shadow-[0_18px_45px_rgba(109,40,217,.26)] transition duration-300 hover:shadow-[0_24px_60px_rgba(109,40,217,.36)] focus-visible:outline focus-visible:outline-4 focus-visible:outline-[#D4BBFF] lg:inline-flex min-[1120px]:h-11 min-[1120px]:gap-1.5 min-[1120px]:rounded-[16px] min-[1120px]:px-2.5 min-[1120px]:text-[11px] min-[1280px]:h-12 min-[1280px]:gap-2 min-[1280px]:px-3 min-[1280px]:text-xs min-[1440px]:h-14 min-[1440px]:gap-3 min-[1440px]:rounded-[20px] min-[1440px]:px-4 min-[1440px]:text-sm 2xl:px-6 2xl:text-base"
                >
                  <span>ورود / ثبت‌نام</span>
                  <UserRound className="h-5 w-5 min-[1440px]:h-6 min-[1440px]:w-6 stroke-[2.3] transition duration-300 group-hover:scale-110" />
                </button>
              ) : (
                <div className="hidden items-center gap-2 lg:flex">
                  <Link
                    href="/me"
                    aria-label="داشبورد من"
                    className="group inline-flex h-14 cursor-pointer items-center justify-center gap-3 rounded-[20px] border border-[#EEF2F7] bg-white px-3 text-[#111827] shadow-[0_16px_38px_rgba(17,24,39,.08)] transition duration-300 hover:bg-[#FBFAFF] hover:shadow-[0_24px_60px_rgba(109,40,217,.14)] focus-visible:outline focus-visible:outline-4 focus-visible:outline-[#D4BBFF]"
                  >
                    <IdentityAvatar
                      avatar={user?.avatar}
                      name={displayName}
                      plusBadge={user?.plusBadge === true}
                      className="h-10 w-10 transition duration-300 group-hover:scale-105"
                      avatarClassName="rounded-2xl text-sm shadow-[0_10px_26px_rgba(109,40,217,.22)]"
                    />
                    <span dir="rtl" className="text-right leading-none">
                      <strong className="block max-w-[120px] truncate text-sm font-black text-[#111827]">
                        سلام، {displayName}
                      </strong>
                      <span className="mt-1 block text-[11px] font-bold text-[#6B7280]">داشبورد من</span>
                    </span>
                  </Link>

                </div>
              )}

              {showNotificationBell ? (
                <HeaderPopover open={notifOpen} onClose={() => setNotifOpen(false)} anchorRef={bellBtnRef} width={360}>
                  <section id="ravaj-header-notifications" role="dialog" aria-label="اعلان‌های اخیر">
                    <div className="flex items-center justify-between gap-3 px-2 py-1.5">
                      <div className="min-w-0">
                        <p className="text-sm font-black text-[#111827]">اعلان‌ها</p>
                        <p className="mt-0.5 text-[11px] font-bold text-[#6B7280]">
                          {unread > 0 ? `${unread.toLocaleString("fa-IR")} اعلان علامت‌نخورده` : "اعلان علامت‌نخورده‌ای نداری"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void markAllHeaderNotificationsRead()}
                        aria-label="علامت‌گذاری همه اعلان‌ها به‌عنوان خوانده‌شده"
                        disabled={notificationMarkAllBusy || Boolean(notificationBusyId) || unread === 0}
                        className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-[11px] font-black text-violet-700 transition-colors duration-200 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100 disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none"
                      >
                        {notificationMarkAllBusy
                          ? <LoaderCircle className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" />
                          : <CheckCheck className="h-3.5 w-3.5" />}
                        علامت‌گذاری همه
                      </button>
                    </div>

                    {notificationError ? (
                      <div role="alert" className="mx-2 mt-1 rounded-xl bg-rose-50 px-3 py-2 text-[11px] font-bold leading-5 text-rose-600">
                        {notificationError}
                      </div>
                    ) : null}

                    <div className="my-1 h-px bg-[#EEF2F7]" />
                    {notifs.length === 0 ? (
                      <div className="rounded-2xl px-3 py-6 text-center">
                        <span className="mx-auto grid h-10 w-10 place-items-center rounded-2xl bg-violet-50 text-violet-500">
                          <Bell className="h-5 w-5" />
                        </span>
                        <p className="mt-2 text-[12px] font-black text-slate-600">اعلان علامت‌نخورده‌ای نداری.</p>
                      </div>
                    ) : (
                      <div className="max-h-[360px] space-y-1 overflow-y-auto overscroll-contain">
                        {notifs.slice(0, 8).map((n) => (
                          <div
                            key={n.id}
                            className="group flex items-start gap-2 rounded-2xl border border-transparent px-2 py-2 transition-colors duration-200 hover:border-violet-100 hover:bg-violet-50/70 motion-reduce:transition-none"
                          >
                            <Link
                              href={notifHref(n)}
                              onClick={() => {
                                if (safeNotificationActionHref(n.targetHref)) recordNotificationActionClick(n.id);
                                setNotifOpen(false);
                              }}
                              onAuxClick={(event) => {
                                if (event.button === 1 && safeNotificationActionHref(n.targetHref)) recordNotificationActionClick(n.id);
                              }}
                              className="min-w-0 flex-1 cursor-pointer rounded-xl px-1 py-1 text-right focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100"
                            >
                              <span className="flex items-center gap-2">
                                <span className="h-2 w-2 shrink-0 rounded-full bg-violet-500" aria-hidden="true" />
                                <span className="line-clamp-1 text-[13px] font-black text-[#374151]">{n.title}</span>
                              </span>
                              {n.body ? <span className="mt-1 line-clamp-2 block text-[11px] font-bold leading-5 text-[#7C8594]">{n.body}</span> : null}
                              <span className="mt-1.5 block text-[10px] font-bold text-[#A0A7B2]">{notificationActionLabel(n)}</span>
                            </Link>
                            <button
                              type="button"
                              onClick={() => void markOneNotifRead(n.id)}
                              disabled={notificationBusyId === n.id || notificationMarkAllBusy}
                              aria-label={`علامت‌گذاری «${n.title}» به‌عنوان خوانده‌شده`}
                              className="mt-1 inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-violet-100 bg-white px-2 text-[10px] font-black text-violet-700 transition-colors duration-200 hover:border-violet-200 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
                            >
                              {notificationBusyId === n.id
                                ? <LoaderCircle className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" />
                                : <Check className="h-3.5 w-3.5" />}
                              خوانده شد
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="my-1 h-px bg-[#EEF2F7]" />
                    <Link
                      href="/me?view=notifications"
                      onClick={() => setNotifOpen(false)}
                      className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl px-3 text-[12px] font-black text-violet-700 transition-colors duration-200 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100 motion-reduce:transition-none"
                    >
                      مشاهده همه اعلان‌ها
                    </Link>
                  </section>
                </HeaderPopover>
              ) : null}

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
                  aria-label="جست‌وجو در محصولات، نیازها و همراهی‌های رواج"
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
                    placeholder="محصول، نیاز یا همراهی را جست‌وجو کن..."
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
            className={`absolute inset-x-2 top-[72px] z-30 origin-top rounded-[28px] border border-violet-200/80 bg-white shadow-[0_34px_90px_rgba(25,18,60,.26),0_12px_28px_rgba(109,40,217,.16)] ring-1 ring-white/95 transition-[opacity,transform,visibility] duration-300 ease-[cubic-bezier(.22,1,.36,1)] will-change-transform sm:inset-x-4 sm:top-[80px] lg:hidden ${
              isMenuOpen
                ? "visible pointer-events-auto translate-y-0 scale-100 opacity-100"
                : "invisible pointer-events-none -translate-y-2 scale-[0.985] opacity-0"
            }`}
            aria-hidden={!isMenuOpen}
          >
            <div className="max-h-[calc(100dvh-88px)] overflow-x-hidden overflow-y-auto overscroll-contain rounded-[28px] sm:max-h-[calc(100dvh-96px)]">
              <div className="overflow-hidden rounded-[27px] border border-violet-100 bg-white p-2 shadow-[inset_0_1px_0_rgba(255,255,255,.95)]">
                <nav aria-label="منوی موبایل رواج">
                  <ul className="m-0 grid list-none gap-1 p-0">
                    {navItems.map((item) => {
                    const isActive = isActiveNavItem(item.href);

                    return (
                      <li key={item.href} className="m-0 list-none p-0">
                        <Link
                          href={item.href}
                          onClick={() => setIsMenuOpen(false)}
                          prefetch={DISCOVERY_PREFETCH.has(item.href) ? false : undefined}
                          onMouseEnter={() => prefetchDiscovery(item.href)}
                          onMouseLeave={stopDiscoveryPrefetch}
                          onFocus={() => prefetchDiscovery(item.href)}
                          onBlur={stopDiscoveryPrefetch}
                          onNavigate={stopDiscoveryPrefetch}
                          data-tooltip={item.title}
                          aria-label={item.ariaLabel}
                          aria-current={isActive ? "page" : undefined}
                        className={`group flex items-center justify-between rounded-2xl px-4 py-3 text-right text-sm font-black transition-colors duration-200 ${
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
                  {authPending ? (
                    <div aria-hidden="true" className="flex h-[50px] w-full items-center gap-3 rounded-2xl border border-[#EEF2F7] bg-white px-3">
                      <span className="h-9 w-9 shrink-0 animate-pulse rounded-2xl bg-violet-100/70" />
                      <span className="h-3 w-28 animate-pulse rounded-full bg-slate-200" />
                    </div>
                  ) : !isLoggedIn ? (
                    <button
                      type="button"
                      aria-label="ورود یا ثبت نام در رواج"
                      data-tooltip="ورود یا ثبت‌نام در رواج"
                      onClick={() => {
                        setIsMenuOpen(false);
                        openAuthModal();
                      }}
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-3 rounded-2xl bg-gradient-to-l from-[#5A1FD3] via-[#6424DA] to-[#7A2CF1] px-4 py-3.5 text-sm font-black text-white shadow-[0_18px_45px_rgba(109,40,217,.22)] transition-shadow duration-200 hover:shadow-[0_24px_60px_rgba(109,40,217,.32)]"
                    >
                      <span>ورود / ثبت‌نام</span>
                      <UserRound className="h-5 w-5" />
                    </button>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#F5EFFF] p-3">
                        <Link href="/me" onClick={() => setIsMenuOpen(false)} className="flex min-w-0 items-center gap-3">
                          <IdentityAvatar
                            avatar={user?.avatar}
                            name={displayName}
                            plusBadge={user?.plusBadge === true}
                            className="h-10 w-10"
                            avatarClassName="rounded-2xl text-sm"
                          />
                          <div className="min-w-0 text-right">
                            <strong className="block max-w-[150px] truncate text-sm font-black text-[#111827]">
                              سلام، {displayName}
                            </strong>
                            <span className="text-xs font-bold text-[#6B7280]">
                              رفتن به داشبورد
                            </span>
                          </div>
                        </Link>
                        <ChevronDown className="h-5 w-5 shrink-0 -rotate-90 text-[#6D28D9]" />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

      </header>

      {authModalHasOpened ? <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => {
          setAuthModalOpen(false);
          void refresh();
        }}
      /> : null}
    </>
  );
}

