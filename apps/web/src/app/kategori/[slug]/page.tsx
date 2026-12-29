import { notFound } from "next/navigation";
import type { Metadata } from "next";
import NewsCard from "@/components/NewsCard";
import UtilityBar from "@/components/UtilityBar";
import Masthead from "@/components/Masthead";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Reveal from "@/components/Reveal";
import { getArticles, getCategories } from "@/lib/api";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const categories = await getCategories();
  const cat = categories.find((c) => c.slug === slug);
  if (!cat) return { title: "Kategori tidak ditemukan — The Jogja Sun" };
  return {
    title: `${cat.name} — The Jogja Sun`,
    description: `Berita ${cat.name} terbaru dari Yogyakarta.`,
  };
}

export default async function KategoriPage({ params }: Props) {
  const { slug } = await params;
  const categories = await getCategories();
  const cat = categories.find((c) => c.slug === slug);
  if (!cat) notFound();

  const { articles, pagination, fromFallback } = await getArticles({ category: cat.slug, limit: 100 });

  return (
    <main style={{ backgroundColor: "#fff9f2", minHeight: "100vh" }}>
      <UtilityBar />
      <Masthead />
      <Navbar />

      {/* Header kategori */}
      <div className="site-container pt-10 pb-6">
        <div className="flex items-end gap-4 mb-2">
          <h1
            style={{
              fontFamily: "var(--font-playfair-display)",
              fontWeight: 700,
              fontSize: "clamp(28px, 4vw, 40px)",
              color: "#472b12",
              borderBottom: "3px solid #e8590d",
              paddingBottom: "8px",
            }}
          >
            {cat.name}
          </h1>
        </div>
        <p
          className="text-sm"
          style={{ color: "#73695e", fontFamily: "var(--font-plus-jakarta-sans)" }}
        >
          {pagination.total} artikel ditemukan
        </p>
        {fromFallback && (
          <p
            className="text-sm px-4 py-3 rounded-lg mt-4"
            role="status"
            style={{ backgroundColor: "#fff3cd", color: "#664d03", border: "1px solid #ffecb5" }}
          >
            Mode pengembangan: API tidak tersedia, menampilkan data contoh.
          </p>
        )}
      </div>

      {/* Grid artikel */}
      <div className="site-container pb-20">
        {articles.length === 0 ? (
          <p
            className="text-sm"
            style={{ color: "#73695e", fontFamily: "var(--font-plus-jakarta-sans)" }}
          >
            Belum ada artikel di kategori ini.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
            {articles.map((article, i) => (
              <Reveal key={article.id} className="h-full" delay={(i % 3) * 90}>
                <NewsCard article={article} />
              </Reveal>
            ))}
          </div>
        )}
      </div>

      <Footer />
    </main>
  );
}
