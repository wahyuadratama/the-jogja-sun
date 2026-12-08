import { Article } from "@/data/seed-articles";
import NewsCard from "./NewsCard";

interface NewsGridProps {
  articles: Article[];
}

export default function NewsGrid({ articles }: NewsGridProps) {
  return (
    <section
      className="w-full pb-12"
      style={{ maxWidth: "1440px", margin: "0 auto", paddingLeft: "72px", paddingRight: "72px" }}
    >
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
        Berita Terbaru
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {articles.map((article) => (
          <NewsCard key={article.id} article={article} />
        ))}
      </div>
    </section>
  );
}
