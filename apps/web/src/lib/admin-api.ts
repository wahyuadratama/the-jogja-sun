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

export function getCurrentRole(): "editor" | "admin" | null {
  const token = getToken();
  if (!token) return null;
  try {
    const payload = token.split(".")[1];
    const decoded = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    return decoded.role === "admin" || decoded.role === "editor" ? decoded.role : null;
  } catch {
    return null;
  }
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
  const url = status ? `/api/admin/articles?status=${status}&limit=100` : "/api/admin/articles?limit=100";
  const res = await apiFetch(url);
  if (!res.ok) throw new Error("Gagal memuat artikel");
  const data = await res.json();
  // Kontrak Tahap 2A+: envelope { data, pagination }
  return Array.isArray(data) ? data : data.data ?? [];
}

export async function fetchAdminStats(): Promise<AdminStats> {
  const res = await apiFetch("/api/admin/stats");
  if (!res.ok) throw new Error("Gagal memuat statistik");
  return res.json();
}

export interface AdminStats {
  by_status: { status: string; count: number }[];
  by_content_type: { content_type: string; count: number }[];
  by_category: { id: number; slug: string; name: string; count: number }[];
  video_storage: {
    used_bytes: number;
    quota_bytes: number;
    available_bytes: number;
    assets_by_status: { status: string; count: number; bytes: number }[];
  };
}

export interface AdminUser {
  id: number;
  name: string;
  display_name?: string | null;
  email: string;
  role: "editor" | "admin";
  is_active: boolean;
  last_login_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export async function fetchAdminUsers(): Promise<AdminUser[]> {
  const res = await apiFetch("/api/admin/users");
  if (!res.ok) {
    const d = await res.json().catch(() => ({}));
    throw new Error(d.error ?? "Gagal memuat pengguna");
  }
  return res.json();
}

export async function createAdminUser(data: {
  email: string;
  password: string;
  role: "editor" | "admin";
  display_name?: string;
}): Promise<{ id: number }> {
  const res = await apiFetch("/api/admin/users", {
    method: "POST",
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const d = await res.json().catch(() => ({}));
    throw new Error(d.error ?? "Gagal membuat pengguna");
  }
  return res.json();
}

export async function updateAdminUser(
  id: number,
  data: Partial<{ display_name: string; role: "editor" | "admin"; is_active: boolean; password: string }>,
): Promise<void> {
  const res = await apiFetch(`/api/admin/users/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const d = await res.json().catch(() => ({}));
    throw new Error(d.error ?? "Gagal mengubah pengguna");
  }
}

export async function deleteAdminUser(id: number): Promise<void> {
  const res = await apiFetch(`/api/admin/users/${id}`, { method: "DELETE" });
  if (!res.ok) {
    const d = await res.json().catch(() => ({}));
    throw new Error(d.error ?? "Gagal menonaktifkan pengguna");
  }
}

export interface AdminCategory {
  id: number;
  slug: string;
  name: string;
  sort_order: number;
  is_active: boolean | number;
}

export async function fetchAdminCategories(): Promise<AdminCategory[]> {
  const res = await apiFetch("/api/admin/categories");
  if (!res.ok) {
    const d = await res.json().catch(() => ({}));
    throw new Error(d.error ?? "Gagal memuat kategori");
  }
  return res.json();
}

export async function createAdminCategory(data: {
  name: string;
  slug: string;
  sort_order?: number;
  is_active?: boolean;
}): Promise<{ id: number; slug: string }> {
  const res = await apiFetch("/api/admin/categories", {
    method: "POST",
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const d = await res.json().catch(() => ({}));
    throw new Error(d.error ?? "Gagal membuat kategori");
  }
  return res.json();
}

export async function updateAdminCategory(
  id: number,
  data: Partial<{ name: string; slug: string; sort_order: number; is_active: boolean }>,
): Promise<void> {
  const res = await apiFetch(`/api/admin/categories/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const d = await res.json().catch(() => ({}));
    throw new Error(d.error ?? "Gagal mengubah kategori");
  }
}

export async function deleteAdminCategory(id: number): Promise<{ mode?: string }> {
  const res = await apiFetch(`/api/admin/categories/${id}`, { method: "DELETE" });
  if (!res.ok) {
    const d = await res.json().catch(() => ({}));
    throw new Error(d.error ?? "Gagal menghapus kategori");
  }
  return res.json().catch(() => ({}));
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
    if (typeof window !== "undefined") window.location.href = "/admin/login";
    throw new Error("Sesi habis");
  }
  if (!res.ok) {
    const d = await res.json();
    throw new Error(d.error ?? "Upload gagal");
  }
  const data = await res.json();
  return data.url;
}

export interface VideoUploadSession {
  upload_id: string;
  total_chunks: number;
  chunk_size: number;
}

export async function initVideoUpload(data: {
  filename: string;
  mime_type: string;
  size_bytes: number;
  chunk_size?: number;
}): Promise<VideoUploadSession> {
  const res = await apiFetch("/api/admin/video-uploads", {
    method: "POST",
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const d = await res.json();
    throw new Error(d.error ?? "Gagal memulai upload video");
  }
  return res.json();
}

export async function uploadVideoChunk(
  uploadId: string,
  index: number,
  chunk: Blob,
  sha256: string
): Promise<void> {
  const token = getToken();
  const res = await fetch(`${API_URL}/api/admin/video-uploads/${uploadId}/chunks/${index}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/octet-stream",
      "X-Chunk-SHA256": sha256,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: chunk,
  });
  if (!res.ok) {
    const d = await res.json();
    throw new Error(d.error ?? `Gagal mengunggah chunk ${index}`);
  }
}

export async function completeVideoUpload(uploadId: string): Promise<any> {
  const res = await apiFetch(`/api/admin/video-uploads/${uploadId}/complete`, {
    method: "POST",
  });
  if (!res.ok) {
    const d = await res.json();
    throw new Error(d.error ?? "Gagal finalisasi upload video");
  }
  return res.json();
}

async function calculateSHA256(blob: Blob): Promise<string> {
  const arrayBuffer = await blob.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest("SHA-256", arrayBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function uploadVideoFile(
  file: File,
  onProgress?: (percent: number) => void
): Promise<string> {
  const session = await initVideoUpload({
    filename: file.name,
    mime_type: file.type || "video/mp4",
    size_bytes: file.size,
  });

  const { upload_id, total_chunks, chunk_size } = session;

  for (let i = 0; i < total_chunks; i++) {
    const start = i * chunk_size;
    const end = Math.min(start + chunk_size, file.size);
    const chunk = file.slice(start, end);
    const sha256 = await calculateSHA256(chunk);

    await uploadVideoChunk(upload_id, i, chunk, sha256);
    if (onProgress) {
      onProgress(Math.round(((i + 1) / total_chunks) * 100));
    }
  }

  const result = await completeVideoUpload(upload_id);
  return upload_id;
}

export interface AdminArticle {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: string;
  category_id?: number;
  cover_url: string;
  alt_text: string;
  author: string;
  author_id?: number;
  published_at: string;
  status: "draft" | "published";
  updated_at: string;
  content_type: "article" | "video";
  video_source_type?: "embed" | "upload";
  video_url?: string;
  video_upload_id?: string;
  video_provider?: string;
  video_external_id?: string;
}
