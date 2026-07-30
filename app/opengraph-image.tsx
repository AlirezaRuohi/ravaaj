import { ImageResponse } from "next/og";

export const alt = "رواج؛ سکوی معرفی و کشف محصولات تازه";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        dir="rtl"
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #ffffff 0%, #f4efff 55%, #fff6dc 100%)",
          color: "#151126",
          padding: "72px",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            border: "2px solid #e7ddff",
            borderRadius: "44px",
            background: "rgba(255,255,255,0.86)",
            padding: "56px 64px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "18px", fontSize: 42, fontWeight: 900 }}>
              <div
                style={{
                  width: 72,
                  height: 72,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 24,
                  background: "#6d28d9",
                  color: "white",
                }}
              >
                ر
              </div>
              رواج
            </div>
            <div style={{ fontSize: 25, fontWeight: 800, color: "#6d28d9" }}>
              محصول • نیاز • همراهی
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
            <div style={{ maxWidth: 920, fontSize: 72, fontWeight: 900, lineHeight: 1.35 }}>
              سکوی معرفی و کشف محصولات تازه
            </div>
            <div style={{ maxWidth: 900, fontSize: 30, fontWeight: 600, lineHeight: 1.7, color: "#4b5563" }}>
              محصولات را کشف کن، نیازت را مطرح کن و در همراهی‌های منتخب کنار سازنده‌ها باش.
            </div>
          </div>

          <div style={{ display: "flex", gap: "18px", fontSize: 25, fontWeight: 800 }}>
            <div style={{ borderRadius: 999, background: "#ede9fe", color: "#5b21b6", padding: "14px 24px" }}>
              کشف محصولات
            </div>
            <div style={{ borderRadius: 999, background: "#fff3c4", color: "#92400e", padding: "14px 24px" }}>
              معرفی محصول
            </div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
