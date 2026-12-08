"use client";

import { useState } from "react";
import Link from "next/link";

const navItems = [
  { label: "Beranda", href: "/", active: true },
  { label: "Budaya", href: "#" },
  { label: "Wisata", href: "#" },
  { label: "Pendidikan", href: "#" },
  { label: "Umum", href: "#" },
  { label: "Video", href: "#" },
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <nav
      className="w-full bg-white sticky top-0 z-50"
      style={{ borderBottom: "2px solid #e8590d" }}
    >
      <div
        className="flex items-center justify-between py-3"
        style={{ maxWidth: "1440px", margin: "0 auto", paddingLeft: "72px", paddingRight: "72px" }}
      >
        {/* Desktop menu */}
        <div className="hidden md:flex items-center gap-6">
          {navItems.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="text-sm"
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
        <div className="hidden md:flex items-center">
          <input
            type="text"
            placeholder="Cari berita..."
            className="text-sm px-4 py-2 rounded-lg outline-none border border-gray-200"
            style={{
              backgroundColor: "#fff9f2",
              color: "#211c17",
              fontFamily: "var(--font-plus-jakarta-sans)",
              width: "200px",
            }}
          />
        </div>

        {/* Mobile hamburger */}
        <button
          className="md:hidden flex flex-col gap-1.5 p-2"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle menu"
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
              key={item.label}
              href={item.href}
              className="text-sm py-1"
              style={{
                fontWeight: item.active ? 800 : 600,
                color: item.active ? "#e8590d" : "#211c17",
              }}
              onClick={() => setMenuOpen(false)}
            >
              {item.label}
            </Link>
          ))}
          <input
            type="text"
            placeholder="Cari berita..."
            className="text-sm px-4 py-2 rounded-lg outline-none border border-gray-200 mt-2"
            style={{ backgroundColor: "#fff9f2", color: "#211c17" }}
          />
        </div>
      )}
    </nav>
  );
}
