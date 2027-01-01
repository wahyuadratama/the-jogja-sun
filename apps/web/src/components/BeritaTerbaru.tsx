import Image from "next/image";
import Link from "next/link";
import type { Article } from "@/lib/api";
import { resolveCover } from "@/lib/cover";
import { formatTanggal } from "@/lib/format";
import BrandedFallback from "./BrandedFallback";

interface BeritaTerbaruProps {
  articles: Article[];
  /** Sidebar bernomor. API tidak punya metrik views/popularitas, jadi judulnya "Sorotan". */
  sorotan: Article[];
}

const headerStyle = {
  fontFamily: "var(--font-playfair-display)",
  fontWeight: 700,
  color: "#472b12",
  borderBottom: "2px solid #e8590d",
  display: "inline-block",
} as const;

export default function BeritaTerbaru({ articles, sorotan }: BeritaTerbaruProps) {
  if (articles.length === 0 && sorotan.length === 0) return null;

  return (
    <section className="site-container w-full pb-10 sm:pb-14" aria-label="Berita Terbaru dan Sorotan">
      <div className={`grid gap-10 ${sorotan.length > 0 ? "lg:grid-cols-[2fr_1fr]" : ""}`}>
        {articles.length > 0 && (
          <div>
            <h2 className="mb-2 pb-3 text-2xl" style={headerStyle}>
              Berita Terbaru
            </h2>
            <div>
              {articles.map((article) => {
                const cover = resolveCover(article);
                return (
                  <Link
                    key={article.id}
                    href={`/artikel/${article.slug}`}
                    className="group flex items-start gap-4 border-b py-5 sm:gap-6"
                    style={{ borderColor: "#f0ebe5", textDecoration: "none" }}
                  >
                    <div className="relative w-28 shrink-0 overflow-hidden rounded-lg sm:w-52" style={{ aspectRatio: "16/9" }}>
                      {cover ? (
                        <Image
                          src={cover.src}
                          alt={cover.alt}
                          fill
                          sizes="(min-width: 640px) 208px, 112px"
                          className="object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <BrandedFallback />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <span
                        className="text-[11px] font-bold tracking-wide"
                        style={{ color: "#e8590d", fontFamily: "var(--font-plus-jakarta-sans)" }}
                      >
                        {article.category.toUpperCase()}
                        {article.content_type === "video" ? " • VIDEO" : ""}
                      </span>
                      <h3
                        className="mt-1 text-base font-bold leading-snug line-clamp-3 transition-colors group-hover:text-[#e8590d] sm:text-xl"
                        style={{ fontFamily: "var(--font-playfair-display)", color: "#472b12" }}
                      >
                        {article.title}
                      </h3>
                      {article.excerpt && (
                        <p
                          className="mt-1.5 hidden text-sm leading-relaxed line-clamp-2 sm:block"
                          style={{ color: "#73695e", fontFamily: "var(--font-plus-jakarta-sans)" }}
                        >
                          {article.excerpt}
                        </p>
                      )}
                      <p className="mt-2 text-xs" style={{ color: "#73695e", fontFamily: "var(--font-plus-jakarta-sans)" }}>
                        {article.author && <span>{article.author} • </span>}
                        <time dateTime={article.published_at}>{formatTanggal(article.published_at)}</time>
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {sorotan.length > 0 && (
          <aside
            className="h-fit rounded-xl bg-white p-5 shadow-sm sm:p-6 lg:sticky lg:top-20"
            style={{ border: "1px solid #f0ebe5" }}
            aria-label="Sorotan"
          >
            <h3 className="mb-3 pb-3 text-lg" style={headerStyle}>
              Sorotan
            </h3>
            <ol className="flex flex-col">
              {sorotan.map((article, i) => (
                <li key={article.id} className="flex items-start gap-3 border-b py-3 last:border-b-0 last:pb-0" style={{ borderColor: "#f0ebe5" }}>
                  <span
                    className="w-7 shrink-0 text-center text-2xl font-black leading-none"
                    style={{ fontFamily: "var(--font-playfair-display)", color: "#e8590d" }}
                    aria-hidden="true"
                  >
                    {i + 1}
                  </span>
                  <div className="min-w-0">
                    <Link
                      href={`/artikel/${article.slug}`}
                      className="block text-[15px] font-semibold leading-snug line-clamp-2 transition-colors hover:text-[#e8590d]"
                      style={{ color: "#211c17", fontFamily: "var(--font-playfair-display)", textDecoration: "none" }}
                    >
                      {article.title}
                    </Link>
                    <p className="mt-1 text-xs" style={{ color: "#73695e", fontFamily: "var(--font-plus-jakarta-sans)" }}>
                      {article.category} • <time dateTime={article.published_at}>{formatTanggal(article.published_at)}</time>
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </aside>
        )}
      </div>
    </section>
  );
}
