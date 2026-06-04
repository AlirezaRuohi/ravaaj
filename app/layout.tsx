import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "رواج | کشف و معرفی محصولات",
  description: "رواج، پلتفرم کشف، رأی‌دهی و معرفی محصولات.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fa">
      <body>{children}</body>
    </html>
  );
}
