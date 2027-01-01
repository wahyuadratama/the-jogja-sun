import { notFound } from "next/navigation";
import type { Metadata } from "next";
import NewsCard from "@/components/NewsCard";
import UtilityBar from "@/components/UtilityBar";
import Masthead from "@/components/Masthead";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Reveal from "@/components/Reveal";
import ErrorState from "@/components/ErrorState";
import { getArticles, getCategoriesResult, getHomepageNavState } from "@/lib/api";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { categories, error } = await getCategoriesResult();
  if (error) return { title: "Kategori — The Jogja Sun" };
  const cat = categories.find((c) => c.slug === slug);
  if (!cat) return { title: "Kategori tidak ditemukan — The Jogja Sun" };
  return {
    title: `${cat.name} — The Jogja Sun`,
    description: `Berita ${cat.name} terbaru dari Yogyakarta.`,
  };
}

export default async function KategoriPage({ params }: Props) {
  const { slug } = await params;
  const [catResult, navState, articlesResult] = await Promise.all([
    getCategoriesResult(),
    getHomepageNavState(),
    getArticles({ category: slug, limit: 100 }),
  ]);
  const { articles, pagination, error: articlesError } = articlesResult;
  const cat = catResult.categories.find((c) => c.slug === slug);

  // Kategori tidak dikenal hanya bila API menjawab normal (bukan saat API gagal).
  if (!catResult.error && !cat) notFound();

  const apiFailed = Boolean(catResult.error || articlesError);

  return (
    <main style={{ backgroundColor: "#fff9f2", minHeight: "100vh" }}>
      <UtilityBar />
      <Masthead />
      <Navbar
        categories={navState.categories}
        visibleCategorySlugs={navState.visibleCategorySlugs}
        videoSectionVisible={navState.hasPublishedVideo}
      />

      {apiFailed || !cat ? (
        <ErrorState
          title="Kategori tidak dapat dimuat"
          message="Maaf, terjadi gangguan saat memuat berita kategori ini. Silakan coba lagi sebentar lagi."
        />
      ) : (
        <>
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
        </>
      )}

      <Footer />
    </main>
  );
}
