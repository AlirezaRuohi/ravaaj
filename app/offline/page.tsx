import type { Metadata } from "next";
import { ResilientImage } from "@/components/media/ResilientImage";

export const metadata: Metadata = {
  title: "دسترسی به رواج برقرار نشد | رواج",
  description: "صفحه جایگزین رواج برای زمانی که ارتباط با سایت موقتاً برقرار نمی‌شود.",
  robots: { index: false, follow: false },
};

const connectivityScript = `
(() => {
  const retryButton = document.getElementById("rawag-offline-retry");
  const status = document.getElementById("rawag-offline-status");
  let reloading = false;

  const returnToRequestedPage = () => {
    if (reloading) return;
    reloading = true;
    retryButton?.setAttribute("aria-busy", "true");
    if (status) status.textContent = "در حال بارگذاری دوباره صفحه…";
    if (window.location.pathname === "/offline") {
      window.location.replace("/");
    } else {
      window.location.reload();
    }
  };

  retryButton?.addEventListener("click", returnToRequestedPage);
  window.addEventListener("online", () => {
    if (navigator.onLine !== false) returnToRequestedPage();
  });
  window.addEventListener("offline", () => {
    if (status) status.textContent = "اتصال دستگاه قطع شده است. برای تلاش دوباره از دکمه زیر استفاده کن.";
  });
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
            src="/images/brand/pwa-512.png"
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
          بارگذاری این صفحه به دلیل مشکل ارتباطی انجام نشد. برای بارگذاری دوباره تلاش کن.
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
            برای تلاش دوباره دکمه زیر را انتخاب کن.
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
          تلاش دوباره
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
