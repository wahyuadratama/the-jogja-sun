"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { fetchAdminArticleById, updateArticle, uploadCover, uploadVideoFile } from "@/lib/admin-api";
import { getCategories as getPublicCategories } from "@/lib/api";

export default function AdminBeritaEditPage() {
  const router = useRouter();
  const params = useParams();
  const id = Number(params.id);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [videoUploading, setVideoUploading] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [categories, setCategories] = useState<{ id: number; slug: string; name: string }[]>([]);
  const [form, setForm] = useState({
    title: "",
    excerpt: "",
    content: "",
    category: "",
    category_id: 0,
    cover_url: "",
    alt_text: "",
    author: "",
    status: "draft" as "draft" | "published",
    content_type: "article" as "article" | "video",
    video_source_type: "embed" as "embed" | "upload",
    video_url: "",
    video_upload_id: "",
  });

  useEffect(() => {
    if (isNaN(id)) {
      router.push("/admin/berita");
      return;
    }
    loadData();
  }, [id]);

  const loadData = async () => {
    try {
      const [article, cats] = await Promise.all([
        fetchAdminArticleById(id),
        getPublicCategories(),
      ]);
      setForm({
        title: article.title,
        excerpt: article.excerpt || "",
        content: article.content || "",
        category: article.category,
        category_id: article.category_id || 0,
        cover_url: article.cover_url || "",
        alt_text: article.alt_text || "",
        author: article.author || "",
        status: article.status,
        content_type: article.content_type || "article",
        video_source_type: article.video_source_type || "embed",
        video_url: article.video_url || "",
        video_upload_id: article.video_upload_id || "",
      });
      setCategories(cats);
    } catch {
      router.push("/admin/berita");
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      alert("Hanya file gambar yang diizinkan");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      alert("Ukuran file maksimal 2MB");
      return;
    }
    setUploading(true);
    try {
      const url = await uploadCover(file);
      setForm((f) => ({ ...f, cover_url: url, alt_text: file.name }));
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Upload gagal");
    } finally {
      setUploading(false);
    }
  };

  const handleVideoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== "video/mp4") {
      alert("Hanya file MP4 yang diizinkan");
      return;
    }
    if (file.size > 200 * 1024 * 1024) {
      alert("Ukuran file maksimal 200MB");
      return;
    }
    setVideoUploading(true);
    setVideoProgress(0);
    try {
      const uploadId = await uploadVideoFile(file, (p) => setVideoProgress(p));
      setForm((f) => ({ ...f, video_upload_id: uploadId }));
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Upload video gagal");
    } finally {
      setVideoUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      alert("Judul wajib diisi");
      return;
    }
    if (!form.category_id) {
      alert("Kategori wajib dipilih");
      return;
    }
    if (form.content_type === "video") {
      if (form.video_source_type === "embed" && !form.video_url.trim()) {
        alert("URL Video wajib diisi untuk tipe embed");
        return;
      }
      if (form.video_source_type === "upload" && !form.video_upload_id && !form.video_url) {
        // video_url might contain the path if already uploaded
        alert("File video wajib diunggah untuk tipe upload");
        return;
      }
    }
    setSaving(true);
    try {
      await updateArticle(id, form);
      router.push("/admin/berita");
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Gagal menyimpan perubahan");
      setSaving(false);
    }
  };

  const handleChange = (field: keyof typeof form, value: any) => {
    setForm((f) => ({ ...f, [field]: value }));
  };

  const handleCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const id = parseInt(e.target.value);
    const cat = categories.find((c) => c.id === id);
    if (cat) {
      setForm((f) => ({ ...f, category_id: id, category: cat.name }));
    }
  };

  if (loading) {
    return (
      <div style={{ maxWidth: "1440px", margin: "0 auto", padding: "40px 72px", textAlign: "center" }}>
        <p style={{ fontFamily: "var(--font-plus-jakarta-sans)", color: "#73695e" }}>Memuat...</p>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: "1440px", margin: "0 auto", padding: "40px 72px" }}>
      <div style={{ marginBottom: "32px" }}>
        <h1
          style={{
            fontFamily: "var(--font-playfair-display)",
            fontWeight: 700,
            fontSize: "32px",
            color: "#472b12",
            marginBottom: "8px",
          }}
        >
          Ubah Berita
        </h1>
        <p
          style={{
            fontFamily: "var(--font-plus-jakarta-sans)",
            fontSize: "15px",
            color: "#73695e",
          }}
        >
          Edit artikel "{form.title}"
        </p>
      </div>

      <form onSubmit={handleSubmit}>
        <div
          style={{
            backgroundColor: "white",
            borderRadius: "12px",
            padding: "32px",
            boxShadow: "0 4px 12px rgba(41, 26, 13, 0.05)",
            marginBottom: "24px",
          }}
        >
          {/* Content Type Selection */}
          <div style={{ marginBottom: "24px" }}>
            <label
              style={{
                display: "block",
                fontFamily: "var(--font-plus-jakarta-sans)",
                fontSize: "14px",
                fontWeight: 600,
                color: "#472b12",
                marginBottom: "8px",
              }}
            >
              Tipe Konten
            </label>
            <div style={{ display: "flex", gap: "24px" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                <input
                  type="radio"
                  name="content_type"
                  checked={form.content_type === "article"}
                  onChange={() => handleChange("content_type", "article")}
                  style={{ accentColor: "#e8590d" }}
                />
                <span style={{ fontFamily: "var(--font-plus-jakarta-sans)", fontWeight: 500 }}>Artikel Teks</span>
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                <input
                  type="radio"
                  name="content_type"
                  checked={form.content_type === "video"}
                  onChange={() => handleChange("content_type", "video")}
                  style={{ accentColor: "#e8590d" }}
                />
                <span style={{ fontFamily: "var(--font-plus-jakarta-sans)", fontWeight: 500 }}>Video</span>
              </label>
            </div>
          </div>

          {/* Video Fields */}
          {form.content_type === "video" && (
            <div style={{ marginBottom: "24px", padding: "20px", backgroundColor: "#fff9f2", borderRadius: "8px", border: "1px solid #e5e0da" }}>
              <label
                style={{
                  display: "block",
                  fontFamily: "var(--font-plus-jakarta-sans)",
                  fontSize: "14px",
                  fontWeight: 600,
                  color: "#472b12",
                  marginBottom: "12px",
                }}
              >
                Sumber Video
              </label>
              <div style={{ display: "flex", gap: "24px", marginBottom: "20px" }}>
                <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                  <input
                    type="radio"
                    name="video_source"
                    checked={form.video_source_type === "embed"}
                    onChange={() => handleChange("video_source_type", "embed")}
                    style={{ accentColor: "#e8590d" }}
                  />
                  <span style={{ fontFamily: "var(--font-plus-jakarta-sans)", fontSize: "14px" }}>YouTube Embed</span>
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                  <input
                    type="radio"
                    name="video_source"
                    checked={form.video_source_type === "upload"}
                    onChange={() => handleChange("video_source_type", "upload")}
                    style={{ accentColor: "#e8590d" }}
                  />
                  <span style={{ fontFamily: "var(--font-plus-jakarta-sans)", fontSize: "14px" }}>Upload MP4</span>
                </label>
              </div>

              {form.video_source_type === "embed" ? (
                <div>
                  <label
                    style={{
                      display: "block",
                      fontFamily: "var(--font-plus-jakarta-sans)",
                      fontSize: "13px",
                      fontWeight: 600,
                      color: "#73695e",
                      marginBottom: "6px",
                    }}
                  >
                    URL YouTube
                  </label>
                  <input
                    type="text"
                    value={form.video_url}
                    onChange={(e) => handleChange("video_url", e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    style={{
                      width: "100%",
                      padding: "10px 14px",
                      border: "1px solid #e5e0da",
                      borderRadius: "6px",
                      fontFamily: "var(--font-plus-jakarta-sans)",
                      fontSize: "14px",
                    }}
                  />
                </div>
              ) : (
                <div>
                  <label
                    style={{
                      display: "block",
                      fontFamily: "var(--font-plus-jakarta-sans)",
                      fontSize: "13px",
                      fontWeight: 600,
                      color: "#73695e",
                      marginBottom: "6px",
                    }}
                  >
                    File Video (MP4, Max 200MB)
                  </label>
                  {form.video_upload_id || (form.video_source_type === "upload" && form.video_url) ? (
                    <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "10px", backgroundColor: "#f0fdf4", borderRadius: "6px", border: "1px solid #bbf7d0" }}>
                      <span style={{ fontSize: "14px", color: "#166534", fontFamily: "var(--font-plus-jakarta-sans)" }}>✓ Video sudah terpasang</span>
                      <button
                        type="button"
                        onClick={() => { handleChange("video_upload_id", ""); handleChange("video_url", ""); }}
                        style={{ fontSize: "12px", color: "#b91c1c", background: "none", border: "none", cursor: "pointer", textDecoration: "underline" }}
                      >
                        Ganti Video
                      </button>
                    </div>
                  ) : (
                    <div>
                      <input
                        type="file"
                        accept="video/mp4"
                        onChange={handleVideoFileChange}
                        disabled={videoUploading}
                        style={{
                          width: "100%",
                          padding: "8px",
                          border: "1px solid #e5e0da",
                          borderRadius: "6px",
                          fontFamily: "var(--font-plus-jakarta-sans)",
                          fontSize: "14px",
                        }}
                      />
                      {videoUploading && (
                        <div style={{ marginTop: "10px" }}>
                          <div style={{ width: "100%", height: "8px", backgroundColor: "#e5e0da", borderRadius: "4px", overflow: "hidden" }}>
                            <div style={{ width: `${videoProgress}%`, height: "100%", backgroundColor: "#e8590d", transition: "width 0.3s ease" }} />
                          </div>
                          <p style={{ fontSize: "12px", color: "#73695e", marginTop: "4px", fontFamily: "var(--font-plus-jakarta-sans)" }}>
                            Mengunggah: {videoProgress}%
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Title */}
          <div style={{ marginBottom: "24px" }}>
            <label
              style={{
                display: "block",
                fontFamily: "var(--font-plus-jakarta-sans)",
                fontSize: "14px",
                fontWeight: 600,
                color: "#472b12",
                marginBottom: "8px",
              }}
            >
              Judul <span style={{ color: "#e8590d" }}>*</span>
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => handleChange("title", e.target.value)}
              required
              style={{
                width: "100%",
                padding: "12px 16px",
                border: "1px solid #e5e0da",
                borderRadius: "8px",
                fontFamily: "var(--font-plus-jakarta-sans)",
                fontSize: "16px",
                color: "#211c17",
                backgroundColor: "#fff9f2",
                outline: "none",
              }}
            />
          </div>

          {/* Excerpt */}
          <div style={{ marginBottom: "24px" }}>
            <label
              style={{
                display: "block",
                fontFamily: "var(--font-plus-jakarta-sans)",
                fontSize: "14px",
                fontWeight: 600,
                color: "#472b12",
                marginBottom: "8px",
              }}
            >
              Ringkasan
            </label>
            <textarea
              value={form.excerpt}
              onChange={(e) => handleChange("excerpt", e.target.value)}
              rows={3}
              style={{
                width: "100%",
                padding: "12px 16px",
                border: "1px solid #e5e0da",
                borderRadius: "8px",
                fontFamily: "var(--font-plus-jakarta-sans)",
                fontSize: "15px",
                color: "#211c17",
                backgroundColor: "#fff9f2",
                outline: "none",
                resize: "vertical",
              }}
            />
          </div>

          {/* Content */}
          <div style={{ marginBottom: "24px" }}>
            <label
              style={{
                display: "block",
                fontFamily: "var(--font-plus-jakarta-sans)",
                fontSize: "14px",
                fontWeight: 600,
                color: "#472b12",
                marginBottom: "8px",
              }}
            >
              Isi Artikel
            </label>
            <textarea
              value={form.content}
              onChange={(e) => handleChange("content", e.target.value)}
              rows={10}
              style={{
                width: "100%",
                padding: "12px 16px",
                border: "1px solid #e5e0da",
                borderRadius: "8px",
                fontFamily: "var(--font-plus-jakarta-sans)",
                fontSize: "15px",
                color: "#211c17",
                backgroundColor: "#fff9f2",
                outline: "none",
                resize: "vertical",
              }}
            />
          </div>

          {/* Category + Author */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px", marginBottom: "24px" }}>
            <div>
              <label
                style={{
                  display: "block",
                  fontFamily: "var(--font-plus-jakarta-sans)",
                  fontSize: "14px",
                  fontWeight: 600,
                  color: "#472b12",
                  marginBottom: "8px",
                }}
              >
                Kategori <span style={{ color: "#e8590d" }}>*</span>
              </label>
              <select
                value={form.category_id}
                onChange={handleCategoryChange}
                required
                style={{
                  width: "100%",
                  padding: "12px 16px",
                  border: "1px solid #e5e0da",
                  borderRadius: "8px",
                  fontFamily: "var(--font-plus-jakarta-sans)",
                  fontSize: "15px",
                  color: "#211c17",
                  backgroundColor: "#fff9f2",
                  outline: "none",
                }}
              >
                <option value="">Pilih kategori</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                style={{
                  display: "block",
                  fontFamily: "var(--font-plus-jakarta-sans)",
                  fontSize: "14px",
                  fontWeight: 600,
                  color: "#472b12",
                  marginBottom: "8px",
                }}
              >
                Penulis
              </label>
              <input
                type="text"
                value={form.author}
                onChange={(e) => handleChange("author", e.target.value)}
                style={{
                  width: "100%",
                  padding: "12px 16px",
                  border: "1px solid #e5e0da",
                  borderRadius: "8px",
                  fontFamily: "var(--font-plus-jakarta-sans)",
                  fontSize: "15px",
                  color: "#211c17",
                  backgroundColor: "#fff9f2",
                  outline: "none",
                }}
              />
            </div>
          </div>

          {/* Cover upload */}
          <div style={{ marginBottom: "24px" }}>
            <label
              style={{
                display: "block",
                fontFamily: "var(--font-plus-jakarta-sans)",
                fontSize: "14px",
                fontWeight: 600,
                color: "#472b12",
                marginBottom: "8px",
              }}
            >
              Cover {form.content_type === "video" ? " / Poster Video" : "Artikel"}
            </label>
            <div
              style={{
                border: "2px dashed #e5e0da",
                borderRadius: "8px",
                padding: "24px",
                textAlign: "center",
                backgroundColor: "#fff9f2",
              }}
            >
              {form.cover_url ? (
                <div>
                  <p style={{ fontFamily: "var(--font-plus-jakarta-sans)", color: "#73695e", marginBottom: "12px" }}>
                    Cover terpasang
                  </p>
                  <div style={{ display: "flex", alignItems: "center", gap: "12px", justifyContent: "center" }}>
                    <button
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, cover_url: "", alt_text: "" }))}
                      style={{
                        padding: "8px 16px",
                        backgroundColor: "#ffedde",
                        color: "#e8590d",
                        border: "none",
                        borderRadius: "6px",
                        fontFamily: "var(--font-plus-jakarta-sans)",
                        fontSize: "14px",
                        cursor: "pointer",
                      }}
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <input
                    type="file"
                    id="cover"
                    accept="image/jpeg,image/jpg,image/png,image/webp"
                    onChange={handleFileChange}
                    style={{ display: "none" }}
                  />
                  <label
                    htmlFor="cover"
                    style={{
                      display: "inline-block",
                      padding: "12px 24px",
                      backgroundColor: "#e8590d",
                      color: "white",
                      fontFamily: "var(--font-plus-jakarta-sans)",
                      fontSize: "14px",
                      fontWeight: 600,
                      borderRadius: "8px",
                      cursor: uploading ? "not-allowed" : "pointer",
                      opacity: uploading ? 0.7 : 1,
                    }}
                  >
                    {uploading ? "Mengunggah..." : "Pilih Gambar"}
                  </label>
                  <p style={{ fontFamily: "var(--font-plus-jakarta-sans)", fontSize: "13px", color: "#73695e", marginTop: "12px" }}>
                    JPG, PNG, WebP, maksimal 2MB
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Alt text */}
          <div style={{ marginBottom: "24px" }}>
            <label
              style={{
                display: "block",
                fontFamily: "var(--font-plus-jakarta-sans)",
                fontSize: "14px",
                fontWeight: 600,
                color: "#472b12",
                marginBottom: "8px",
              }}
            >
              Alt Text (Deskripsi Gambar)
            </label>
            <input
              type="text"
              value={form.alt_text}
              onChange={(e) => handleChange("alt_text", e.target.value)}
              style={{
                width: "100%",
                padding: "12px 16px",
                border: "1px solid #e5e0da",
                borderRadius: "8px",
                fontFamily: "var(--font-plus-jakarta-sans)",
                fontSize: "15px",
                color: "#211c17",
                backgroundColor: "#fff9f2",
                outline: "none",
              }}
            />
          </div>

          {/* Status */}
          <div style={{ marginBottom: "24px" }}>
            <label
              style={{
                display: "block",
                fontFamily: "var(--font-plus-jakarta-sans)",
                fontSize: "14px",
                fontWeight: 600,
                color: "#472b12",
                marginBottom: "8px",
              }}
            >
              Status
            </label>
            <div style={{ display: "flex", gap: "16px" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                <input
                  type="radio"
                  checked={form.status === "draft"}
                  onChange={() => handleChange("status", "draft")}
                  style={{ accentColor: "#e8590d" }}
                />
                <span style={{ fontFamily: "var(--font-plus-jakarta-sans)", color: "#211c17" }}>Draft</span>
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                <input
                  type="radio"
                  checked={form.status === "published"}
                  onChange={() => handleChange("status", "published")}
                  style={{ accentColor: "#e8590d" }}
                />
                <span style={{ fontFamily: "var(--font-plus-jakarta-sans)", color: "#211c17" }}>Terbit</span>
              </label>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Link
            href="/admin/berita"
            style={{
              padding: "12px 24px",
              backgroundColor: "white",
              color: "#e8590d",
              fontFamily: "var(--font-plus-jakarta-sans)",
              fontSize: "15px",
              fontWeight: 600,
              borderRadius: "8px",
              textDecoration: "none",
              border: "1px solid #e8590d",
            }}
          >
            Batal
          </Link>
          <button
            type="submit"
            disabled={saving || videoUploading}
            style={{
              padding: "12px 32px",
              backgroundColor: "#e8590d",
              color: "white",
              border: "none",
              borderRadius: "8px",
              fontFamily: "var(--font-plus-jakarta-sans)",
              fontSize: "15px",
              fontWeight: 600,
              cursor: (saving || videoUploading) ? "not-allowed" : "pointer",
              opacity: (saving || videoUploading) ? 0.7 : 1,
            }}
          >
            {saving ? "Menyimpan..." : "Simpan Perubahan"}
          </button>
        </div>
      </form>
    </div>
  );
}
