"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchAdminArticles, fetchAdminStats, AdminArticle } from "@/lib/admin-api";

export default function AdminDashboardContent() {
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
      let published = data.filter((article) => article.status === "published").length;
      let draft = data.filter((article) => article.status === "draft").length;
      let categories = 5;
      try {
        const stats = await fetchAdminStats();
        const byStatus = Object.fromEntries(stats.by_status.map((r) => [r.status, Number(r.count)]));
        published = byStatus.published ?? published;
        draft = byStatus.draft ?? draft;
        categories = stats.by_category.length;
      } catch {
        // Statistik tidak tersedia: tetap pakai hitungan dari daftar artikel.
      }
      setStats({ published, draft, categories });
    } catch (err) {
      console.error("Gagal memuat data:", err);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  const statCards = [
    {
      label: "Artikel terbit",
      value: stats.published,
      note: "Tayang untuk pembaca",
      iconClass: "bg-emerald-50 text-emerald-700",
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 4.75h9l5 5v9.5A1.75 1.75 0 0 1 17.25 21h-12A1.75 1.75 0 0 1 3.5 19.25v-12A2.5 2.5 0 0 1 6 4.75Zm8.5 0v5h5M7.5 14h9m-9 3.5h6" />
        </svg>
      ),
    },
    {
      label: "Draft",
      value: stats.draft,
      note: "Menunggu diselesaikan",
      iconClass: "bg-amber-50 text-amber-700",
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 3.75h9l5 5v11.5A1.75 1.75 0 0 1 17.25 22h-12A1.75 1.75 0 0 1 3.5 20.25v-14A2.5 2.5 0 0 1 6 3.75Zm8.5 0v5h5M7.5 14h4m-4 3.5h4" />
          <path strokeLinecap="round" strokeLinejoin="round" d="m14.5 17.5 3.6-3.6 2 2-3.6 3.6-2.8.8.8-2.8Z" />
        </svg>
      ),
    },
    {
      label: "Kategori",
      value: stats.categories,
      note: "Topik yang dikelola",
      iconClass: "bg-orange-50 text-primary",
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 5.5v5.25l9.5 9.5a1.77 1.77 0 0 0 2.5 0l4.5-4.5a1.77 1.77 0 0 0 0-2.5l-9.5-9.5H5.5a1.75 1.75 0 0 0-1.75 1.75Z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M7.75 7.75h.01" />
        </svg>
      ),
    },
  ];

  return (
    <div className="mx-auto w-full max-w-[1440px] px-5 py-8 sm:px-8 lg:px-12 lg:py-12">
      <section className="mb-9 flex flex-col gap-6 border-b border-[#eadfd2] pb-8 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#ffedde] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-[#b84a0b]">
            <span className="size-1.5 rounded-full bg-primary" />
            Ruang redaksi
          </p>
          <h1 className="font-playfair text-4xl font-bold tracking-tight text-title sm:text-5xl">
            Dashboard
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-secondary sm:text-base">
            Pantau publikasi dan kelola kabar terbaru dari redaksi The Jogja Sun.
          </p>
        </div>
        <Link
          href="/admin/berita/baru"
          className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white shadow-[0_8px_18px_rgba(232,89,13,0.2)] transition hover:-translate-y-0.5 hover:bg-[#cf4d0b] hover:shadow-[0_12px_24px_rgba(232,89,13,0.25)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:self-auto"
        >
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" className="size-4" aria-hidden="true">
            <path strokeLinecap="round" d="M10 4v12M4 10h12" />
          </svg>
          Tulis berita baru
        </Link>
      </section>

      <section aria-label="Statistik artikel" className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {statCards.map((card) => (
          <article
            key={card.label}
            className="group rounded-2xl border border-[#f0e5d9] bg-white p-5 shadow-[0_8px_24px_rgba(41,26,13,0.04)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_32px_rgba(41,26,13,0.08)] sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-secondary">{card.label}</p>
                <p className="mt-3 font-playfair text-4xl font-bold leading-none text-title">
                  {card.value}
                </p>
              </div>
              <div className={`grid size-12 shrink-0 place-items-center rounded-xl ${card.iconClass}`}>
                <span className="size-6">{card.icon}</span>
              </div>
            </div>
            <div className="mt-6 flex items-center gap-2 border-t border-[#f3ece4] pt-4 text-xs font-medium text-secondary">
              <span className="size-1.5 rounded-full bg-[#d8c8b7]" />
              {card.note}
            </div>
          </article>
        ))}
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#f0e5d9] bg-white shadow-[0_10px_30px_rgba(41,26,13,0.05)] sm:rounded-3xl">
        <header className="flex flex-col gap-4 border-b border-[#f3ece4] px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7 sm:py-6">
          <div>
            <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.16em] text-[#b84a0b]">
              Aktivitas konten
            </p>
            <h2 className="font-playfair text-2xl font-bold text-title">
              Artikel terbaru
            </h2>
          </div>
          <Link
            href="/admin/berita"
            className="inline-flex items-center gap-2 self-start text-sm font-semibold text-primary transition hover:text-[#b94308] sm:self-auto"
          >
            Lihat semua berita
            <span aria-hidden="true">→</span>
          </Link>
        </header>

        {loading ? (
          <div className="space-y-3 px-5 py-10 sm:px-7" aria-label="Memuat artikel">
            <div className="h-4 w-1/3 animate-pulse rounded bg-[#f3ece4]" />
            <div className="h-4 w-2/3 animate-pulse rounded bg-[#f3ece4]" />
          </div>
        ) : articles.length === 0 ? (
          <div className="mx-5 my-5 flex flex-col items-center rounded-2xl border border-dashed border-[#e8d8c7] bg-[#fffdfb] px-5 py-10 text-center sm:mx-7 sm:my-7 sm:py-12">
            <div className="mb-4 grid size-14 place-items-center rounded-2xl bg-[#ffedde] text-primary">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="size-7" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 4.75h9l5 5v9.5A1.75 1.75 0 0 1 17.25 21h-12A1.75 1.75 0 0 1 3.5 19.25v-12A2.5 2.5 0 0 1 6 4.75Zm8.5 0v5h5M7.5 14h9m-9 3.5h6" />
              </svg>
            </div>
            <h3 className="font-playfair text-xl font-bold text-title">Belum ada artikel</h3>
            <p className="mt-2 max-w-sm text-sm leading-6 text-secondary">
              Mulai isi ruang redaksi dengan berita pertama untuk pembaca The Jogja Sun.
            </p>
            <Link
              href="/admin/berita/baru"
              className="mt-5 inline-flex items-center justify-center rounded-lg border border-[#edc5a9] bg-white px-4 py-2.5 text-sm font-semibold text-primary transition hover:border-primary hover:bg-[#fff7f0]"
            >
              Buat artikel pertama
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left">
              <thead className="bg-[#fffdfb]">
                <tr>
                  {["Judul", "Kategori", "Status", "Diperbarui"].map((heading) => (
                    <th
                      key={heading}
                      className="px-6 py-3.5 text-[11px] font-bold uppercase tracking-[0.12em] text-secondary first:pl-7"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {articles.slice(0, 5).map((article) => (
                  <tr key={article.id} className="border-t border-[#f3ece4] transition hover:bg-[#fffdfb]">
                    <td className="max-w-[360px] px-6 py-4 pl-7">
                      <p className="truncate text-sm font-semibold text-title">{article.title}</p>
                      <p className="mt-1 text-xs text-secondary">/{article.slug}</p>
                    </td>
                    <td className="px-6 py-4 text-sm text-secondary">{article.category}</td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${
                          article.status === "published"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        <span className={`size-1.5 rounded-full ${article.status === "published" ? "bg-emerald-600" : "bg-amber-600"}`} />
                        {article.status === "published" ? "Terbit" : "Draft"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-secondary">
                      {formatDate(article.updated_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
