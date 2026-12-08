"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { fetchAdminArticleById, updateArticle, uploadCover } from "@/lib/admin-api";
import { getCategories as getPublicCategories } from "@/lib/api";

export default function AdminBeritaEditPage() {
  const router = useRouter();
  const params = useParams();
  const id = Number(params.id);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [categories, setCategories] = useState<{ id: number; slug: string; name: string }[]>([]);
  const [form, setForm] = useState({
    title: "",
    excerpt: "",
    content: "",
    category: "",
    cover_url: "",
    alt_text: "",
    author: "",
    status: "draft" as "draft" | "published",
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
        cover_url: article.cover_url || "",
        alt_text: article.alt_text || "",
        author: article.author || "",
        status: article.status,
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      alert("Judul wajib diisi");
      return;
    }
    if (!form.category) {
      alert("Kategori wajib dipilih");
      return;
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

  const handleChange = (field: keyof typeof form, value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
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
                value={form.category}
                onChange={(e) => handleChange("category", e.target.value)}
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
                  <option key={cat.id} value={cat.name}>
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
              Cover Artikel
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
            disabled={saving}
            style={{
              padding: "12px 32px",
              backgroundColor: "#e8590d",
              color: "white",
              border: "none",
              borderRadius: "8px",
              fontFamily: "var(--font-plus-jakarta-sans)",
              fontSize: "15px",
              fontWeight: 600,
              cursor: saving ? "not-allowed" : "pointer",
              opacity: saving ? 0.7 : 1,
            }}
          >
            {saving ? "Menyimpan..." : "Simpan Perubahan"}
          </button>
        </div>
      </form>
    </div>
  );
}
