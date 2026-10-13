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
    background_color: "#fbfbff",
    theme_color: "#6d28d9",
    lang: "fa",
    dir: "rtl",
    categories: ["business", "productivity", "social"],
    icons: [
      {
        src: "/images/brand/pwa-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/ravaj-install.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icons/ravaj-pwa.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
