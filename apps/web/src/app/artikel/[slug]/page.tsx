import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import UtilityBar from "@/components/UtilityBar";
import Masthead from "@/components/Masthead";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import NewsGrid from "@/components/NewsGrid";
import { getArticleBySlugResult, getArticles, getHomepageNavState, slugify } from "@/lib/api";
import ErrorState from "@/components/ErrorState";
import { resolveCover } from "@/lib/cover";
import { formatTanggalWaktu } from "@/lib/format";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { article } = await getArticleBySlugResult(slug);
  if (!article) return { title: "Artikel tidak ditemukan — The Jogja Sun" };
  return {
    title: `${article.title} — The Jogja Sun`,
    description: article.excerpt,
  };
}

export default async function ArtikelDetailPage({ params }: Props) {
  const { slug } = await params;
  const [{ article, error }, navState] = await Promise.all([
    getArticleBySlugResult(slug),
    getHomepageNavState(),
  ]);

  // API gagal dibedakan dari artikel benar-benar tidak ada (404).
  if (error) {
    return (
      <main style={{ backgroundColor: "#fff9f2", minHeight: "100vh" }}>
        <UtilityBar />
        <Masthead />
        <Navbar
          categories={navState.categories}
          visibleCategorySlugs={navState.visibleCategorySlugs}
          videoSectionVisible={navState.hasPublishedVideo}
        />
        <ErrorState
          title="Artikel tidak dapat dimuat"
          message="Maaf, terjadi gangguan saat memuat artikel ini. Silakan coba lagi sebentar lagi."
        />
        <Footer />
      </main>
    );
  }
  if (!article) notFound();
  const cover = resolveCover(article);

  const relatedCategorySlug = article.category_slug ?? slugify(article.category);
  const { articles: relatedCandidates } = await getArticles({
    category: relatedCategorySlug,
    limit: 4,
  });
  const related = relatedCandidates.filter((a) => a.slug !== article.slug).slice(0, 3);

  return (
    <main style={{ backgroundColor: "#fff9f2", minHeight: "100vh" }}>
      <UtilityBar />
      <Masthead />
      <Navbar
        categories={navState.categories}
        visibleCategorySlugs={navState.visibleCategorySlugs}
        videoSectionVisible={navState.hasPublishedVideo}
      />

      {/* Konten artikel */}
      <article
        style={{ maxWidth: "800px", margin: "0 auto", padding: "40px clamp(16px, 4vw, 24px) 56px" }}
      >
        {/* Kategori badge */}
        <Link
          href={`/kategori/${article.category_slug ?? slugify(article.category)}`}
          className="inline-block text-xs font-bold px-3 py-1 rounded mb-4 text-white"
          style={{ backgroundColor: "#e8590d", fontFamily: "var(--font-plus-jakarta-sans)" }}
        >
          {article.category.toUpperCase()}
        </Link>
        {article.content_type === "video" && (
          <span
            className="inline-block text-xs font-bold px-3 py-1 rounded mb-4 ml-2 text-white"
            style={{ backgroundColor: "#472b12", fontFamily: "var(--font-plus-jakarta-sans)" }}
          >
            VIDEO
          </span>
        )}

        {/* Judul */}
        <h1
          className="leading-tight mb-4"
          style={{
            fontFamily: "var(--font-playfair-display)",
            fontWeight: 700,
            fontSize: "clamp(28px, 4vw, 44px)",
            color: "#472b12",
          }}
        >
          {article.title}
        </h1>

        {/* Meta: penulis + tanggal */}
        <div
          className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-6 text-sm"
          style={{ color: "#73695e", fontFamily: "var(--font-plus-jakarta-sans)" }}
        >
          <span>Oleh <strong style={{ color: "#472b12" }}>{article.author}</strong></span>
          <span>•</span>
          <time dateTime={article.published_at}>{formatTanggalWaktu(article.published_at)}</time>
        </div>

        {/* Video (embed YouTube / upload MP4) atau gambar utama */}
        {article.content_type === "video" && article.video?.source_type === "embed" && article.video.embed_url ? (
          <div
            className="relative w-full rounded-xl overflow-hidden mb-8"
            style={{ aspectRatio: "16/9", backgroundColor: "#000" }}
          >
            <iframe
              src={article.video.embed_url}
              title={article.title}
              className="absolute inset-0 h-full w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              loading="lazy"
            />
          </div>
        ) : article.content_type === "video" && article.video?.source_type === "upload" && article.video.stream_url ? (
          <div className="relative w-full rounded-xl overflow-hidden mb-8" style={{ aspectRatio: "16/9", backgroundColor: "#000" }}>
            <video
              className="absolute inset-0 h-full w-full"
              controls
              preload="metadata"
              poster={cover?.src || undefined}
            >
              <source src={article.video.stream_url} type="video/mp4" />
              Browser Anda tidak mendukung pemutar video.
            </video>
          </div>
        ) : cover ? (
          <>
            <div
              className="relative w-full rounded-xl overflow-hidden mb-8"
              style={{ aspectRatio: "16/9" }}
            >
              <Image
                src={cover.src}
                alt={cover.alt}
                fill
                sizes="(min-width: 800px) 800px, 100vw"
                className="object-cover"
                priority
              />
            </div>
            {cover.isTemp && cover.credit && (
              <p
                className="-mt-5 mb-8 text-right text-[11px]"
                style={{ color: "#73695e", fontFamily: "var(--font-plus-jakarta-sans)" }}
              >
                {cover.credit}
              </p>
            )}
          </>
        ) : null}

        {/* Isi artikel */}
        {article.content ? (
          <div
            className="prose-article"
            style={{
              fontFamily: "var(--font-plus-jakarta-sans)",
              fontSize: "17px",
              lineHeight: "1.8",
              color: "#211c17",
            }}
            dangerouslySetInnerHTML={{ __html: article.content }}
          />
        ) : (
          <p
            style={{
              fontFamily: "var(--font-plus-jakarta-sans)",
              fontSize: "17px",
              lineHeight: "1.8",
              color: "#211c17",
            }}
          >
            {article.excerpt}
          </p>
        )}

        {/* Divider + penulis */}
        <div
          className="mt-10 pt-6 flex items-center gap-3"
          style={{ borderTop: "1px solid #e5e0da" }}
        >
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold"
            style={{ backgroundColor: "#e8590d", fontFamily: "var(--font-plus-jakarta-sans)" }}
          >
            {(article.author || "?").charAt(0).toUpperCase()}
          </div>
          <div>
            <p
              className="text-sm font-bold"
              style={{ color: "#472b12", fontFamily: "var(--font-plus-jakarta-sans)" }}
            >
              {article.author}
            </p>
            <p
              className="text-xs"
              style={{ color: "#73695e", fontFamily: "var(--font-plus-jakarta-sans)" }}
            >
              Jurnalis The Jogja Sun
            </p>
          </div>
        </div>
      </article>

      {related.length > 0 && <NewsGrid articles={related} title="Artikel Lainnya" />}

      <Footer />
    </main>
  );
}
