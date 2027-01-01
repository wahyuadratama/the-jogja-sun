import Image from "next/image";
import Link from "next/link";
import type { Article } from "@/lib/api";
import { resolveCover } from "@/lib/cover";
import { formatTanggalWaktu } from "@/lib/format";

interface HeroSectionProps {
  article: Article;
  /** Artikel published berikutnya untuk panel "Terbaru" (tanpa duplikasi hero). */
  latest: Article[];
}

function BrandedFallback() {
  return (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center gap-3"
      style={{ backgroundColor: "#472b12" }}
      aria-hidden="true"
    >
      <Image src="/images/logo-icon.png" alt="" width={72} height={72} className="h-16 w-16 sm:h-20 sm:w-20" />
      <span
        className="text-sm font-bold tracking-wide"
        style={{ color: "#ebdecc", fontFamily: "var(--font-plus-jakarta-sans)" }}
      >
        THE JOGJA SUN
      </span>
    </div>
  );
}

export default function HeroSection({ article, latest }: HeroSectionProps) {
  const cover = resolveCover(article);
  const hasPanel = latest.length > 0;

  return (
    <section className="site-container w-full py-6 sm:py-8" aria-label="Berita utama">
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <Link
          href={`/artikel/${article.slug}`}
          className={`group relative block overflow-hidden rounded-xl shadow-md transition-shadow duration-300 hover:shadow-xl ${hasPanel ? "" : "lg:col-span-2"}`}
          style={{ textDecoration: "none" }}
        >
          <div className="relative aspect-[16/9] w-full lg:aspect-auto lg:h-[520px]">
            {cover ? (
              <Image
                src={cover.src}
                alt={cover.alt}
                fill
                sizes="(min-width: 1024px) 66vw, 100vw"
                className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                priority
              />
            ) : (
              <BrandedFallback />
            )}
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(to top, rgba(39,20,5,0.90) 0%, rgba(39,20,5,0.42) 52%, transparent 100%)",
              }}
            />
            {cover?.isTemp && cover.credit && (
              <span
                className="absolute right-3 top-3 rounded px-2 py-1 text-[10px] text-white"
                style={{ backgroundColor: "rgba(41,26,13,0.55)", fontFamily: "var(--font-plus-jakarta-sans)" }}
              >
                {cover.credit}
              </span>
            )}
            <div className="absolute bottom-0 left-0 w-full p-5 sm:p-8">
              <span
                className="mb-3 inline-block rounded px-3 py-1 text-xs font-bold text-white sm:mb-4"
                style={{ backgroundColor: "#e8590d", fontFamily: "var(--font-plus-jakarta-sans)" }}
              >
                {article.category.toUpperCase()}
                {article.content_type === "video" ? " • VIDEO" : ""}
              </span>
              <h2
                className="mb-2 leading-tight text-white transition-colors group-hover:text-[#ffedde] line-clamp-3 sm:mb-3"
                style={{
                  fontFamily: "var(--font-playfair-display)",
                  fontWeight: 700,
                  fontSize: "clamp(24px, 4vw, 40px)",
                }}
              >
                {article.title}
              </h2>
              {article.excerpt && (
                <p
                  className="mb-3 hidden max-w-2xl text-sm leading-relaxed line-clamp-2 sm:block"
                  style={{ color: "#ebdecc", fontFamily: "var(--font-plus-jakarta-sans)" }}
                >
                  {article.excerpt}
                </p>
              )}
              <p className="text-xs sm:text-sm" style={{ color: "#f5d9c0", fontFamily: "var(--font-plus-jakarta-sans)" }}>
                {article.author && <span>{article.author} • </span>}
                <time dateTime={article.published_at}>{formatTanggalWaktu(article.published_at)}</time>
              </p>
            </div>
          </div>
        </Link>

        {hasPanel && (
          <aside
            className="rounded-xl bg-white p-5 shadow-sm sm:p-6"
            style={{ border: "1px solid #f0ebe5" }}
            aria-label="Berita terbaru lainnya"
          >
            <h2
              className="mb-2 pb-3 text-lg"
              style={{
                fontFamily: "var(--font-playfair-display)",
                fontWeight: 700,
                color: "#472b12",
                borderBottom: "2px solid #e8590d",
              }}
            >
              Terbaru
            </h2>
            <ul className="divide-y" style={{ borderColor: "#f0ebe5" }}>
              {latest.map((item) => (
                <li key={item.id}>
                  <Link href={`/artikel/${item.slug}`} className="group block py-3.5" style={{ textDecoration: "none" }}>
                    <span
                      className="text-[11px] font-bold tracking-wide"
                      style={{ color: "#e8590d", fontFamily: "var(--font-plus-jakarta-sans)" }}
                    >
                      {item.category.toUpperCase()}
                      {item.content_type === "video" ? " • VIDEO" : ""}
                    </span>
                    <span
                      className="mt-1 block text-[15px] font-semibold leading-snug line-clamp-2 transition-colors group-hover:text-[#e8590d]"
                      style={{ color: "#211c17", fontFamily: "var(--font-playfair-display)" }}
                    >
                      {item.title}
                    </span>
                    <time
                      dateTime={item.published_at}
                      className="mt-1 block text-xs"
                      style={{ color: "#73695e", fontFamily: "var(--font-plus-jakarta-sans)" }}
                    >
                      {formatTanggalWaktu(item.published_at)}
                    </time>
                  </Link>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </div>
    </section>
  );
}
