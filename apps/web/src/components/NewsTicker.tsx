"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Article } from "@/lib/api";

interface NewsTickerProps {
  /** Maksimal 3 judul terbaru asli dari API. Kosong: strip tidak dirender pemanggil. */
  articles: Article[];
}

// Strip TERKINI: satu judul utuh berganti perlahan (bukan marquee yang memotong teks).
export default function NewsTicker({ articles }: NewsTickerProps) {
  const items = articles.slice(0, 3);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (items.length <= 1 || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % items.length), 5000);
    return () => clearInterval(id);
  }, [items.length, paused]);

  if (items.length === 0) return null;
  const article = items[index % items.length];

  return (
    <div
      className="w-full"
      style={{ backgroundColor: "#ffedde", borderBottom: "1px solid #f5d9c0" }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="site-container flex items-center gap-3 sm:gap-4 py-2.5">
        <span
          className="shrink-0 text-xs font-bold px-2.5 py-1 rounded text-white"
          style={{ backgroundColor: "#e8590d", fontFamily: "var(--font-plus-jakarta-sans)" }}
        >
          TERKINI
        </span>
        <Link
          key={article.id}
          href={`/artikel/${article.slug}`}
          className="ticker-fade min-w-0 flex-1 text-sm font-semibold leading-snug hover:underline"
          style={{ color: "#472b12", fontFamily: "var(--font-plus-jakarta-sans)" }}
          aria-label={`Berita terkini: ${article.title}`}
        >
          {article.title}
        </Link>
      </div>
    </div>
  );
}
