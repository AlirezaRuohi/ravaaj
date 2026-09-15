import { ImageResponse } from "next/og";
import { getPublicBlogArticleBySlug } from "@/lib/blog/article-store";

export const runtime = "nodejs";

const SIZE = { width: 1200, height: 630 } as const;
const THEMES = {
  product: { accent: "#6d28d9", soft: "#f5f0ff", glow: "#c4b5fd" },
  marketing: { accent: "#d97706", soft: "#fff8e8", glow: "#fcd34d" },
  users: { accent: "#059669", soft: "#ecfdf5", glow: "#6ee7b7" },
  growth: { accent: "#2563eb", soft: "#eff6ff", glow: "#93c5fd" },
  operations: { accent: "#e11d48", soft: "#fff1f4", glow: "#fda4af" },
} as const;

function slugSeed(slug: string) {
  return Array.from(slug).reduce((total, character, index) => total + character.charCodeAt(0) * (index + 1), 0);
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const article = await getPublicBlogArticleBySlug(slug);
  const theme = THEMES[article?.categoryKey ?? "product"];
  const seed = slugSeed(slug);
  const firstOffset = seed % 78;
  const secondOffset = (seed * 7) % 92;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
        background: `linear-gradient(135deg, ${theme.soft} 0%, #ffffff 54%, ${theme.soft} 100%)`,
      }}
    >
      <div style={{ position: "absolute", width: 520, height: 520, left: -190 + firstOffset, top: -210, display: "flex", borderRadius: 999, background: theme.glow, opacity: 0.28 }} />
      <div style={{ position: "absolute", width: 430, height: 430, right: -145, bottom: -190 + firstOffset, display: "flex", borderRadius: 999, background: theme.accent, opacity: 0.1 }} />
      <div
        style={{
          width: 820,
          height: 410,
          display: "flex",
          position: "relative",
          flexDirection: "column",
          borderRadius: 48,
          border: `3px solid ${theme.accent}20`,
          background: "rgba(255,255,255,.91)",
          boxShadow: `0 34px 90px ${theme.accent}1a`,
          padding: 44,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ width: 176, height: 22, display: "flex", borderRadius: 999, background: theme.accent, opacity: 0.92 }} />
          <div style={{ display: "flex", gap: 14 }}>
            <div style={{ width: 18, height: 18, display: "flex", borderRadius: 999, background: "#6d28d9" }} />
            <div style={{ width: 18, height: 18, display: "flex", borderRadius: 999, background: "#fbbf24" }} />
          </div>
        </div>
        <div style={{ display: "flex", flex: 1, alignItems: "center", gap: 38, marginTop: 34 }}>
          <div style={{ width: 250, height: 235, display: "flex", position: "relative", alignItems: "center", justifyContent: "center", borderRadius: 38, background: `linear-gradient(145deg, ${theme.soft}, #ffffff)`, border: `2px solid ${theme.accent}20` }}>
            <div style={{ width: 132, height: 132, display: "flex", borderRadius: 38, background: theme.accent, opacity: 0.9, transform: `rotate(${-9 + (seed % 18)}deg)` }} />
            <div style={{ position: "absolute", width: 66, height: 66, right: 30 + (firstOffset % 20), top: 28 + (secondOffset % 20), display: "flex", borderRadius: 999, background: "#fbbf24" }} />
          </div>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 23 }}>
            {[0, 1, 2, 3].map((line) => (
              <div
                key={line}
                style={{
                  width: `${88 - line * 11 - (line === 2 ? seed % 7 : 0)}%`,
                  height: line === 0 ? 28 : 20,
                  display: "flex",
                  borderRadius: 999,
                  background: line === 0 ? theme.accent : "#dfe3ec",
                  opacity: line === 0 ? 0.82 : 0.82 - line * 0.09,
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>,
    {
      ...SIZE,
      headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400" },
    },
  );
}
