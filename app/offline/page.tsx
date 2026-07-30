import type { Metadata } from "next";
import Link from "next/link";
import { ResilientImage } from "@/components/media/ResilientImage";

export const metadata: Metadata = {
  title: "اتصال اینترنت برقرار نیست | رواج",
  description: "صفحه آفلاین رواج برای زمانی که اتصال اینترنت در دسترس نیست.",
  robots: { index: false, follow: false },
};

const offlineScript = `
(() => {
  const retryButton = document.getElementById("rawag-offline-retry");
  const status = document.getElementById("rawag-offline-status");
  let reloading = false;

  const retry = () => {
    if (reloading) return;
    reloading = true;
    if (status) status.textContent = "در حال بررسی اتصال…";
    window.setTimeout(() => window.location.reload(), 120);
  };

  retryButton?.addEventListener("click", (event) => {
    event.preventDefault();
    retry();
  });

  window.addEventListener("online", () => {
    if (status) status.textContent = "اتصال برقرار شد؛ در حال بازگشت به رواج…";
    window.setTimeout(retry, 450);
  }, { once: true });
})();
`;

export default function OfflinePage() {
  return (
    <main
      dir="rtl"
      aria-labelledby="offline-title"
      style={{
        minHeight: "100dvh",
        display: "grid",
        placeItems: "center",
        overflow: "hidden",
        background:
          "radial-gradient(circle at 18% 12%, rgba(139,92,246,.17), transparent 34%), radial-gradient(circle at 84% 88%, rgba(196,181,253,.23), transparent 34%), linear-gradient(145deg, #fbfaff 0%, #f6f3ff 52%, #ffffff 100%)",
        padding: "24px 18px",
        color: "#17112b",
        fontFamily: '"Vazirmatn", Tahoma, Arial, sans-serif',
      }}
    >
      <style
        dangerouslySetInnerHTML={{
          __html: `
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
              animation: rawag-offline-enter .45s cubic-bezier(.2,.8,.2,1) both;
            }
            .rawag-offline-logo {
              filter: drop-shadow(0 18px 28px rgba(91,33,182,.24));
            }
            .rawag-offline-retry:hover {
              transform: translateY(-1px);
              box-shadow: 0 16px 34px rgba(109,40,217,.28);
            }
            .rawag-offline-retry:active {
              transform: translateY(0);
            }
            .rawag-offline-retry:focus-visible {
              outline: 3px solid rgba(139,92,246,.35);
              outline-offset: 3px;
            }
            @keyframes rawag-offline-enter {
              from { opacity: 0; transform: translateY(12px) scale(.985); }
              to { opacity: 1; transform: translateY(0) scale(1); }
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
          border: "1px solid rgba(124,58,237,.12)",
          borderRadius: 32,
          background: "rgba(255,255,255,.93)",
          padding: "clamp(26px, 6vw, 42px)",
          textAlign: "center",
          boxShadow: "0 28px 80px rgba(76,29,149,.12)",
          backdropFilter: "blur(14px)",
        }}
      >
        <div
          aria-hidden="true"
          style={{
            width: 116,
            height: 116,
            margin: "-4px auto 0",
            display: "grid",
            placeItems: "center",
            borderRadius: 36,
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
            style={{ display: "block", width: 104, height: 104, objectFit: "contain" }}
            fallback={
              <span
                aria-hidden="true"
                style={{
                  display: "grid",
                  width: 86,
                  height: 86,
                  placeItems: "center",
                  borderRadius: 28,
                  background: "linear-gradient(145deg, #7c3aed, #5b21b6)",
                  color: "#fff",
                  fontSize: 34,
                  fontWeight: 900,
                }}
              >
                ر
              </span>
            }
          />
        </div>

        <p
          style={{
            margin: "16px 0 0",
            color: "#7c3aed",
            fontSize: 13,
            fontWeight: 900,
            letterSpacing: "-.01em",
          }}
        >
          رواج در حالت آفلاین
        </p>

        <h1
          id="offline-title"
          style={{
            margin: "8px 0 0",
            color: "#17112b",
            fontSize: "clamp(26px, 7vw, 34px)",
            lineHeight: 1.55,
            fontWeight: 900,
            letterSpacing: "-.035em",
          }}
        >
          اتصال اینترنت برقرار نیست
        </h1>

        <p
          style={{
            margin: "12px auto 0",
            maxWidth: 390,
            color: "#645b76",
            fontSize: 15,
            fontWeight: 500,
            lineHeight: 2,
          }}
        >
          اتصال دستگاهت را بررسی کن. به‌محض آنلاین‌شدن، رواج به‌صورت خودکار دوباره باز می‌شود.
        </p>

        <div
          style={{
            marginTop: 22,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 9,
            color: "#756b87",
            fontSize: 13,
            fontWeight: 700,
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: 8,
              height: 8,
              borderRadius: 999,
              background: "#f59e0b",
              boxShadow: "0 0 0 5px rgba(245,158,11,.12)",
            }}
          />
          <span id="rawag-offline-status" aria-live="polite">
            منتظر برقراری دوباره اتصال هستیم…
          </span>
        </div>

        <Link
          id="rawag-offline-retry"
          href="/"
          className="rawag-offline-retry"
          style={{
            width: "100%",
            marginTop: 28,
            border: 0,
            borderRadius: 18,
            background: "linear-gradient(135deg, #7c3aed, #5b21b6)",
            padding: "14px 20px",
            color: "#fff",
            cursor: "pointer",
            display: "block",
            boxSizing: "border-box",
            textDecoration: "none",
            font: "inherit",
            fontSize: 15,
            fontWeight: 900,
            boxShadow: "0 12px 26px rgba(109,40,217,.2)",
            transition: "transform 180ms ease, box-shadow 180ms ease",
          }}
        >
          بررسی دوباره
        </Link>

        <p
          style={{
            margin: "16px 0 0",
            color: "#938aa3",
            fontSize: 12,
            lineHeight: 1.9,
          }}
        >
          ورود، اطلاعات حساب و پرداخت‌ها فقط در حالت آنلاین انجام می‌شوند.
        </p>
      </section>

      <script dangerouslySetInnerHTML={{ __html: offlineScript }} />
    </main>
  );
}
