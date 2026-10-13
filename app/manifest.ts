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
        src: "/icons/rawag-pwa-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/rawag-pwa-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/rawag-pwa-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
