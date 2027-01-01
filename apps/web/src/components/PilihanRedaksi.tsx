import Image from "next/image";
import Link from "next/link";
import type { Article } from "@/lib/api";
import { resolveCover } from "@/lib/cover";
import { formatTanggal } from "@/lib/format";
import BrandedFallback from "./BrandedFallback";

interface PilihanRedaksiProps {
  articles: Article[];
}

// Tiga kartu pilihan dari artikel published asli API (bukan data contoh).
// API tidak menyediakan field featured, pemanggil menyusunnya dari artikel
// terbaru berikutnya dengan kategori beragam sebisa mungkin.
export default function PilihanRedaksi({ articles }: PilihanRedaksiProps) {
  if (articles.length === 0) return null;

  return (
    <section className="site-container w-full pb-4 sm:pb-6" aria-label="Pilihan Redaksi">
      <h2
        className="mb-6 pb-3 text-2xl"
        style={{
          fontFamily: "var(--font-playfair-display)",
          fontWeight: 700,
          color: "#472b12",
          borderBottom: "2px solid #e8590d",
          display: "inline-block",
        }}
      >
        Pilihan Redaksi
      </h2>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {articles.map((article) => {
          const cover = resolveCover(article);
          return (
            <Link
              key={article.id}
              href={`/artikel/${article.slug}`}
              className="group block overflow-hidden rounded-xl bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
              style={{ textDecoration: "none" }}
            >
              <div className="relative w-full overflow-hidden" style={{ aspectRatio: "16/9" }}>
                {cover ? (
                  <Image
                    src={cover.src}
                    alt={cover.alt}
                    fill
                    sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <BrandedFallback />
                )}
                <span
                  className="absolute left-3 top-3 rounded px-2.5 py-1 text-[11px] font-bold text-white"
                  style={{ backgroundColor: "#e8590d", fontFamily: "var(--font-plus-jakarta-sans)" }}
                >
                  {article.category.toUpperCase()}
                </span>
                {article.content_type === "video" && (
                  <span className="absolute inset-0 flex items-center justify-center" aria-label="Konten video">
                    <span
                      className="flex h-12 w-12 items-center justify-center rounded-full text-white shadow-lg"
                      style={{ backgroundColor: "rgba(232,89,13,0.92)" }}
                    >
                      <svg viewBox="0 0 24 24" fill="currentColor" className="ml-0.5 h-5 w-5" aria-hidden="true">
                        <path d="M8 5.14v13.72c0 .8.87 1.3 1.56.88l10.5-6.86a1.02 1.02 0 0 0 0-1.76L9.56 4.26A1.02 1.02 0 0 0 8 5.14Z" />
                      </svg>
                    </span>
                  </span>
                )}
              </div>
              <div className="p-4 sm:p-5">
                <h3
                  className="text-[17px] font-bold leading-snug line-clamp-3 transition-colors group-hover:text-[#e8590d]"
                  style={{ fontFamily: "var(--font-playfair-display)", color: "#472b12" }}
                >
                  {article.title}
                </h3>
                <time
                  dateTime={article.published_at}
                  className="mt-2 block text-xs"
                  style={{ color: "#73695e", fontFamily: "var(--font-plus-jakarta-sans)" }}
                >
                  {formatTanggal(article.published_at)}
                </time>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
