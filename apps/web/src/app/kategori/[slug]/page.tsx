import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import NewsCard from "@/components/NewsCard";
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
      {/* Navbar mini */}
      <div
        className="w-full bg-white sticky top-0 z-50"
        style={{ borderBottom: "2px solid #e8590d" }}
      >
        <div
          className="flex items-center gap-4 py-3"
          style={{ maxWidth: "1440px", margin: "0 auto", paddingLeft: "72px", paddingRight: "72px" }}
        >
          <Link
            href="/"
            className="text-sm font-bold"
            style={{ color: "#e8590d", fontFamily: "var(--font-plus-jakarta-sans)" }}
          >
            ← The Jogja Sun
          </Link>
        </div>
      </div>

      {/* Header kategori */}
      <div
        style={{ maxWidth: "1440px", margin: "0 auto", paddingLeft: "72px", paddingRight: "72px", paddingTop: "40px", paddingBottom: "24px" }}
      >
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
      <div
        style={{ maxWidth: "1440px", margin: "0 auto", paddingLeft: "72px", paddingRight: "72px", paddingBottom: "80px" }}
      >
        {articles.length === 0 ? (
          <p
            className="text-sm"
            style={{ color: "#73695e", fontFamily: "var(--font-plus-jakarta-sans)" }}
          >
            Belum ada artikel di kategori ini.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {articles.map((article) => (
              <NewsCard key={article.id} article={article} />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
