import Link from "next/link";
import UtilityBar from "@/components/UtilityBar";
import Masthead from "@/components/Masthead";
import Navbar from "@/components/Navbar";
import NewsTicker from "@/components/NewsTicker";
import HeroSection from "@/components/HeroSection";
import NewsGrid from "@/components/NewsGrid";
import Footer from "@/components/Footer";
import { getArticles } from "@/lib/api";

interface Props {
  searchParams: Promise<{ q?: string; page?: string; type?: string }>;
}

export default async function HomePage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = sp.q?.trim() ?? "";
  const type = sp.type === "video" ? "video" : undefined;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const limit = 12;
  const isFiltered = Boolean(q) || Boolean(type);

  const { articles, pagination, fromFallback } = await getArticles({
    q: q.length >= 2 ? q : undefined,
    content_type: type,
    page,
    limit,
  });

  const showHero = !isFiltered && page === 1;
  const hero = showHero ? articles[0] : undefined;
  const gridArticles = showHero ? articles.slice(1) : articles;

  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    if (q.length >= 2) params.set("q", q);
    if (type) params.set("type", type);
    params.set("page", String(p));
    return `/?${params.toString()}`;
  };

  const gridTitle = q
    ? `Hasil pencarian "${q}"`
    : type === "video"
      ? "Video"
      : "Berita Terbaru";

  return (
    <main style={{ backgroundColor: "#fff9f2", minHeight: "100vh" }}>
      <UtilityBar />
      <Masthead />
      <Navbar />
      <NewsTicker />
      {hero && <HeroSection article={hero} />}

      {fromFallback && (
        <section
          className="w-full"
          style={{ maxWidth: "1440px", margin: "0 auto", paddingLeft: "72px", paddingRight: "72px", paddingTop: "16px" }}
        >
          <p
            className="text-sm px-4 py-3 rounded-lg"
            role="status"
            style={{ backgroundColor: "#fff3cd", color: "#664d03", border: "1px solid #ffecb5" }}
          >
            Mode pengembangan: API tidak tersedia, menampilkan data contoh.
          </p>
        </section>
      )}

      {q && q.length < 2 ? (
        <section
          className="w-full pb-12"
          style={{ maxWidth: "1440px", margin: "0 auto", paddingLeft: "72px", paddingRight: "72px" }}
        >
          <p className="text-sm" style={{ color: "#73695e", fontFamily: "var(--font-plus-jakarta-sans)" }}>
            Kata pencarian minimal 2 karakter.
          </p>
        </section>
      ) : articles.length === 0 ? (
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
            {gridTitle}
          </h2>
          <p className="text-sm" style={{ color: "#73695e", fontFamily: "var(--font-plus-jakarta-sans)" }}>
            Belum ada berita untuk ditampilkan.
          </p>
        </section>
      ) : (
        <NewsGrid articles={gridArticles} title={gridTitle} />
      )}

      {pagination.total_pages > 1 && (
        <nav
          className="flex items-center justify-center gap-4 pb-12"
          aria-label="Navigasi halaman"
          style={{ fontFamily: "var(--font-plus-jakarta-sans)" }}
        >
          {pagination.page > 1 ? (
            <Link
              href={pageHref(pagination.page - 1)}
              className="text-sm font-bold px-4 py-2 rounded-lg border"
              style={{ color: "#e8590d", borderColor: "#e8590d", backgroundColor: "white" }}
            >
              ← Sebelumnya
            </Link>
          ) : (
            <span className="text-sm px-4 py-2 rounded-lg border" style={{ color: "#b8a894", borderColor: "#e5e0da" }}>
              ← Sebelumnya
            </span>
          )}
          <span className="text-sm" style={{ color: "#73695e" }}>
            Halaman {pagination.page} dari {pagination.total_pages}
          </span>
          {pagination.page < pagination.total_pages ? (
            <Link
              href={pageHref(pagination.page + 1)}
              className="text-sm font-bold px-4 py-2 rounded-lg border"
              style={{ color: "#e8590d", borderColor: "#e8590d", backgroundColor: "white" }}
            >
              Berikutnya →
            </Link>
          ) : (
            <span className="text-sm px-4 py-2 rounded-lg border" style={{ color: "#b8a894", borderColor: "#e5e0da" }}>
              Berikutnya →
            </span>
          )}
        </nav>
      )}

      <Footer />
    </main>
  );
}
