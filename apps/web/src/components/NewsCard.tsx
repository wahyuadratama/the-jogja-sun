import Image from "next/image";
import Link from "next/link";
import type { Article } from "@/lib/api";
import { resolveCover } from "@/lib/cover";
import { formatTanggalWaktu } from "@/lib/format";
import BrandedFallback from "./BrandedFallback";

interface NewsCardProps {
  article: Article;
}

export default function NewsCard({ article }: NewsCardProps) {
  const cover = resolveCover(article);
  return (
    <Link href={`/artikel/${article.slug}`} className="group block h-full" style={{ textDecoration: "none" }}>
      <article className="flex h-full flex-col overflow-hidden rounded-xl bg-white shadow-sm transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-lg">
        <div className="relative w-full overflow-hidden" style={{ aspectRatio: "16/9" }}>
          {cover ? (
            <Image
              src={cover.src}
              alt={cover.alt}
              fill
              sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
              className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
            />
          ) : (
            <BrandedFallback />
          )}
          {article.content_type === "video" && (
            <span
              className="absolute inset-0 flex items-center justify-center"
              aria-label="Konten video"
            >
              <span
                className="flex h-12 w-12 items-center justify-center rounded-full text-white shadow-lg transition-transform duration-300 group-hover:scale-110"
                style={{ backgroundColor: "rgba(232,89,13,0.92)" }}
              >
                <svg viewBox="0 0 24 24" fill="currentColor" className="ml-0.5 h-5 w-5" aria-hidden="true">
                  <path d="M8 5.14v13.72c0 .8.87 1.3 1.56.88l10.5-6.86a1.02 1.02 0 0 0 0-1.76L9.56 4.26A1.02 1.02 0 0 0 8 5.14Z" />
                </svg>
              </span>
            </span>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-2 p-4 sm:p-5">
          <span
            className="text-xs font-bold tracking-wide"
            style={{ color: "#e8590d", fontFamily: "var(--font-plus-jakarta-sans)" }}
          >
            {article.category.toUpperCase()}
            {article.content_type === "video" ? " • VIDEO" : ""}
          </span>
          <h3
            className="leading-snug line-clamp-2 transition-colors group-hover:text-[#e8590d]"
            style={{
              fontFamily: "var(--font-playfair-display)",
              fontWeight: 700,
              fontSize: "17px",
              color: "#472b12",
            }}
          >
            {article.title}
          </h3>
          {article.excerpt && (
            <p
              className="text-sm leading-relaxed line-clamp-2"
              style={{ color: "#73695e", fontFamily: "var(--font-plus-jakarta-sans)" }}
            >
              {article.excerpt}
            </p>
          )}
          <p
            className="mt-auto pt-2 text-xs"
            style={{ color: "#73695e", fontFamily: "var(--font-plus-jakarta-sans)" }}
          >
            <time dateTime={article.published_at}>{formatTanggalWaktu(article.published_at)}</time>
          </p>
        </div>
      </article>
    </Link>
  );
}
