import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { getArticleBySlug, slugify } from "@/lib/api";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);
  if (!article) return { title: "Artikel tidak ditemukan — The Jogja Sun" };
  return {
    title: `${article.title} — The Jogja Sun`,
    description: article.excerpt,
  };
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default async function ArtikelDetailPage({ params }: Props) {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);
  if (!article) notFound();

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
          <span style={{ color: "#e5e0da" }}>|</span>
          <span
            className="text-sm"
            style={{ color: "#73695e", fontFamily: "var(--font-plus-jakarta-sans)" }}
          >
            {article.category}
          </span>
        </div>
      </div>

      {/* Konten artikel */}
      <article
        style={{ maxWidth: "800px", margin: "0 auto", padding: "48px 24px 80px" }}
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
          className="flex items-center gap-3 mb-6 text-sm"
          style={{ color: "#73695e", fontFamily: "var(--font-plus-jakarta-sans)" }}
        >
          <span>Oleh <strong style={{ color: "#472b12" }}>{article.author}</strong></span>
          <span>•</span>
          <time dateTime={article.published_at}>{formatDate(article.published_at)}</time>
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
              poster={article.cover_url || undefined}
            >
              <source src={article.video.stream_url} type="video/mp4" />
              Browser Anda tidak mendukung pemutar video.
            </video>
          </div>
        ) : article.cover_url ? (
          <div
            className="relative w-full rounded-xl overflow-hidden mb-8"
            style={{ aspectRatio: "16/9" }}
          >
            <Image
              src={article.cover_url}
              alt={article.alt_text}
              fill
              className="object-cover"
              priority
            />
          </div>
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
    </main>
  );
}
