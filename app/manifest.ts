import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "رواج | معرفی و کشف محصولات تازه",
    short_name: "رواج",
    description: "محصولات تازه را کشف و دنبال کنید، نیازهایتان را مطرح کنید و در همراهی‌ها مشارکت داشته باشید.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    lang: "fa",
    dir: "rtl",
    categories: ["business", "productivity", "social"],
    icons: [
      {
        src: "/icons/rawag-mark-192-v3.webp",
        sizes: "192x192",
        type: "image/webp",
        purpose: "any",
      },
      {
        src: "/icons/rawag-mark-512-v3.webp",
        sizes: "512x512",
        type: "image/webp",
        purpose: "any",
      },
      {
        src: "/icons/rawag-maskable-512-v3.webp",
        sizes: "512x512",
        type: "image/webp",
        purpose: "maskable",
      },
    ],
  };
}
