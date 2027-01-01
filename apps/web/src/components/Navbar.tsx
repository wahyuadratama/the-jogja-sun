"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export interface NavCategory {
  name: string;
  slug: string;
}

interface NavbarProps {
  /** Bila diberikan (dari server), kategori langsung dipakai tanpa fetch ulang. */
  categories?: NavCategory[];
  /**
   * Slug kategori yang seksi homepage-nya terisi. Hanya slug ini yang
   * diarahkan ke anchor `/#slug`; lainnya jatuh ke halaman kategori.
   * Bila tidak diberikan, diasumsikan semua anchor tersedia.
   */
  visibleCategorySlugs?: string[];
  /** Bila true, menu Video mengarah ke seksi `/#video` di homepage. */
  videoSectionVisible?: boolean;
}

interface NavItem {
  key: string;
  label: string;
  href: string;
  isVideo?: boolean;
  categorySlug?: string;
}

// Navbar kategori sticky. Di homepage, menu kategori menggulir (anchor)
// ke seksi kategori di halaman yang sama; dari halaman lain, menu menuju
// homepage dengan anchor yang dimaksud. Menu aktif mengikuti scrollspy
// sederhana (IntersectionObserver) dan klik terakhir.
export default function Navbar({ categories: categoriesProp, visibleCategorySlugs, videoSectionVisible = false }: NavbarProps) {
  const pathname = usePathname();
  const [fetchedCategories, setFetchedCategories] = useState<NavCategory[]>([]);
  const [isVideoFilter, setIsVideoFilter] = useState(false);
  const [clickedKey, setClickedKey] = useState<string | null>(null);
  const [spyKey, setSpyKey] = useState<string | null>(null);

  useEffect(() => {
    if (categoriesProp) return;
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
        setFetchedCategories(parsed);
      })
      .catch(() => {
        // API tidak tersedia: tampilkan hanya Beranda & Video, tanpa kategori hardcode.
      });
    return () => controller.abort();
  }, [categoriesProp]);

  useEffect(() => {
    setIsVideoFilter(
      pathname === "/" &&
        new URLSearchParams(window.location.search).get("type") === "video",
    );
    const hash = window.location.hash.replace(/^#/, "");
    if (hash) setClickedKey(hash);
  }, [pathname]);

  const categories = categoriesProp ?? fetchedCategories;

  // Scrollspy sederhana: hanya di homepage, amati seksi ber-anchor.
  useEffect(() => {
    if (pathname !== "/") return;
    const ids = ["beranda", ...categories.map((c) => c.slug), ...(videoSectionVisible ? ["video"] : [])];
    const sections = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (sections.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setSpyKey(entry.target.id);
        }
      },
      { rootMargin: "-40% 0px -55% 0px", threshold: 0 },
    );
    sections.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [pathname, categories, videoSectionVisible]);

  const navItems: NavItem[] = [
    { key: "beranda", label: "Beranda", href: "/#beranda" },
    ...categories.map((cat) => {
      const visible = visibleCategorySlugs === undefined || visibleCategorySlugs.includes(cat.slug);
      return {
        key: cat.slug,
        label: cat.name,
        href: visible ? `/#${cat.slug}` : `/kategori/${cat.slug}`,
        categorySlug: cat.slug,
      };
    }),
    {
      key: "video",
      label: "Video",
      href: videoSectionVisible ? "/#video" : "/?type=video",
      isVideo: true,
    },
  ];

  const activeKey = (() => {
    if (pathname?.startsWith("/kategori/")) {
      return pathname.replace("/kategori/", "");
    }
    if (pathname !== "/") return null;
    if (isVideoFilter) return "video";
    // Scrollspy didahulukan; klik menjadi penunjuk awal (mis. langsung
    // dari halaman lain yang tiba dengan anchor kategori). Batasannya:
    // bila pengguna menggulir cepat melewati seksi, observer tetap
    // menangkap seksi yang melintasi pita tengah layar.
    return spyKey ?? clickedKey ?? "beranda";
  })();

  const linkStyle = (active: boolean) =>
    ({
      fontFamily: "var(--font-plus-jakarta-sans)",
      fontWeight: active ? 800 : 600,
      color: active ? "#e8590d" : "#211c17",
      textDecoration: "none",
      boxShadow: active ? "inset 0 -3px 0 #e8590d" : undefined,
    }) as const;

  // Item anchor (/#slug) memakai <a> native: klik di homepage menggulir
  // tanpa reload, dan dari halaman lain browser mencapai homepage lalu
  // melompat ke anchor. Next <Link> soft-nav terbukti tidak selalu
  // menggulir ke hash (teruji: klik Budaya pertama tidak bergerak).
  const renderItem = (
    item: NavItem,
    className: string,
    style: React.CSSProperties,
  ) => {
    const active = activeKey === item.key;
    const common = {
      href: item.href,
      "aria-current": active ? ("page" as const) : undefined,
      onClick: () => setClickedKey(item.key),
      className,
      style,
    };
    return item.href.startsWith("/#") ? (
      <a key={item.key} {...common}>{item.label}</a>
    ) : (
      <Link key={item.key} {...common}>{item.label}</Link>
    );
  };

  return (
    <nav
      className="w-full bg-white sticky top-0 z-50"
      style={{ borderBottom: "2px solid #e8590d", boxShadow: "0 2px 8px rgba(41,26,13,0.06)" }}
      aria-label="Navigasi kategori"
    >
      {/* Desktop */}
      <div className="site-container hidden md:flex items-center gap-6">
        {navItems.map((item) =>
          renderItem(
            item,
            "flex min-h-11 items-center text-sm transition-colors hover:text-[#e8590d]",
            linkStyle(activeKey === item.key),
          ),
        )}
      </div>

      {/* Mobile: baris chip yang bisa digeser menyamping */}
      <div className="site-container md:hidden">
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto py-2.5" style={{ WebkitOverflowScrolling: "touch" }}>
          {navItems.map((item) => {
            const active = activeKey === item.key;
            return renderItem(
              item,
              "shrink-0 rounded-full px-4 py-2.5 text-sm",
              {
                fontFamily: "var(--font-plus-jakarta-sans)",
                fontWeight: active ? 800 : 600,
                color: active ? "#ffffff" : "#472b12",
                backgroundColor: active ? "#e8590d" : "#ffedde",
                textDecoration: "none",
              },
            );
          })}
        </div>
      </div>
    </nav>
  );
}
