import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "رواج | کشف و معرفی محصول‌های تازه ایرانی",
    short_name: "رواج",
    description: "محصول‌های تازه ایرانی را کشف کن، نیازها را ثبت کن و همراهی‌ها را دنبال کن.",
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
