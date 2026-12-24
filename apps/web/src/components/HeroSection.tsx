import Image from "next/image";
import Link from "next/link";
import { Article } from "@/data/seed-articles";

interface HeroSectionProps {
  article: Article;
}

export default function HeroSection({ article }: HeroSectionProps) {
  return (
    <section
      className="w-full py-8"
      style={{ maxWidth: "1440px", margin: "0 auto", paddingLeft: "72px", paddingRight: "72px" }}
    >
      <Link href={`/artikel/${article.slug}`} style={{ textDecoration: "none" }}>
        <div className="relative w-full rounded-xl overflow-hidden" style={{ aspectRatio: "16/7" }}>
          {article.cover_url ? (
            <Image
              src={article.cover_url}
              alt={article.alt_text}
              fill
              className="object-cover"
              priority
            />
          ) : (
            <div className="absolute inset-0" style={{ backgroundColor: "#472b12" }} aria-hidden="true" />
          )}
          {/* Gradient overlay */}
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(to top, rgba(39,20,5,0.85) 0%, rgba(39,20,5,0.3) 50%, transparent 100%)",
            }}
          />
          {/* Content */}
          <div className="absolute bottom-0 left-0 p-8 md:p-10 max-w-2xl">
            <span
              className="inline-block text-xs font-bold px-3 py-1 rounded mb-4 text-white"
              style={{ backgroundColor: "#e8590d", fontFamily: "var(--font-plus-jakarta-sans)" }}
            >
              {article.category.toUpperCase()}
              {article.content_type === "video" ? " • VIDEO" : ""}
            </span>
            <h2
              className="text-white leading-tight mb-3"
              style={{
                fontFamily: "var(--font-playfair-display)",
                fontWeight: 700,
                fontSize: "clamp(22px, 3vw, 36px)",
              }}
            >
              {article.title}
            </h2>
            <p
              className="text-sm leading-relaxed line-clamp-2"
              style={{ color: "#ebdecc", fontFamily: "var(--font-plus-jakarta-sans)" }}
            >
              {article.excerpt}
            </p>
          </div>
        </div>
      </Link>
    </section>
  );
}
