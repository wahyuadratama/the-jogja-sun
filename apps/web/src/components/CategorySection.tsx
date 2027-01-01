import Image from "next/image";
import Link from "next/link";
import type { Article } from "@/lib/api";
import { resolveCover } from "@/lib/cover";
import { formatTanggal } from "@/lib/format";
import BrandedFallback from "./BrandedFallback";

interface CategorySectionProps {
  categoryName: string;
  categorySlug: string;
  /** Artikel published kategori ini: yang pertama jadi berita besar, berikutnya kecil. */
  articles: Article[];
  /** true: berita besar di kanan, daftar kecil di kiri. */
  reverse?: boolean;
}

export default function CategorySection({ categoryName, categorySlug, articles, reverse = false }: CategorySectionProps) {
  if (articles.length === 0) return null;
  const [main, ...rest] = articles;
  const mainCover = resolveCover(main);

  return (
    <section id={categorySlug} className="site-container anchor-offset w-full pb-10 sm:pb-14" aria-label={`Berita ${categoryName}`}>
      <div
        className="mb-6 flex items-end justify-between gap-4 pb-3"
        style={{ borderBottom: "2px solid #e8590d" }}
      >
        <h2
          className="text-2xl"
          style={{ fontFamily: "var(--font-playfair-display)", fontWeight: 700, color: "#472b12" }}
        >
          {categoryName}
        </h2>
        <Link
          href={`/kategori/${categorySlug}`}
          className="shrink-0 text-sm font-bold transition-colors hover:text-[#c24e0a]"
          style={{ color: "#e8590d", fontFamily: "var(--font-plus-jakarta-sans)" }}
        >
          Lihat semua →
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Link
          href={`/artikel/${main.slug}`}
          className={`group relative block overflow-hidden rounded-xl shadow-sm ${reverse ? "lg:order-2" : ""}`}
          style={{ textDecoration: "none" }}
        >
          <div className="relative aspect-[16/9] w-full lg:aspect-auto lg:h-full lg:min-h-[320px]">
            {mainCover ? (
              <Image
                src={mainCover.src}
                alt={mainCover.alt}
                fill
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
              />
            ) : (
              <BrandedFallback />
            )}
            <div
              className="absolute inset-0"
              style={{ background: "linear-gradient(to top, rgba(39,20,5,0.88) 0%, rgba(39,20,5,0.30) 55%, transparent 100%)" }}
            />
            <div className="absolute bottom-0 left-0 w-full p-5 sm:p-6">
              <span
                className="mb-2 inline-block rounded px-2.5 py-1 text-[11px] font-bold text-white"
                style={{ backgroundColor: "#e8590d", fontFamily: "var(--font-plus-jakarta-sans)" }}
              >
                {main.category.toUpperCase()}
              </span>
              <h3
                className="text-xl font-bold leading-snug text-white line-clamp-3 transition-colors group-hover:text-[#ffedde] sm:text-2xl"
                style={{ fontFamily: "var(--font-playfair-display)" }}
              >
                {main.title}
              </h3>
              <time dateTime={main.published_at} className="mt-2 block text-xs" style={{ color: "#f5d9c0", fontFamily: "var(--font-plus-jakarta-sans)" }}>
                {formatTanggal(main.published_at)}
              </time>
            </div>
          </div>
        </Link>

        {rest.length > 0 && (
          <div className={reverse ? "lg:order-1" : ""}>
            {rest.map((article) => {
              const cover = resolveCover(article);
              return (
                <Link
                  key={article.id}
                  href={`/artikel/${article.slug}`}
                  className="group flex items-start gap-4 border-b py-4 first:pt-0 last:border-b-0 sm:gap-5"
                  style={{ borderColor: "#f0ebe5", textDecoration: "none" }}
                >
                  <div className="relative w-32 shrink-0 overflow-hidden rounded-lg sm:w-44" style={{ aspectRatio: "16/9" }}>
                    {cover ? (
                      <Image
                        src={cover.src}
                        alt={cover.alt}
                        fill
                        sizes="(min-width: 640px) 176px, 128px"
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <BrandedFallback />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3
                      className="text-base font-bold leading-snug line-clamp-3 transition-colors group-hover:text-[#e8590d] sm:text-lg"
                      style={{ fontFamily: "var(--font-playfair-display)", color: "#472b12" }}
                    >
                      {article.title}
                    </h3>
                    <time dateTime={article.published_at} className="mt-1.5 block text-xs" style={{ color: "#73695e", fontFamily: "var(--font-plus-jakarta-sans)" }}>
                      {formatTanggal(article.published_at)}
                    </time>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
