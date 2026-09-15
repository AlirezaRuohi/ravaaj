import { ImageResponse } from "next/og";
import { getBlogArticle } from "../../articles";

export const runtime = "nodejs";

const SIZE = { width: 1200, height: 630 } as const;

const categoryThemes = {
  product: { accent: "#6d28d9", soft: "#f5f0ff", glow: "#c4b5fd" },
  marketing: { accent: "#d97706", soft: "#fff8e8", glow: "#fcd34d" },
  users: { accent: "#059669", soft: "#ecfdf5", glow: "#6ee7b7" },
  growth: { accent: "#2563eb", soft: "#eff6ff", glow: "#93c5fd" },
  operations: { accent: "#e11d48", soft: "#fff1f4", glow: "#fda4af" },
} as const;

function slugSeed(slug: string) {
  return Array.from(slug).reduce((total, character, index) => {
    return total + character.charCodeAt(0) * (index + 1);
  }, 0);
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const article = getBlogArticle(slug);

  if (!article) {
    return new Response("Not found", { status: 404 });
  }

  const theme = categoryThemes[article.categoryKey];
  const seed = slugSeed(article.slug);
  const firstOffset = seed % 72;
  const secondOffset = (seed * 7) % 96;
  const thirdOffset = (seed * 13) % 54;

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
      <div
        style={{
          position: "absolute",
          width: 510,
          height: 510,
          left: -175 + firstOffset,
          top: -205 + thirdOffset,
          display: "flex",
          borderRadius: 999,
          background: theme.glow,
          opacity: 0.26,
        }}
      />
      <div
        style={{
          position: "absolute",
          width: 430,
          height: 430,
          right: -130 + thirdOffset,
          bottom: -185 + firstOffset,
          display: "flex",
          borderRadius: 999,
          background: theme.accent,
          opacity: 0.1,
        }}
      />
      <div
        style={{
          position: "absolute",
          width: 122,
          height: 122,
          left: 98 + secondOffset,
          bottom: 92 + thirdOffset,
          display: "flex",
          borderRadius: 36,
          border: `3px solid ${theme.accent}22`,
          background: "rgba(255,255,255,.78)",
          transform: `rotate(${8 + (seed % 11)}deg)`,
        }}
      />
      <div
        style={{
          width: 810,
          height: 410,
          display: "flex",
          position: "relative",
          flexDirection: "column",
          borderRadius: 48,
          border: `3px solid ${theme.accent}20`,
          background: "rgba(255,255,255,.9)",
          boxShadow: `0 34px 90px ${theme.accent}1a`,
          padding: 44,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              width: 176,
              height: 22,
              display: "flex",
              borderRadius: 999,
              background: theme.accent,
              opacity: 0.92,
            }}
          />
          <div style={{ display: "flex", gap: 14 }}>
            <div
              style={{
                width: 18,
                height: 18,
                display: "flex",
                borderRadius: 999,
                background: "#6d28d9",
              }}
            />
            <div
              style={{
                width: 18,
                height: 18,
                display: "flex",
                borderRadius: 999,
                background: "#fbbf24",
              }}
            />
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flex: 1,
            alignItems: "center",
            gap: 38,
            marginTop: 34,
          }}
        >
          <div
            style={{
              width: 250,
              height: 235,
              display: "flex",
              position: "relative",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 38,
              background: `linear-gradient(145deg, ${theme.soft}, #ffffff)`,
              border: `2px solid ${theme.accent}20`,
            }}
          >
            <div
              style={{
                width: 132,
                height: 132,
                display: "flex",
                borderRadius: 38,
                background: theme.accent,
                opacity: 0.9,
                transform: `rotate(${-9 + (seed % 18)}deg)`,
              }}
            />
            <div
              style={{
                position: "absolute",
                width: 66,
                height: 66,
                right: 32 + (firstOffset % 18),
                top: 28 + (thirdOffset % 22),
                display: "flex",
                borderRadius: 999,
                background: "#fbbf24",
                opacity: 0.96,
              }}
            />
          </div>

          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              gap: 23,
            }}
          >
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
      headers: {
        "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
      },
    },
  );
}
