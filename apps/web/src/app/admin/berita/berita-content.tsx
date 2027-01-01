"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchAdminArticles, deleteArticle, AdminArticle } from "@/lib/admin-api";

export default function AdminBeritaContent() {
  const [articles, setArticles] = useState<AdminArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");

  useEffect(() => {
    loadArticles();
  }, [filter]);

  const loadArticles = async () => {
    try {
      const status = filter === "all" ? undefined : filter;
      const data = await fetchAdminArticles(status);
      setArticles(data);
    } catch (err) {
      console.error("Gagal memuat artikel:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number, title: string) => {
    if (!confirm(`Hapus artikel "${title}"?`)) return;
    try {
      await deleteArticle(id);
      setArticles(articles.filter((a) => a.id !== id));
    } catch (err) {
      alert("Gagal menghapus artikel");
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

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
          Kelola Berita
        </h1>
        <p
          style={{
            fontFamily: "var(--font-plus-jakarta-sans)",
            fontSize: "15px",
            color: "#73695e",
          }}
        >
          {articles.length} artikel ditemukan
        </p>
      </div>

      {/* Filter + actions */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px" }}>
        <div style={{ display: "flex", gap: "12px" }}>
          <button
            onClick={() => setFilter("all")}
            style={{
              padding: "8px 16px",
              backgroundColor: filter === "all" ? "#e8590d" : "white",
              color: filter === "all" ? "white" : "#211c17",
              border: "1px solid #e5e0da",
              borderRadius: "6px",
              fontFamily: "var(--font-plus-jakarta-sans)",
              fontSize: "14px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Semua
          </button>
          <button
            onClick={() => setFilter("draft")}
            style={{
              padding: "8px 16px",
              backgroundColor: filter === "draft" ? "#e8590d" : "white",
              color: filter === "draft" ? "white" : "#211c17",
              border: "1px solid #e5e0da",
              borderRadius: "6px",
              fontFamily: "var(--font-plus-jakarta-sans)",
              fontSize: "14px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Draft
          </button>
          <button
            onClick={() => setFilter("published")}
            style={{
              padding: "8px 16px",
              backgroundColor: filter === "published" ? "#e8590d" : "white",
              color: filter === "published" ? "white" : "#211c17",
              border: "1px solid #e5e0da",
              borderRadius: "6px",
              fontFamily: "var(--font-plus-jakarta-sans)",
              fontSize: "14px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Terbit
          </button>
        </div>
        <Link
          href="/admin/berita/baru"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            padding: "10px 18px",
            backgroundColor: "#e8590d",
            color: "white",
            fontFamily: "var(--font-plus-jakarta-sans)",
            fontSize: "14px",
            fontWeight: 600,
            borderRadius: "8px",
            textDecoration: "none",
          }}
        >
          <span>+</span> Tulis Berita
        </Link>
      </div>

      {/* Table */}
      <div
        style={{
          backgroundColor: "white",
          borderRadius: "12px",
          overflow: "hidden",
          boxShadow: "0 4px 12px rgba(41, 26, 13, 0.05)",
        }}
      >
        {loading ? (
          <div style={{ padding: "40px", textAlign: "center" }}>
            <p style={{ fontFamily: "var(--font-plus-jakarta-sans)", color: "#73695e" }}>Memuat...</p>
          </div>
        ) : articles.length === 0 ? (
          <div style={{ padding: "40px", textAlign: "center" }}>
            <p style={{ fontFamily: "var(--font-plus-jakarta-sans)", color: "#73695e" }}>
              Tidak ada artikel {filter !== "all" ? `dengan status ${filter}` : ""}.
            </p>
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ backgroundColor: "#fff9f2" }}>
                  <th
                    style={{
                      textAlign: "left",
                      padding: "16px 20px",
                      fontFamily: "var(--font-plus-jakarta-sans)",
                      fontSize: "13px",
                      fontWeight: 600,
                      color: "#73695e",
                      borderBottom: "1px solid #f0ebe5",
                    }}
                  >
                    Judul
                  </th>
                  <th
                    style={{
                      textAlign: "left",
                      padding: "16px 20px",
                      fontFamily: "var(--font-plus-jakarta-sans)",
                      fontSize: "13px",
                      fontWeight: 600,
                      color: "#73695e",
                      borderBottom: "1px solid #f0ebe5",
                    }}
                  >
                    Kategori
                  </th>
                  <th
                    style={{
                      textAlign: "left",
                      padding: "16px 20px",
                      fontFamily: "var(--font-plus-jakarta-sans)",
                      fontSize: "13px",
                      fontWeight: 600,
                      color: "#73695e",
                      borderBottom: "1px solid #f0ebe5",
                    }}
                  >
                    Status
                  </th>
                  <th
                    style={{
                      textAlign: "left",
                      padding: "16px 20px",
                      fontFamily: "var(--font-plus-jakarta-sans)",
                      fontSize: "13px",
                      fontWeight: 600,
                      color: "#73695e",
                      borderBottom: "1px solid #f0ebe5",
                    }}
                  >
                    Tanggal
                  </th>
                  <th
                    style={{
                      textAlign: "left",
                      padding: "16px 20px",
                      fontFamily: "var(--font-plus-jakarta-sans)",
                      fontSize: "13px",
                      fontWeight: 600,
                      color: "#73695e",
                      borderBottom: "1px solid #f0ebe5",
                    }}
                  >
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody>
                {articles.map((article) => (
                  <tr key={article.id}>
                    <td
                      style={{
                        padding: "20px",
                        fontFamily: "var(--font-plus-jakarta-sans)",
                        fontSize: "15px",
                        color: "#211c17",
                        borderBottom: "1px solid #f0ebe5",
                      }}
                    >
                      {article.title}
                    </td>
                    <td
                      style={{
                        padding: "20px",
                        fontFamily: "var(--font-plus-jakarta-sans)",
                        fontSize: "14px",
                        color: "#73695e",
                        borderBottom: "1px solid #f0ebe5",
                      }}
                    >
                      {article.category}
                    </td>
                    <td
                      style={{
                        padding: "20px",
                        fontFamily: "var(--font-plus-jakarta-sans)",
                        fontSize: "14px",
                        borderBottom: "1px solid #f0ebe5",
                      }}
                    >
                      <span
                        style={{
                          display: "inline-block",
                          padding: "4px 10px",
                          borderRadius: "20px",
                          fontSize: "12px",
                          fontWeight: 600,
                          backgroundColor: article.status === "published" ? "#e8590d" : "#73695e",
                          color: "white",
                        }}
                      >
                        {article.status === "published" ? "Terbit" : "Draft"}
                      </span>
                    </td>
                    <td
                      style={{
                        padding: "20px",
                        fontFamily: "var(--font-plus-jakarta-sans)",
                        fontSize: "14px",
                        color: "#73695e",
                        borderBottom: "1px solid #f0ebe5",
                      }}
                    >
                      {formatDate(article.updated_at)}
                    </td>
                    <td
                      style={{
                        padding: "20px",
                        fontFamily: "var(--font-plus-jakarta-sans)",
                        fontSize: "14px",
                        borderBottom: "1px solid #f0ebe5",
                      }}
                    >
                      <div style={{ display: "flex", gap: "8px" }}>
                        <Link
                          href={`/admin/berita/${article.id}/edit`}
                          style={{
                            padding: "6px 12px",
                            backgroundColor: "#ffedde",
                            color: "#e8590d",
                            fontFamily: "var(--font-plus-jakarta-sans)",
                            fontSize: "13px",
                            fontWeight: 600,
                            borderRadius: "6px",
                            textDecoration: "none",
                          }}
                        >
                          Ubah
                        </Link>
                        <button
                          onClick={() => handleDelete(article.id, article.title)}
                          style={{
                            padding: "6px 12px",
                            backgroundColor: "#ffedde",
                            color: "#e8590d",
                            fontFamily: "var(--font-plus-jakarta-sans)",
                            fontSize: "13px",
                            fontWeight: 600,
                            borderRadius: "6px",
                            border: "none",
                            cursor: "pointer",
                          }}
                        >
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
