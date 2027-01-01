import Image from "next/image";
import Link from "next/link";
import SearchBox from "./SearchBox";

export default function Masthead() {
  return (
    <div
      className="w-full bg-white py-3 sm:py-4"
      style={{ borderBottom: "1px solid #e5e0da" }}
    >
      <div className="site-container flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <Link href="/" className="flex min-w-0 items-center gap-3 sm:gap-4" aria-label="The Jogja Sun — ke beranda">
          <Image
            src="/images/logo-icon.png"
            alt=""
            width={56}
            height={56}
            priority
            className="h-11 w-11 shrink-0 sm:h-14 sm:w-14"
          />
          <span className="block min-w-0">
            <span
              className="block whitespace-nowrap leading-none"
              style={{
                fontFamily: "var(--font-playfair-display)",
                fontWeight: 900,
                fontSize: "clamp(23px, 6vw, 40px)",
                color: "#472b12",
              }}
            >
              The Jogja Sun
            </span>
            <span
              className="mt-1 block text-[11px] sm:text-sm"
              style={{ color: "#73695e", fontFamily: "var(--font-plus-jakarta-sans)" }}
            >
              Berita Jogja — Terbit Setiap Hari
            </span>
          </span>
        </Link>
        <SearchBox />
      </div>
    </div>
  );
}
