import { Article } from "@/data/seed-articles";
import NewsCard from "./NewsCard";
import Reveal from "./Reveal";

interface NewsGridProps {
  articles: Article[];
  title?: string;
}

export default function NewsGrid({ articles, title = "Berita Terbaru" }: NewsGridProps) {
  return (
    <section className="site-container w-full pb-12">
      <h2
        className="mb-6 pb-3"
        style={{
          fontFamily: "var(--font-playfair-display)",
          fontWeight: 700,
          fontSize: "24px",
          color: "#472b12",
          borderBottom: "2px solid #e8590d",
          display: "inline-block",
        }}
      >
        {title}
      </h2>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
        {articles.map((article, i) => (
          <Reveal key={article.id} className="h-full" delay={(i % 3) * 90}>
            <NewsCard article={article} />
          </Reveal>
        ))}
      </div>
    </section>
  );
}
