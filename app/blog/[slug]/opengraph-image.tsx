import { ImageResponse } from "next/og";
import { getBlogArticle } from "../articles";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "کاور مقاله مجله رواج";

const vazirBold = fetch(
  new URL("../../../public/font/Vazir-Bold.woff2", import.meta.url),
).then((response) => response.arrayBuffer());

const categoryThemes = {
  product: { accent: "#6d28d9", soft: "#f5f0ff", glow: "#c4b5fd" },
  marketing: { accent: "#d97706", soft: "#fff8e8", glow: "#fcd34d" },
  users: { accent: "#059669", soft: "#ecfdf5", glow: "#6ee7b7" },
  growth: { accent: "#2563eb", soft: "#eff6ff", glow: "#93c5fd" },
  operations: { accent: "#e11d48", soft: "#fff1f4", glow: "#fda4af" },
} as const;

export default async function BlogArticleOpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = getBlogArticle(slug);
  const fontData = await vazirBold;

  if (!article) {
    return new ImageResponse(
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f7f3ff",
          color: "#5b21b6",
          fontSize: 64,
          fontFamily: "Vazir",
        }}
      >
        مجله رواج
      </div>,
      { ...size, fonts: [{ name: "Vazir", data: fontData, weight: 700 }] },
    );
  }

  const theme = categoryThemes[article.categoryKey];

  return new ImageResponse(
    <div
      dir="rtl"
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        overflow: "hidden",
        flexDirection: "column",
        justifyContent: "space-between",
        background: `linear-gradient(135deg, ${theme.soft} 0%, #ffffff 62%, ${theme.soft} 100%)`,
        padding: "72px 82px",
        color: "#181225",
        fontFamily: "Vazir",
      }}
    >
      <div
        style={{
          position: "absolute",
          width: 430,
          height: 430,
          borderRadius: 999,
          left: -120,
          top: -120,
          background: theme.glow,
          opacity: 0.24,
          filter: "blur(8px)",
        }}
      />
      <div
        style={{
          position: "absolute",
          width: 330,
          height: 330,
          borderRadius: 999,
          right: -90,
          bottom: -120,
          background: theme.accent,
          opacity: 0.08,
        }}
      />

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            borderRadius: 999,
            border: `2px solid ${theme.accent}2b`,
            background: "rgba(255,255,255,.88)",
            padding: "12px 20px",
            color: theme.accent,
            fontSize: 27,
          }}
        >
          {article.category}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, color: "#6d28d9", fontSize: 31 }}>
          <span>مجله رواج</span>
          <span
            style={{
              display: "flex",
              width: 18,
              height: 18,
              borderRadius: 999,
              background: "#fbbf24",
            }}
          />
        </div>
      </div>

      <div style={{ display: "flex", maxWidth: 980, fontSize: 57, lineHeight: 1.55, fontWeight: 700 }}>
        {article.title}
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderTop: "2px solid rgba(109,40,217,.10)",
          paddingTop: 28,
          color: "#6f788c",
          fontSize: 25,
        }}
      >
        <span>{article.readTime}</span>
        <span style={{ color: theme.accent }}>rawag.ir/blog</span>
      </div>
    </div>,
    {
      ...size,
      fonts: [{ name: "Vazir", data: fontData, weight: 700 }],
    },
  );
}
