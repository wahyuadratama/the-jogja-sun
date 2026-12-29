import Link from "next/link";

const categories = [
  { label: "Budaya", href: "/kategori/budaya" },
  { label: "Wisata", href: "/kategori/wisata" },
  { label: "Pendidikan", href: "/kategori/pendidikan" },
  { label: "Umum", href: "/kategori/umum" },
  { label: "Video", href: "/?type=video" },
];

const navigation = [
  { label: "Beranda", href: "/" },
  { label: "Berita Terbaru", href: "/" },
  { label: "Video", href: "/?type=video" },
];

export default function Footer() {
  return (
    <footer
      className="w-full"
      style={{ backgroundColor: "#291a0d", color: "#ebdecc" }}
    >
      <div className="site-container grid gap-10 py-12 md:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <h3
            style={{
              fontFamily: "var(--font-playfair-display)",
              fontWeight: 900,
              fontSize: "24px",
              color: "#fff9f2",
            }}
          >
            The Jogja Sun
          </h3>
          <p className="mt-2 max-w-sm text-sm leading-relaxed" style={{ color: "#a89880" }}>
            Berita Jogja — Terbit Setiap Hari. Liputan budaya, wisata, pendidikan,
            dan berita umum Yogyakarta untuk warga dan perantau.
          </p>
        </div>
        <nav aria-label="Navigasi footer">
          <p
            className="mb-3 text-xs font-bold uppercase tracking-wider"
            style={{ color: "#f2a83b" }}
          >
            Navigasi
          </p>
          <ul className="flex flex-col gap-2">
            {navigation.map((item) => (
              <li key={item.label}>
                <Link
                  href={item.href}
                  className="text-sm transition-colors hover:text-white"
                  style={{ color: "#ebdecc" }}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Kategori berita">
          <p
            className="mb-3 text-xs font-bold uppercase tracking-wider"
            style={{ color: "#f2a83b" }}
          >
            Kategori
          </p>
          <ul className="flex flex-col gap-2">
            {categories.map((cat) => (
              <li key={cat.label}>
                <Link
                  href={cat.href}
                  className="text-sm transition-colors hover:text-white"
                  style={{ color: "#ebdecc" }}
                >
                  {cat.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div style={{ borderTop: "1px solid #3d2a1a" }}>
        <div className="site-container py-5 text-center text-xs" style={{ color: "#73695e" }}>
          © 2026 The Jogja Sun. Hak cipta dilindungi.
        </div>
      </div>
    </footer>
  );
}
