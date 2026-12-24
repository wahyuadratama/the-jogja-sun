import Image from "next/image";
import Link from "next/link";
import { Article } from "@/data/seed-articles";

interface NewsCardProps {
  article: Article;
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function NewsCard({ article }: NewsCardProps) {
  return (
    <Link href={`/artikel/${article.slug}`} style={{ textDecoration: "none" }}>
      <article className="flex flex-col rounded-xl overflow-hidden bg-white shadow-sm hover:shadow-md transition-shadow">
        <div className="relative w-full" style={{ aspectRatio: "16/9" }}>
          {article.cover_url ? (
            <Image
              src={article.cover_url}
              alt={article.alt_text}
              fill
              className="object-cover"
            />
          ) : (
            <div
              className="absolute inset-0 flex items-center justify-center"
              style={{ backgroundColor: "#472b12" }}
              aria-hidden="true"
            />
          )}
          {article.content_type === "video" && (
            <span
              className="absolute inset-0 flex items-center justify-center"
              aria-label="Konten video"
            >
              <span
                className="flex h-12 w-12 items-center justify-center rounded-full text-white"
                style={{ backgroundColor: "rgba(232,89,13,0.92)" }}
              >
                <svg viewBox="0 0 24 24" fill="currentColor" className="ml-0.5 h-5 w-5" aria-hidden="true">
                  <path d="M8 5.14v13.72c0 .8.87 1.3 1.56.88l10.5-6.86a1.02 1.02 0 0 0 0-1.76L9.56 4.26A1.02 1.02 0 0 0 8 5.14Z" />
                </svg>
              </span>
            </span>
          )}
        </div>
        <div className="p-4 flex flex-col gap-2 flex-1">
          <span
            className="text-xs font-bold"
            style={{ color: "#e8590d", fontFamily: "var(--font-plus-jakarta-sans)" }}
          >
            {article.category.toUpperCase()}
          </span>
          <h3
            className="leading-snug line-clamp-3"
            style={{
              fontFamily: "var(--font-playfair-display)",
              fontWeight: 700,
              fontSize: "16px",
              color: "#472b12",
            }}
          >
            {article.title}
          </h3>
          <p
            className="text-xs mt-auto"
            style={{ color: "#73695e", fontFamily: "var(--font-plus-jakarta-sans)" }}
          >
            {formatDate(article.published_at)}
          </p>
        </div>
      </article>
    </Link>
  );
}
