import Link from "next/link";

const categories = [
  { label: "Budaya", href: "/kategori/budaya" },
  { label: "Wisata", href: "/kategori/wisata" },
  { label: "Pendidikan", href: "/kategori/pendidikan" },
  { label: "Umum", href: "/kategori/umum" },
  { label: "Video", href: "/?type=video" },
];

export default function Footer() {

  return (
    <footer
      className="w-full py-10"
      style={{ backgroundColor: "#291a0d", color: "#ebdecc" }}
    >
      <div
        className="flex flex-col md:flex-row justify-between gap-8"
        style={{ maxWidth: "1440px", margin: "0 auto", paddingLeft: "72px", paddingRight: "72px" }}
      >
        <div>
          <h3
            className="mb-2"
            style={{
              fontFamily: "var(--font-playfair-display)",
              fontWeight: 900,
              fontSize: "24px",
              color: "#fff9f2",
            }}
          >
            The Jogja Sun
          </h3>
          <p className="text-sm" style={{ color: "#a89880" }}>
            Berita Jogja — Terbit Setiap Hari
          </p>
        </div>
        <div>
          <p
            className="text-xs font-bold mb-3 uppercase tracking-wider"
            style={{ color: "#f2a83b" }}
          >
            Kategori
          </p>
          <ul className="flex flex-col gap-2">
            {categories.map((cat) => (
              <li key={cat.label}>
                <Link
                  href={cat.href}
                  className="text-sm hover:text-white transition-colors"
                  style={{ color: "#ebdecc" }}
                >
                  {cat.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div
        className="mt-8 pt-6 text-center text-xs"
        style={{
          borderTop: "1px solid #3d2a1a",
          color: "#73695e",
          maxWidth: "1440px",
          margin: "0 auto",
          paddingLeft: "72px",
          paddingRight: "72px",
        }}
      >
        © 2026 The Jogja Sun. Hak cipta dilindungi.
      </div>
    </footer>
  );
}
