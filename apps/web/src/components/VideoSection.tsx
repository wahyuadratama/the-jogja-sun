import Image from "next/image";
import Link from "next/link";
import type { Article } from "@/lib/api";
import { resolveCover } from "@/lib/cover";
import { formatTanggal } from "@/lib/format";
import BrandedFallback from "./BrandedFallback";

interface VideoSectionProps {
  /** Artikel published content_type=video dari API. Kosong: seksi tidak dirender. */
  articles: Article[];
}

function PlayBadge({ size = "lg" }: { size?: "lg" | "sm" }) {
  const dims = size === "lg" ? "h-16 w-16" : "h-9 w-9";
  const icon = size === "lg" ? "h-7 w-7" : "h-4 w-4";
  return (
    <span
      className={`flex ${dims} items-center justify-center rounded-full text-white shadow-lg transition-transform duration-300 group-hover:scale-110`}
      style={{ backgroundColor: "rgba(232,89,13,0.92)" }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" fill="currentColor" className={`ml-0.5 ${icon}`}>
        <path d="M8 5.14v13.72c0 .8.87 1.3 1.56.88l10.5-6.86a1.02 1.02 0 0 0 0-1.76L9.56 4.26A1.02 1.02 0 0 0 8 5.14Z" />
      </svg>
    </span>
  );
}

export default function VideoSection({ articles }: VideoSectionProps) {
  if (articles.length === 0) return null;
  const [main, ...rest] = articles;
  const mainPoster = resolveCover(main);
  const font = { fontFamily: "var(--font-plus-jakarta-sans)" } as const;

  return (
    <section id="video" className="anchor-offset w-full py-10 sm:py-14" style={{ backgroundColor: "#291a0d" }} aria-label="Video">
      <div className="site-container">
        <h2
          className="mb-6 pb-3 text-2xl"
          style={{
            fontFamily: "var(--font-playfair-display)",
            fontWeight: 700,
            color: "#fff9f2",
            borderBottom: "2px solid #e8590d",
            display: "inline-block",
          }}
        >
          Video
        </h2>

        <div className={`grid gap-6 ${rest.length > 0 ? "lg:grid-cols-[2fr_1fr]" : ""}`}>
          <Link href={`/artikel/${main.slug}`} className="group relative block overflow-hidden rounded-xl" style={{ textDecoration: "none" }}>
            <div className="relative aspect-[16/9] w-full">
              {mainPoster ? (
                <Image
                  src={mainPoster.src}
                  alt={mainPoster.alt}
                  fill
                  sizes="(min-width: 1024px) 66vw, 100vw"
                  className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                />
              ) : (
                <BrandedFallback />
              )}
              <span className="absolute inset-0 flex items-center justify-center">
                <PlayBadge />
              </span>
              <div
                className="absolute inset-0"
                style={{ background: "linear-gradient(to top, rgba(20,11,2,0.88) 0%, transparent 55%)" }}
              />
              <div className="absolute bottom-0 left-0 w-full p-5 sm:p-6">
                <h3
                  className="text-xl font-bold leading-snug text-white line-clamp-2 sm:text-2xl"
                  style={{ fontFamily: "var(--font-playfair-display)" }}
                >
                  {main.title}
                </h3>
                <p className="mt-1.5 text-xs" style={{ color: "#f2a83b", ...font }}>
                  {main.category} • <time dateTime={main.published_at}>{formatTanggal(main.published_at)}</time>
                </p>
              </div>
            </div>
          </Link>

          {rest.length > 0 && (
            <div className="flex flex-col gap-4">
              {rest.map((article) => {
                const poster = resolveCover(article);
                return (
                  <Link
                    key={article.id}
                    href={`/artikel/${article.slug}`}
                    className="group flex items-center gap-4 rounded-xl p-3 transition-colors hover:bg-white/10"
                    style={{ textDecoration: "none" }}
                  >
                    <div className="relative w-36 shrink-0 overflow-hidden rounded-lg sm:w-44" style={{ aspectRatio: "16/9" }}>
                      {poster ? (
                        <Image
                          src={poster.src}
                          alt={poster.alt}
                          fill
                          sizes="176px"
                          className="object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <BrandedFallback />
                      )}
                      <span className="absolute inset-0 flex items-center justify-center">
                        <PlayBadge size="sm" />
                      </span>
                    </div>
                    <div className="min-w-0">
                      <h3
                        className="text-[15px] font-bold leading-snug line-clamp-2 text-white"
                        style={{ fontFamily: "var(--font-playfair-display)" }}
                      >
                        {article.title}
                      </h3>
                      <p className="mt-1 text-xs" style={{ color: "#cbb59b", ...font }}>
                        {article.category} • <time dateTime={article.published_at}>{formatTanggal(article.published_at)}</time>
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
