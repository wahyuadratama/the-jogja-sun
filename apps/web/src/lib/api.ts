const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

// Halaman publik TIDAK PERNAH memakai data contoh/seed. Bila API gagal,
// pemanggil menerima keadaan error yang jujur (lihat flag `error`).

export interface ArticleVideo {
  source_type: "embed" | "upload";
  provider: string | null;
  external_id: string | null;
  embed_url: string | null;
  stream_url: string | null;
}

export interface Article {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  content?: string;
  category: string;
  category_slug?: string;
  cover_url: string;
  alt_text: string;
  author: string;
  author_id?: number | null;
  published_at: string;
  content_type?: "article" | "video";
  video?: ArticleVideo | null;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

export interface GetArticlesOptions {
  category?: string;
  q?: string;
  content_type?: "article" | "video";
  page?: number;
  limit?: number;
}

export interface GetArticlesResult {
  articles: Article[];
  pagination: Pagination;
  /** true bila API gagal dimuat dan tidak ada data yang dikembalikan. */
  error?: boolean;
}

export interface Category {
  id: number;
  slug: string;
  name: string;
  article_count?: number;
}

interface RawCategory {
  id?: number;
  name?: string | null;
  slug?: string | null;
}

interface RawArticle {
  id: number;
  slug: string;
  title: string;
  excerpt?: string | null;
  content?: string | null;
  category?: RawCategory | string | null;
  category_id?: number | null;
  category_name?: string | null;
  category_slug?: string | null;
  cover_url?: string | null;
  alt_text?: string | null;
  author?: string | null;
  author_id?: number | null;
  published_at?: string | null;
  content_type?: string | null;
  video?: {
    source_type?: string | null;
    provider?: string | null;
    external_id?: string | null;
    embed_url?: string | null;
    stream_url?: string | null;
  } | null;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

// Cover/stream_url dari API berupa path relatif (mis. "/uploads/...").
// Ubah menjadi URL absolut agar bisa dimuat browser dari origin web,
// kecuali aset lokal web sendiri ("/images/...") yang dibiarkan relatif.
function absolutize(path: string | null | undefined): string {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  if (path.startsWith("/images/")) return path;
  return `${API_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}

function normalizeArticle(raw: RawArticle): Article {
  const categoryName =
    typeof raw.category === "object" && raw.category !== null
      ? raw.category.name ?? ""
      : typeof raw.category === "string"
        ? raw.category
        : raw.category_name ?? "";

  const categorySlug =
    (typeof raw.category === "object" && raw.category !== null ? raw.category.slug : undefined) ??
    raw.category_slug ??
    (categoryName ? slugify(categoryName) : undefined);

  let video: ArticleVideo | null = null;
  if (raw.video) {
    video = {
      source_type: raw.video.source_type === "upload" ? "upload" : "embed",
      provider: raw.video.provider ?? null,
      external_id: raw.video.external_id ?? null,
      embed_url: raw.video.embed_url ? absolutize(raw.video.embed_url) : null,
      stream_url: raw.video.stream_url ? absolutize(raw.video.stream_url) : null,
    };
  }

  return {
    id: raw.id,
    slug: raw.slug,
    title: raw.title,
    excerpt: raw.excerpt ?? "",
    content: raw.content ?? undefined,
    category: categoryName,
    category_slug: categorySlug ?? undefined,
    cover_url: absolutize(raw.cover_url),
    alt_text: raw.alt_text ?? "",
    author: raw.author ?? "",
    author_id: raw.author_id ?? null,
    published_at: raw.published_at ?? "",
    content_type: raw.content_type === "video" ? "video" : "article",
    video,
  };
}

export async function getArticles(
  categoryOrOptions?: string | GetArticlesOptions,
): Promise<GetArticlesResult> {
  const options: GetArticlesOptions =
    typeof categoryOrOptions === "string"
      ? { category: categoryOrOptions }
      : categoryOrOptions ?? {};

  const page = options.page ?? 1;
  const limit = options.limit ?? 20;

  try {
    const params = new URLSearchParams();
    if (options.category) params.set("category", options.category);
    if (options.q) params.set("q", options.q);
    if (options.content_type) params.set("content_type", options.content_type);
    params.set("page", String(page));
    params.set("limit", String(limit));

    const res = await fetch(`${API_URL}/api/articles?${params.toString()}`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) throw new Error(`API error ${res.status}`);
    const data = await res.json();

    // Kontrak Tahap 2A+: envelope { data, pagination }.
    // Array langsung hanya diterima sebagai kompatibilitas mundur.
    const rows: RawArticle[] = Array.isArray(data) ? data : data.data ?? [];
    const pagination: Pagination = Array.isArray(data)
      ? { page, limit, total: rows.length, total_pages: Math.ceil(rows.length / limit) || 1 }
      : data.pagination ?? { page, limit, total: rows.length, total_pages: 1 };

    return { articles: rows.map(normalizeArticle), pagination };
  } catch (error) {
    console.error("API artikel tidak tersedia:", error);
    return {
      articles: [],
      pagination: { page, limit, total: 0, total_pages: 0 },
      error: true,
    };
  }
}

export interface GetArticleBySlugResult {
  article: Article | null;
  /** true bila API gagal (bukan 404). Halaman publik menampilkan gangguan, bukan artikel pengganti. */
  error?: boolean;
}

export async function getArticleBySlugResult(slug: string): Promise<GetArticleBySlugResult> {
  try {
    const res = await fetch(`${API_URL}/api/articles/${encodeURIComponent(slug)}`, {
      next: { revalidate: 60 },
    });
    if (res.status === 404) return { article: null };
    if (!res.ok) throw new Error(`API error ${res.status}`);
    const data = (await res.json()) as RawArticle;
    return { article: normalizeArticle(data) };
  } catch (error) {
    console.error("API artikel tidak tersedia:", error);
    return { article: null, error: true };
  }
}

export interface GetCategoriesResult {
  categories: Category[];
  error?: boolean;
}

export async function getCategoriesResult(): Promise<GetCategoriesResult> {
  try {
    const res = await fetch(`${API_URL}/api/categories`, { next: { revalidate: 3600 } });
    if (!res.ok) throw new Error(`API error ${res.status}`);
    const data = await res.json();
    const rows = Array.isArray(data) ? data : data.data ?? [];
    return {
      categories: rows.map((row: { id: number; slug: string; name: string; article_count?: number }) => ({
        id: row.id,
        slug: row.slug,
        name: row.name,
        article_count: row.article_count,
      })),
    };
  } catch (error) {
    console.error("API kategori tidak tersedia:", error);
    return { categories: [], error: true };
  }
}

export async function getCategories(): Promise<Category[]> {
  return (await getCategoriesResult()).categories;
}

export interface HomepageNavState {
  categories: Category[];
  /** Slug kategori yang seksi homepage-nya terisi (punya artikel published). */
  visibleCategorySlugs: string[];
  hasPublishedVideo: boolean;
}

// Keadaan navigasi untuk navbar/footer: menu kategori mengarah ke anchor
// seksi homepage hanya bila seksi itu benar-benar tampil. Ulang/cek ringan
// (limit 1) per kategori; fetch yang sama memakai cache Next.
export async function getHomepageNavState(): Promise<HomepageNavState> {
  const { categories, error } = await getCategoriesResult();
  if (error || categories.length === 0) {
    return { categories, visibleCategorySlugs: [], hasPublishedVideo: false };
  }
  const [visible, videos] = await Promise.all([
    Promise.all(
      categories.map(async (cat) => {
        const res = await getArticles({ category: cat.slug, limit: 1 });
        return !res.error && res.articles.length > 0 ? cat.slug : null;
      }),
    ),
    getArticles({ content_type: "video", limit: 1 }),
  ]);
  return {
    categories,
    visibleCategorySlugs: visible.filter((s): s is string => s !== null),
    hasPublishedVideo: !videos.error && videos.articles.length > 0,
  };
}
