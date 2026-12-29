import Image from "next/image";
import Link from "next/link";

export default function Masthead() {
  return (
    <div
      className="w-full bg-white py-3 sm:py-4"
      style={{ borderBottom: "1px solid #e5e0da" }}
    >
      <div className="site-container">
        <Link href="/" className="flex items-center gap-3 sm:gap-4" aria-label="The Jogja Sun — ke beranda">
          <Image
            src="/images/logo-icon.png"
            alt=""
            width={56}
            height={56}
            priority
            className="h-11 w-11 sm:h-14 sm:w-14"
          />
          <span className="block">
            <h1
              className="whitespace-nowrap leading-none"
              style={{
                fontFamily: "var(--font-playfair-display)",
                fontWeight: 900,
                fontSize: "clamp(27px, 6vw, 42px)",
                color: "#472b12",
              }}
            >
              The Jogja Sun
            </h1>
            <span
              className="mt-1 block text-xs sm:text-sm"
              style={{ color: "#73695e", fontFamily: "var(--font-plus-jakarta-sans)" }}
            >
              Berita Jogja — Terbit Setiap Hari
            </span>
          </span>
        </Link>
      </div>
    </div>
  );
}
