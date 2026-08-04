import type { Metadata } from "next";
import { ResilientImage } from "@/components/media/ResilientImage";

export const metadata: Metadata = {
  title: "دسترسی به رواج برقرار نشد | رواج",
  description: "صفحه جایگزین رواج برای زمانی که ارتباط با سایت موقتاً برقرار نمی‌شود.",
  robots: { index: false, follow: false },
};

const connectivityScript = `
(() => {
  const root = document.documentElement;
  const body = document.body;
  const retryButton = document.getElementById("rawag-offline-retry");
  const status = document.getElementById("rawag-offline-status");
  const HEALTH_URL = "/api/health";
  const CHECK_TIMEOUT_MS = 6500;
  const AUTO_CHECK_MS = 5000;
  const AUTO_RETRY_GUARD_MS = 20000;
  const AUTO_RETRY_KEY = "rawag_offline_auto_retry";
  let checking = false;
  let autoCheckTimer = 0;

  root.style.overflow = "hidden";
  root.style.overscrollBehavior = "none";
  body.style.margin = "0";
  body.style.height = "100%";
  body.style.overflow = "hidden";
  body.style.overscrollBehavior = "none";

  const setStatus = (message) => {
    if (status) status.textContent = message;
  };

  const returnToRequestedPage = (manual) => {
    if (window.location.pathname === "/offline") {
      window.location.replace("/");
      return true;
    }

    if (!manual) {
      try {
        const previous = JSON.parse(sessionStorage.getItem(AUTO_RETRY_KEY) || "null");
        if (
          previous &&
          previous.path === window.location.pathname &&
          Date.now() - Number(previous.at || 0) < AUTO_RETRY_GUARD_MS
        ) {
          setStatus("ارتباط اینترنت برقرار است، اما این صفحه هنوز پاسخ نمی‌دهد. کمی بعد دوباره تلاش کن.");
          return false;
        }
      } catch {
        // A blocked sessionStorage must not prevent a connectivity retry.
      }
    }

    try {
      sessionStorage.setItem(AUTO_RETRY_KEY, JSON.stringify({
        path: window.location.pathname,
        at: Date.now()
      }));
    } catch {
      // Storage can be unavailable in hardened browsing modes.
    }

    window.location.reload();
    return true;
  };

  const checkConnection = async ({ manual = false } = {}) => {
    if (checking) return false;
    checking = true;
    retryButton?.setAttribute("aria-busy", "true");
    setStatus(manual ? "در حال بررسی دوباره ارتباط…" : "در حال بررسی ارتباط با رواج…");

    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);

    try {
      const response = await fetch(
        HEALTH_URL + "?offline-check=" + Date.now(),
        {
          method: "GET",
          cache: "no-store",
          credentials: "same-origin",
          headers: {
            Accept: "application/json",
            "X-Rawag-Connectivity-Check": "1"
          },
          signal: controller.signal
        }
      );

      if (!response.ok) throw new Error("health-response-not-ok");
      const contentType = response.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) throw new Error("health-response-not-json");

      const payload = await response.json();
      if (!payload || payload.ok !== true) throw new Error("health-response-invalid");

      setStatus("ارتباط برقرار شد؛ در حال بازگشت به رواج…");
      window.setTimeout(() => {
        returnToRequestedPage(manual);
      }, 280);
      return true;
    } catch (error) {
      const timedOut = error && error.name === "AbortError";
      if (timedOut) {
        setStatus("پاسخی از رواج دریافت نشد؛ چند لحظه دیگر دوباره بررسی می‌کنیم.");
      } else if (navigator.onLine === false) {
        setStatus("دستگاه آفلاین است؛ پس از برقراری اتصال دوباره بررسی می‌کنیم.");
      } else {
        setStatus("اینترنت برقرار است، اما ارتباط با رواج فعلاً پاسخ نمی‌دهد.");
      }
      return false;
    } finally {
      window.clearTimeout(timeout);
      retryButton?.removeAttribute("aria-busy");
      checking = false;
    }
  };

  retryButton?.addEventListener("click", () => {
    void checkConnection({ manual: true });
  });

  window.addEventListener("online", () => {
    void checkConnection({ manual: true });
  });

  window.addEventListener("focus", () => {
    void checkConnection();
  });

  window.addEventListener("pageshow", () => {
    void checkConnection();
  });

  window.addEventListener("offline", () => {
    setStatus("اتصال شبکه قطع شد؛ منتظر برقراری دوباره هستیم.");
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void checkConnection();
  });

  autoCheckTimer = window.setInterval(() => {
    if (document.visibilityState === "visible") void checkConnection();
  }, AUTO_CHECK_MS);

  window.addEventListener("pagehide", () => {
    window.clearInterval(autoCheckTimer);
  }, { once: true });

  window.setTimeout(() => {
    void checkConnection();
  }, 180);
})();
`;

export default function OfflinePage() {
  return (
    <main
      dir="rtl"
      aria-labelledby="offline-title"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        boxSizing: "border-box",
        width: "100%",
        height: "100dvh",
        minHeight: "100svh",
        display: "grid",
        placeItems: "center",
        overflow: "hidden",
        overscrollBehavior: "none",
        background:
          "radial-gradient(circle at 18% 12%, rgba(139,92,246,.16), transparent 34%), radial-gradient(circle at 84% 88%, rgba(196,181,253,.22), transparent 34%), linear-gradient(145deg, #fbfaff 0%, #f6f3ff 52%, #ffffff 100%)",
        padding: "clamp(12px, 3vw, 24px)",
        color: "#17112b",
        fontFamily: '"Vazirmatn", Tahoma, Arial, sans-serif',
      }}
    >
      <style
        dangerouslySetInnerHTML={{
          __html: `
            html, body {
              width: 100%;
              height: 100%;
              margin: 0 !important;
              overflow: hidden !important;
              overscroll-behavior: none;
            }
            @font-face {
              font-family: "Vazirmatn";
              src: url("/font/Vazir.woff2") format("woff2");
              font-weight: 400;
              font-style: normal;
              font-display: swap;
            }
            @font-face {
              font-family: "Vazirmatn";
              src: url("/font/Vazir-Bold.woff2") format("woff2");
              font-weight: 700 900;
              font-style: normal;
              font-display: swap;
            }
            .rawag-offline-card {
              animation: rawag-offline-enter .42s cubic-bezier(.2,.8,.2,1) both;
            }
            .rawag-offline-logo {
              filter: drop-shadow(0 14px 24px rgba(91,33,182,.2));
            }
            .rawag-offline-retry:hover {
              transform: translateY(-1px);
              box-shadow: 0 16px 34px rgba(109,40,217,.26);
            }
            .rawag-offline-retry:active {
              transform: translateY(0);
            }
            .rawag-offline-retry:focus-visible {
              outline: 3px solid rgba(139,92,246,.35);
              outline-offset: 3px;
            }
            .rawag-offline-retry[aria-busy="true"] {
              cursor: wait;
              opacity: .76;
            }
            @keyframes rawag-offline-enter {
              from { opacity: 0; transform: translateY(10px) scale(.988); }
              to { opacity: 1; transform: translateY(0) scale(1); }
            }
            @media (max-height: 680px) {
              .rawag-offline-card { padding: 18px 20px !important; border-radius: 26px !important; }
              .rawag-offline-logo-shell { width: 82px !important; height: 82px !important; border-radius: 28px !important; }
              .rawag-offline-logo { width: 74px !important; height: 74px !important; }
              .rawag-offline-eyebrow { margin-top: 8px !important; }
              .rawag-offline-title { margin-top: 4px !important; font-size: 24px !important; line-height: 1.45 !important; }
              .rawag-offline-copy { margin-top: 7px !important; font-size: 13px !important; line-height: 1.75 !important; }
              .rawag-offline-status { margin-top: 12px !important; }
              .rawag-offline-retry { margin-top: 16px !important; padding: 11px 18px !important; }
              .rawag-offline-note { margin-top: 9px !important; }
            }
            @media (max-height: 540px) {
              .rawag-offline-note { display: none !important; }
            }
            @media (prefers-reduced-motion: reduce) {
              .rawag-offline-card { animation: none; }
              .rawag-offline-retry { transition: none !important; }
            }
          `,
        }}
      />

      <section
        className="rawag-offline-card"
        style={{
          boxSizing: "border-box",
          width: "min(500px, 100%)",
          maxHeight: "calc(100dvh - 24px)",
          overflow: "hidden",
          border: "1px solid rgba(124,58,237,.12)",
          borderRadius: 32,
          background: "rgba(255,255,255,.94)",
          padding: "clamp(22px, 4.5vh, 40px)",
          textAlign: "center",
          boxShadow: "0 28px 80px rgba(76,29,149,.12)",
          backdropFilter: "blur(14px)",
        }}
      >
        <div
          aria-hidden="true"
          className="rawag-offline-logo-shell"
          style={{
            width: 108,
            height: 108,
            margin: "-4px auto 0",
            display: "grid",
            placeItems: "center",
            borderRadius: 34,
            background: "radial-gradient(circle, rgba(124,58,237,.13), rgba(124,58,237,.035) 58%, transparent 72%)",
          }}
        >
          <ResilientImage
            src="/icons/ravaj.svg"
            alt=""
            aria-hidden="true"
            reportFailure={false}
            loading="eager"
            decoding="sync"
            className="rawag-offline-logo"
            style={{ display: "block", width: 96, height: 96, objectFit: "contain" }}
            fallback={
              <span
                aria-hidden="true"
                style={{
                  display: "grid",
                  width: 80,
                  height: 80,
                  placeItems: "center",
                  borderRadius: 26,
                  background: "linear-gradient(145deg, #7c3aed, #5b21b6)",
                  color: "#fff",
                  fontSize: 32,
                  fontWeight: 900,
                }}
              >
                ر
              </span>
            }
          />
        </div>

        <p
          className="rawag-offline-eyebrow"
          style={{
            margin: "14px 0 0",
            color: "#7c3aed",
            fontSize: 13,
            fontWeight: 900,
            letterSpacing: "-.01em",
          }}
        >
          ارتباط با رواج برقرار نشد
        </p>

        <h1
          id="offline-title"
          className="rawag-offline-title"
          style={{
            margin: "7px 0 0",
            color: "#17112b",
            fontSize: "clamp(25px, 6vw, 33px)",
            lineHeight: 1.55,
            fontWeight: 900,
            letterSpacing: "-.035em",
          }}
        >
          فعلاً به رواج دسترسی نداریم
        </h1>

        <p
          className="rawag-offline-copy"
          style={{
            margin: "10px auto 0",
            maxWidth: 410,
            color: "#645b76",
            fontSize: 14,
            fontWeight: 500,
            lineHeight: 1.9,
          }}
        >
          ممکن است اتصال اینترنت ناپایدار باشد یا ارتباط با سرور رواج موقتاً پاسخ ندهد. وضعیت را بررسی می‌کنیم و پس از برقراری ارتباط، صفحه خودکار دوباره باز می‌شود.
        </p>

        <div
          className="rawag-offline-status"
          style={{
            marginTop: 18,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 9,
            color: "#756b87",
            fontSize: 12.5,
            fontWeight: 700,
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: 8,
              height: 8,
              flex: "0 0 auto",
              borderRadius: 999,
              background: "#f59e0b",
              boxShadow: "0 0 0 5px rgba(245,158,11,.12)",
            }}
          />
          <span id="rawag-offline-status" aria-live="polite">
            در حال بررسی ارتباط با رواج…
          </span>
        </div>

        <button
          id="rawag-offline-retry"
          type="button"
          className="rawag-offline-retry"
          style={{
            width: "100%",
            marginTop: 22,
            border: 0,
            borderRadius: 18,
            background: "linear-gradient(135deg, #7c3aed, #5b21b6)",
            padding: "13px 20px",
            color: "#fff",
            cursor: "pointer",
            display: "block",
            boxSizing: "border-box",
            font: "inherit",
            fontSize: 14,
            fontWeight: 900,
            boxShadow: "0 12px 26px rgba(109,40,217,.2)",
            transition: "transform 180ms ease, box-shadow 180ms ease, opacity 180ms ease",
          }}
        >
          بررسی دوباره
        </button>

        <p
          className="rawag-offline-note"
          style={{
            margin: "12px 0 0",
            color: "#938aa3",
            fontSize: 11.5,
            lineHeight: 1.8,
          }}
        >
          در این صفحه هیچ اطلاعاتی ارسال یا ذخیره نمی‌شود.
        </p>
      </section>

      <script dangerouslySetInnerHTML={{ __html: connectivityScript }} />
    </main>
  );
}
