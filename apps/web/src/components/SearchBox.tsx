"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

// Pencarian memakai route yang sudah ada: beranda dengan query ?q=
// (halaman utama membaca searchParams.q). Bukan route /search tersendiri.
export default function SearchBox() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) setQuery(q);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    router.push(q ? `/?q=${encodeURIComponent(q)}` : "/");
    setMobileOpen(false);
  };

  const searchIcon = (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" className="h-5 w-5">
      <circle cx="11" cy="11" r="7" />
      <line x1="21" y1="21" x2="16.5" y2="16.5" />
    </svg>
  );

  const inputClass = "w-full text-sm px-4 py-2.5 rounded-lg outline-none border border-gray-200";
  const inputStyle = { backgroundColor: "#fff9f2", color: "#211c17" } as const;

  return (
    <>
      {/* Desktop: kolom pencarian di kanan masthead */}
      <form className="hidden md:flex items-center shrink-0" onSubmit={handleSearch} role="search">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari berita..."
          aria-label="Cari berita"
          className={inputClass}
          style={inputStyle}
        />
        <button
          type="submit"
          aria-label="Cari"
          className="ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-white transition-colors hover:bg-[#c24e0a]"
          style={{ backgroundColor: "#e8590d" }}
        >
          {searchIcon}
        </button>
      </form>

      {/* Mobile: ikon cari membuka baris pencarian */}
      <button
        type="button"
        className="md:hidden flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-white"
        style={{ backgroundColor: "#e8590d" }}
        aria-label={mobileOpen ? "Tutup pencarian" : "Buka pencarian"}
        aria-expanded={mobileOpen}
        onClick={() => setMobileOpen((v) => !v)}
      >
        {searchIcon}
      </button>
      {mobileOpen && (
        <form className="basis-full flex md:hidden items-center" onSubmit={handleSearch} role="search">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari berita..."
            aria-label="Cari berita"
            autoFocus
            className={inputClass}
            style={inputStyle}
          />
          <button
            type="submit"
            aria-label="Cari"
            className="ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-white"
            style={{ backgroundColor: "#e8590d" }}
          >
            {searchIcon}
          </button>
        </form>
      )}
    </>
  );
}
