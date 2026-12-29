"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

// Kategori bawaan schema.sql; ditimpa kategori aktual dari API bila tersedia.
const FALLBACK_CATEGORIES = [
  { name: "Budaya", slug: "budaya" },
  { name: "Wisata", slug: "wisata" },
  { name: "Pendidikan", slug: "pendidikan" },
  { name: "Umum", slug: "umum" },
];

interface NavCategory {
  name: string;
  slug: string;
}

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [categories, setCategories] = useState<NavCategory[]>(FALLBACK_CATEGORIES);
  const [isVideoFilter, setIsVideoFilter] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_URL}/api/categories`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`Kategori error ${res.status}`))))
      .then((data: unknown) => {
        const rows = Array.isArray(data)
          ? data
          : ((data as { data?: unknown[] })?.data ?? []);
        const parsed = rows
          .filter(
            (row): row is { name: string; slug: string } =>
              typeof row === "object" &&
              row !== null &&
              typeof (row as { name?: unknown }).name === "string" &&
              typeof (row as { slug?: unknown }).slug === "string",
          )
          .map((row) => ({ name: row.name, slug: row.slug }));
        if (parsed.length > 0) setCategories(parsed);
      })
      .catch(() => {
        // API tidak tersedia: tetap pakai kategori bawaan agar navigasi berfungsi.
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    setIsVideoFilter(
      pathname === "/" &&
        new URLSearchParams(window.location.search).get("type") === "video",
    );
  }, [pathname]);

  const navItems = [
    { label: "Beranda", href: "/", active: pathname === "/" && !isVideoFilter },
    ...categories.map((cat) => ({
      label: cat.name,
      href: `/kategori/${cat.slug}`,
      active: pathname === `/kategori/${cat.slug}`,
    })),
    { label: "Video", href: "/?type=video", active: isVideoFilter },
  ];

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    router.push(q ? `/?q=${encodeURIComponent(q)}` : "/");
    setMenuOpen(false);
  };

  return (
    <nav
      className="w-full bg-white sticky top-0 z-50"
      style={{ borderBottom: "2px solid #e8590d" }}
    >
      <div className="site-container flex items-center justify-between py-3">
        {/* Desktop menu */}
        <div className="hidden md:flex items-center gap-6">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm transition-colors hover:text-[#e8590d]"
              style={{
                fontFamily: "var(--font-plus-jakarta-sans)",
                fontWeight: item.active ? 800 : 600,
                color: item.active ? "#e8590d" : "#211c17",
                textDecoration: "none",
              }}
            >
              {item.label}
            </Link>
          ))}
        </div>

        {/* Search box */}
        <form className="hidden md:flex items-center" onSubmit={handleSearch} role="search">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari berita..."
            className="text-sm px-4 py-2 rounded-lg outline-none border border-gray-200"
            style={{
              backgroundColor: "#fff9f2",
              color: "#211c17",
              fontFamily: "var(--font-plus-jakarta-sans)",
              width: "200px",
            }}
          />
          <button
            type="submit"
            aria-label="Cari"
            className="ml-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white transition-colors hover:bg-[#c24e0a]"
            style={{ backgroundColor: "#e8590d" }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="h-4 w-4" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <line x1="21" y1="21" x2="16.5" y2="16.5" />
            </svg>
          </button>
        </form>

        {/* Mobile hamburger */}
        <button
          className="md:hidden flex flex-col gap-1.5 p-2"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle menu"
          aria-expanded={menuOpen}
        >
          <span className="block w-6 h-0.5 bg-gray-800" />
          <span className="block w-6 h-0.5 bg-gray-800" />
          <span className="block w-6 h-0.5 bg-gray-800" />
        </button>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div
          className="md:hidden flex flex-col px-6 pb-4 gap-3"
          style={{ borderTop: "1px solid #f0ebe5" }}
        >
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm py-1 transition-colors hover:text-[#e8590d]"
              style={{
                fontWeight: item.active ? 800 : 600,
                color: item.active ? "#e8590d" : "#211c17",
              }}
              onClick={() => setMenuOpen(false)}
            >
              {item.label}
            </Link>
          ))}
          <form onSubmit={handleSearch} role="search" className="mt-2 flex items-center gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari berita..."
              className="text-sm px-4 py-2 rounded-lg outline-none border border-gray-200 w-full"
              style={{ backgroundColor: "#fff9f2", color: "#211c17" }}
            />
            <button
              type="submit"
              aria-label="Cari"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white transition-colors hover:bg-[#c24e0a]"
              style={{ backgroundColor: "#e8590d" }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="h-4 w-4" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <line x1="21" y1="21" x2="16.5" y2="16.5" />
              </svg>
            </button>
          </form>
        </div>
      )}
    </nav>
  );
}
