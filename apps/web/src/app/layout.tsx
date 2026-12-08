import type { Metadata } from "next";
import { Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  weight: ["400", "700", "900"],
  variable: "--font-playfair-display",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
  variable: "--font-plus-jakarta-sans",
});

export const metadata: Metadata = {
  title: "The Jogja Sun — Berita Jogja Terbit Setiap Hari",
  description:
    "Portal berita Yogyakarta terpercaya. Liputan budaya, wisata, pendidikan, dan berita umum Yogyakarta.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body className={`${playfairDisplay.variable} ${plusJakartaSans.variable}`}>
        {children}
      </body>
    </html>
  );
}
