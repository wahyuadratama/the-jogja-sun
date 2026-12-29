import Image from "next/image";
import Link from "next/link";
import { Article } from "@/data/seed-articles";

interface HeroSectionProps {
  article: Article;
}

export default function HeroSection({ article }: HeroSectionProps) {
  return (
    <section className="site-container w-full py-6 sm:py-8">
      <Link href={`/artikel/${article.slug}`} className="group block" style={{ textDecoration: "none" }}>
        <div className="relative w-full overflow-hidden rounded-xl shadow-md transition-shadow duration-300 group-hover:shadow-xl max-lg:min-h-[340px] lg:aspect-[21/9]">
          {article.cover_url ? (
            <Image
              src={article.cover_url}
              alt={article.alt_text}
              fill
              className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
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
                "linear-gradient(to top, rgba(39,20,5,0.88) 0%, rgba(39,20,5,0.38) 52%, transparent 100%)",
            }}
          />
          {/* Content */}
          <div className="absolute bottom-0 left-0 max-w-2xl p-5 sm:p-8 lg:p-10">
            <span
              className="mb-3 inline-block rounded px-3 py-1 text-xs font-bold text-white sm:mb-4"
              style={{ backgroundColor: "#e8590d", fontFamily: "var(--font-plus-jakarta-sans)" }}
            >
              {article.category.toUpperCase()}
              {article.content_type === "video" ? " • VIDEO" : ""}
            </span>
            <h2
              className="mb-2 leading-tight text-white transition-colors group-hover:text-[#ffedde] sm:mb-3"
              style={{
                fontFamily: "var(--font-playfair-display)",
                fontWeight: 700,
                fontSize: "clamp(24px, 4vw, 40px)",
              }}
            >
              {article.title}
            </h2>
            <p
              className="hidden text-sm leading-relaxed line-clamp-2 min-[420px]:block"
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
