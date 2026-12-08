const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
const TOKEN_KEY = "jogja-sun-admin-token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function saveToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

async function apiFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers ?? {}),
    },
  });
  if (res.status === 401) {
    clearToken();
    if (typeof window !== "undefined") window.location.href = "/admin/login";
  }
  return res;
}

export async function adminLogin(email: string, password: string): Promise<{ token: string; name: string; email: string }> {
  const res = await fetch(`${API_URL}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.error ?? "Login gagal");
  }
  return res.json();
}

export async function fetchAdminArticles(status?: string): Promise<AdminArticle[]> {
  const url = status ? `/api/admin/articles?status=${status}` : "/api/admin/articles";
  const res = await apiFetch(url);
  if (!res.ok) throw new Error("Gagal memuat artikel");
  return res.json();
}

export async function fetchAdminArticleById(id: number): Promise<AdminArticle> {
  const res = await apiFetch(`/api/admin/articles/${id}`);
  if (!res.ok) throw new Error("Artikel tidak ditemukan");
  return res.json();
}

export async function createArticle(data: Partial<AdminArticle>): Promise<{ id: number; slug: string }> {
  const res = await apiFetch("/api/admin/articles", {
    method: "POST",
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const d = await res.json();
    throw new Error(d.error ?? "Gagal membuat artikel");
  }
  return res.json();
}

export async function updateArticle(id: number, data: Partial<AdminArticle>): Promise<void> {
  const res = await apiFetch(`/api/admin/articles/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const d = await res.json();
    throw new Error(d.error ?? "Gagal mengubah artikel");
  }
}

export async function deleteArticle(id: number): Promise<void> {
  const res = await apiFetch(`/api/admin/articles/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error("Gagal menghapus artikel");
}

export async function uploadCover(file: File): Promise<string> {
  const token = getToken();
  const form = new FormData();
  form.append("cover", file);
  const res = await fetch(`${API_URL}/api/admin/upload`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  if (res.status === 401) {
    clearToken();
    window.location.href = "/admin/login";
    throw new Error("Sesi habis");
  }
  if (!res.ok) {
    const d = await res.json();
    throw new Error(d.error ?? "Upload gagal");
  }
  const data = await res.json();
  return data.url;
}

export interface AdminArticle {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: string;
  cover_url: string;
  alt_text: string;
  author: string;
  published_at: string;
  status: "draft" | "published";
  updated_at: string;
}
