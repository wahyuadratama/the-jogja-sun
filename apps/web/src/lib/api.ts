import { seedArticles, Article } from "@/data/seed-articles";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export async function getArticles(category?: string): Promise<{ articles: Article[]; fromFallback: boolean }> {
  try {
    const url = category
      ? `${API_URL}/api/articles?category=${encodeURIComponent(category)}`
      : `${API_URL}/api/articles`;
    const res = await fetch(url, { next: { revalidate: 60 } });
    if (!res.ok) throw new Error(`API error ${res.status}`);
    const data = await res.json();
    return { articles: data, fromFallback: false };
  } catch {
    const fallback = category
      ? seedArticles.filter((a) => a.category.toLowerCase() === category.toLowerCase())
      : seedArticles;
    return { articles: fallback, fromFallback: true };
  }
}

export async function getArticleBySlug(slug: string): Promise<Article | null> {
  try {
    const res = await fetch(`${API_URL}/api/articles/${slug}`, { next: { revalidate: 60 } });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`API error ${res.status}`);
    return await res.json();
  } catch {
    return seedArticles.find((a) => a.slug === slug) ?? null;
  }
}

export async function getCategories(): Promise<{ id: number; slug: string; name: string }[]> {
  try {
    const res = await fetch(`${API_URL}/api/categories`, { next: { revalidate: 3600 } });
    if (!res.ok) throw new Error(`API error ${res.status}`);
    return await res.json();
  } catch {
    return [
      { id: 1, slug: "budaya", name: "Budaya" },
      { id: 2, slug: "wisata", name: "Wisata" },
      { id: 3, slug: "pendidikan", name: "Pendidikan" },
      { id: 4, slug: "umum", name: "Umum" },
      { id: 5, slug: "video", name: "Video" },
    ];
  }
}
