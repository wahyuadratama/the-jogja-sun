import Link from "next/link";
import UtilityBar from "@/components/UtilityBar";
import Masthead from "@/components/Masthead";
import Navbar from "@/components/Navbar";
import NewsTicker from "@/components/NewsTicker";
import HeroSection from "@/components/HeroSection";
import PilihanRedaksi from "@/components/PilihanRedaksi";
import BeritaTerbaru from "@/components/BeritaTerbaru";
import CategorySection from "@/components/CategorySection";
import VideoSection from "@/components/VideoSection";
import NewsGrid from "@/components/NewsGrid";
import Footer from "@/components/Footer";
import ErrorState from "@/components/ErrorState";
import { getArticles, getCategories } from "@/lib/api";
import type { Article } from "@/lib/api";

interface Props {
  searchParams: Promise<{ q?: string; page?: string; type?: string }>;
}

const font = { fontFamily: "var(--font-plus-jakarta-sans)" } as const;
const headingStyle = {
  fontFamily: "var(--font-playfair-display)",
  fontWeight: 700,
  color: "#472b12",
  borderBottom: "2px solid #e8590d",
  display: "inline-block",
} as const;

function EmptyState({ title, message }: { title: string; message: string }) {
  return (
    <section className="site-container w-full py-14">
      <h2 className="mb-6 pb-3 text-2xl" style={headingStyle}>
        {title}
      </h2>
      <p className="text-sm" style={{ color: "#73695e", ...font }}>
        {message}
      </p>
    </section>
  );
}

// Homepage hanya memakai artikel published dari API. Tanpa fallback data
// contoh: API gagal ditampilkan sebagai gangguan, artikel kosong sebagai
// keadaan kosong yang jujur.
export default async function HomePage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = sp.q?.trim() ?? "";
  const type = sp.type === "video" ? "video" : undefined;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const isFiltered = Boolean(q) || Boolean(type) || page > 1;

  // Tampilan hasil pencarian / filter video / halaman lanjutan: daftar sederhana.
  if (isFiltered) {
    const limit = 12;
    const [{ articles, pagination, error }, categories] = await Promise.all([
      getArticles({
        q: q.length >= 2 ? q : undefined,
        content_type: type,
        page,
        limit,
      }),
      getCategories(),
    ]);

    const gridTitle = q
      ? `Hasil pencarian "${q}"`
      : type === "video"
        ? "Video"
        : "Berita Terbaru";

    const pageHref = (p: number) => {
      const params = new URLSearchParams();
      if (q.length >= 2) params.set("q", q);
      if (type) params.set("type", type);
      params.set("page", String(p));
      return `/?${params.toString()}`;
    };

    return (
      <main id="beranda" style={{ backgroundColor: "#fff9f2", minHeight: "100vh" }}>
        <UtilityBar />
        <Masthead />
        {/* Tampilan filter tidak punya seksi homepage: menu kategori jatuh ke halaman kategori. */}
        <Navbar categories={error ? [] : categories} visibleCategorySlugs={[]} videoSectionVisible={false} />

        {error ? (
          <ErrorState />
        ) : q && q.length < 2 ? (
          <section className="site-container w-full pb-12 pt-8">
            <p className="text-sm" style={{ color: "#73695e", ...font }}>
              Kata pencarian minimal 2 karakter.
            </p>
          </section>
        ) : articles.length === 0 ? (
          <EmptyState
            title={gridTitle}
            message={type === "video" ? "Belum ada video yang terbit." : "Belum ada berita untuk ditampilkan."}
          />
        ) : (
          <div className="pt-8">
            <NewsGrid articles={articles} title={gridTitle} />
          </div>
        )}

        {pagination.total_pages > 1 && (
          <nav
            className="flex items-center justify-center gap-4 pb-12"
            aria-label="Navigasi halaman"
            style={font}
          >
            {pagination.page > 1 ? (
              <Link
                href={pageHref(pagination.page - 1)}
                className="inline-flex min-h-11 items-center text-sm font-bold px-4 rounded-lg border transition-colors hover:bg-[#ffedde]"
                style={{ color: "#e8590d", borderColor: "#e8590d", backgroundColor: "white" }}
              >
                ← Sebelumnya
              </Link>
            ) : (
              <span className="inline-flex min-h-11 items-center text-sm px-4 rounded-lg border" style={{ color: "#b8a894", borderColor: "#e5e0da" }}>
                ← Sebelumnya
              </span>
            )}
            <span className="text-sm" style={{ color: "#73695e" }}>
              Halaman {pagination.page} dari {pagination.total_pages}
            </span>
            {pagination.page < pagination.total_pages ? (
              <Link
                href={pageHref(pagination.page + 1)}
                className="inline-flex min-h-11 items-center text-sm font-bold px-4 rounded-lg border transition-colors hover:bg-[#ffedde]"
                style={{ color: "#e8590d", borderColor: "#e8590d", backgroundColor: "white" }}
              >
                Berikutnya →
              </Link>
            ) : (
              <span className="inline-flex min-h-11 items-center text-sm px-4 rounded-lg border" style={{ color: "#b8a894", borderColor: "#e5e0da" }}>
                Berikutnya →
              </span>
            )}
          </nav>
        )}

        <Footer />
      </main>
    );
  }

  // Beranda utama (tanpa filter): hero, panel, pilihan, daftar, sidebar,
  // seksi kategori, dan video — semuanya dari API published.
  const [mainResult, categories, videosResult] = await Promise.all([
    getArticles({ limit: 40 }),
    getCategories(),
    getArticles({ content_type: "video", limit: 5 }),
  ]);
  const { articles, error } = mainResult;
  const videos = videosResult.error ? [] : videosResult.articles;

  // Seksi kategori dihitung di sini (sebelum navbar dirender) agar menu
  // navbar tahu seksi mana yang benar-benar tampil di homepage.
  const categorySections =
    !error && articles.length > 0
      ? await Promise.all(
          categories.map(async (cat) => {
            const res = await getArticles({ category: cat.slug, limit: 4 });
            return { cat, articles: res.error ? [] : res.articles };
          }),
        )
      : [];
  const visibleCategorySlugs = categorySections.filter((s) => s.articles.length > 0).map((s) => s.cat.slug);

  return (
    <main id="beranda" style={{ backgroundColor: "#fff9f2", minHeight: "100vh" }}>
      <UtilityBar />
      <Masthead />
      <Navbar
        categories={error ? [] : categories}
        visibleCategorySlugs={visibleCategorySlugs}
        videoSectionVisible={!error && videos.length > 0}
      />

      {error ? (
        <ErrorState />
      ) : articles.length === 0 ? (
        <EmptyState title="Berita Terbaru" message="Belum ada berita terbit." />
      ) : (
        <HomeSections articles={articles} categorySections={categorySections} videos={videos} />
      )}

      <Footer />
    </main>
  );
}

type CategorySectionData = {
  cat: { name: string; slug: string };
  articles: Article[];
};

function HomeSections({
  articles,
  categorySections,
  videos,
}: {
  articles: Article[];
  categorySections: CategorySectionData[];
  videos: Article[];
}) {
  const hero = articles[0];
  const panel = articles.slice(1, 6);
  const pool = articles.slice(6);

  // Pilihan Redaksi: API tidak punya field featured, jadi ambil dari pool
  // berikutnya dengan kategori beragam sebisa mungkin.
  const pilihan: Article[] = [];
  const seenCategories = new Set<string>();
  for (const a of pool) {
    const key = a.category_slug || a.category;
    if (!seenCategories.has(key)) {
      seenCategories.add(key);
      pilihan.push(a);
      if (pilihan.length === 3) break;
    }
  }
  for (const a of pool) {
    if (pilihan.length >= 3) break;
    if (!pilihan.includes(a)) pilihan.push(a);
  }

  const pilihanIds = new Set(pilihan.map((a) => a.id));
  const beritaList = pool.filter((a) => !pilihanIds.has(a.id));

  // Sidebar "Sorotan": API tidak menyediakan metrik popularitas/views yang
  // valid, jadi tidak ada peringkat terpopuler yang dikarang. Isinya artikel
  // terbaru yang belum dipakai di atas; artikel sedikit berarti sisa pool
  // dan pilihan dipakai ulang seperlunya.
  const sorotan: Article[] = [];
  for (const a of [...beritaList, ...pilihan]) {
    if (sorotan.length >= 5) break;
    if (!sorotan.some((s) => s.id === a.id)) sorotan.push(a);
  }

  const visibleSections = categorySections.filter((s) => s.articles.length > 0);

  return (
    <>
      <NewsTicker articles={articles.slice(0, 3)} />
      <HeroSection article={hero} latest={panel} />
      <PilihanRedaksi articles={pilihan} />
      <BeritaTerbaru articles={beritaList} sorotan={sorotan} />
      {visibleSections.map((section, i) => (
        <CategorySection
          key={section.cat.slug}
          categoryName={section.cat.name}
          categorySlug={section.cat.slug}
          articles={section.articles}
          reverse={i % 2 === 1}
        />
      ))}
      <VideoSection articles={videos} />
    </>
  );
}
