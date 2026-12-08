"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchAdminArticles, AdminArticle } from "@/lib/admin-api";

export default function AdminDashboardPage() {
  const [articles, setArticles] = useState<AdminArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ published: 0, draft: 0, categories: 5 });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const data = await fetchAdminArticles();
      setArticles(data);
      const published = data.filter((a) => a.status === "published").length;
      const draft = data.filter((a) => a.status === "draft").length;
      setStats({ published, draft, categories: 5 });
    } catch (err) {
      console.error("Gagal memuat data:", err);
    } finally {
      setLoading(false);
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
      <div style={{ marginBottom: "40px" }}>
        <h1
          style={{
            fontFamily: "var(--font-playfair-display)",
            fontWeight: 700,
            fontSize: "32px",
            color: "#472b12",
            marginBottom: "8px",
          }}
        >
          Dashboard
        </h1>
        <p
          style={{
            fontFamily: "var(--font-plus-jakarta-sans)",
            fontSize: "15px",
            color: "#73695e",
          }}
        >
          Ringkasan konten portal berita
        </p>
      </div>

      {/* Stats cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "20px", marginBottom: "40px" }}>
        <div
          style={{
            backgroundColor: "white",
            borderRadius: "12px",
            padding: "24px",
            boxShadow: "0 4px 12px rgba(41, 26, 13, 0.05)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                width: "48px",
                height: "48px",
                backgroundColor: "#ffedde",
                borderRadius: "8px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <span style={{ fontSize: "20px", color: "#e8590d" }}>📰</span>
            </div>
            <div>
              <p
                style={{
                  fontFamily: "var(--font-plus-jakarta-sans)",
                  fontSize: "14px",
                  color: "#73695e",
                  margin: 0,
                }}
              >
                Artikel Terbit
              </p>
              <p
                style={{
                  fontFamily: "var(--font-playfair-display)",
                  fontWeight: 700,
                  fontSize: "28px",
                  color: "#472b12",
                  margin: 0,
                }}
              >
                {stats.published}
              </p>
            </div>
          </div>
        </div>

        <div
          style={{
            backgroundColor: "white",
            borderRadius: "12px",
            padding: "24px",
            boxShadow: "0 4px 12px rgba(41, 26, 13, 0.05)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                width: "48px",
                height: "48px",
                backgroundColor: "#ffedde",
                borderRadius: "8px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <span style={{ fontSize: "20px", color: "#e8590d" }}>📝</span>
            </div>
            <div>
              <p
                style={{
                  fontFamily: "var(--font-plus-jakarta-sans)",
                  fontSize: "14px",
                  color: "#73695e",
                  margin: 0,
                }}
              >
                Draft
              </p>
              <p
                style={{
                  fontFamily: "var(--font-playfair-display)",
                  fontWeight: 700,
                  fontSize: "28px",
                  color: "#472b12",
                  margin: 0,
                }}
              >
                {stats.draft}
              </p>
            </div>
          </div>
        </div>

        <div
          style={{
            backgroundColor: "white",
            borderRadius: "12px",
            padding: "24px",
            boxShadow: "0 4px 12px rgba(41, 26, 13, 0.05)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                width: "48px",
                height: "48px",
                backgroundColor: "#ffedde",
                borderRadius: "8px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <span style={{ fontSize: "20px", color: "#e8590d" }}>🏷️</span>
            </div>
            <div>
              <p
                style={{
                  fontFamily: "var(--font-plus-jakarta-sans)",
                  fontSize: "14px",
                  color: "#73695e",
                  margin: 0,
                }}
              >
                Kategori
              </p>
              <p
                style={{
                  fontFamily: "var(--font-playfair-display)",
                  fontWeight: 700,
                  fontSize: "28px",
                  color: "#472b12",
                  margin: 0,
                }}
              >
                {stats.categories}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Recent articles */}
      <div
        style={{
          backgroundColor: "white",
          borderRadius: "12px",
          padding: "32px",
          boxShadow: "0 4px 12px rgba(41, 26, 13, 0.05)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px" }}>
          <h2
            style={{
              fontFamily: "var(--font-playfair-display)",
              fontWeight: 700,
              fontSize: "20px",
              color: "#472b12",
              margin: 0,
            }}
          >
            5 Artikel Terbaru
          </h2>
          <Link
            href="/admin/berita"
            style={{
              fontFamily: "var(--font-plus-jakarta-sans)",
              fontSize: "14px",
              fontWeight: 600,
              color: "#e8590d",
              textDecoration: "none",
            }}
          >
            Lihat Semua →
          </Link>
        </div>

        {loading ? (
          <p style={{ fontFamily: "var(--font-plus-jakarta-sans)", color: "#73695e", textAlign: "center" }}>
            Memuat...
          </p>
        ) : articles.length === 0 ? (
          <p style={{ fontFamily: "var(--font-plus-jakarta-sans)", color: "#73695e", textAlign: "center" }}>
            Belum ada artikel.
          </p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th
                    style={{
                      textAlign: "left",
                      padding: "12px 16px",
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
                      padding: "12px 16px",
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
                      padding: "12px 16px",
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
                      padding: "12px 16px",
                      fontFamily: "var(--font-plus-jakarta-sans)",
                      fontSize: "13px",
                      fontWeight: 600,
                      color: "#73695e",
                      borderBottom: "1px solid #f0ebe5",
                    }}
                  >
                    Tanggal
                  </th>
                </tr>
              </thead>
              <tbody>
                {articles.slice(0, 5).map((article) => (
                  <tr key={article.id}>
                    <td
                      style={{
                        padding: "16px",
                        fontFamily: "var(--font-plus-jakarta-sans)",
                        fontSize: "14px",
                        color: "#211c17",
                        borderBottom: "1px solid #f0ebe5",
                      }}
                    >
                      {article.title}
                    </td>
                    <td
                      style={{
                        padding: "16px",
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
                        padding: "16px",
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
                        padding: "16px",
                        fontFamily: "var(--font-plus-jakarta-sans)",
                        fontSize: "14px",
                        color: "#73695e",
                        borderBottom: "1px solid #f0ebe5",
                      }}
                    >
                      {formatDate(article.updated_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Quick actions */}
      <div style={{ marginTop: "40px", display: "flex", gap: "16px" }}>
        <Link
          href="/admin/berita/baru"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            padding: "12px 20px",
            backgroundColor: "#e8590d",
            color: "white",
            fontFamily: "var(--font-plus-jakarta-sans)",
            fontSize: "15px",
            fontWeight: 600,
            borderRadius: "8px",
            textDecoration: "none",
          }}
        >
          <span>+</span> Tulis Berita Baru
        </Link>
        <Link
          href="/admin/berita"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            padding: "12px 20px",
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
          Kelola Semua Berita
        </Link>
      </div>
    </div>
  );
}
