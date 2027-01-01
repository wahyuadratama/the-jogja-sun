import Image from "next/image";
import Link from "next/link";
import { getHomepageNavState } from "@/lib/api";
import { tahunJakarta } from "@/lib/format";

// Footer ringkas. Kategori diambil dari API kategori aktif dan mengikuti
// perilaku navbar: menggulir ke seksi homepage bila seksi itu tampil,
// selain itu ke halaman kategori. Tautan hanya ke halaman yang benar-benar
// ada. Tidak ada tautan tentang/redaksi/kontak karena halamannya belum ada.
export default async function Footer() {
  const { categories, visibleCategorySlugs, hasPublishedVideo } = await getHomepageNavState();

  return (
    <footer
      className="w-full"
      style={{ backgroundColor: "#291a0d", color: "#ebdecc" }}
    >
      <div className="site-container grid gap-10 py-10 md:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-3">
            <Image src="/images/logo-icon.png" alt="" width={44} height={44} className="h-11 w-11" />
            <h3
              style={{
                fontFamily: "var(--font-playfair-display)",
                fontWeight: 900,
                fontSize: "22px",
                color: "#fff9f2",
              }}
            >
              The Jogja Sun
            </h3>
          </div>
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
            <li>
              {/* Anchor memakai <a> native agar gulir ke seksi selalu terjadi (lihat Navbar). */}
              <a href="/#beranda" className="flex min-h-11 items-center text-sm transition-colors hover:text-white" style={{ color: "#ebdecc" }}>
                Beranda
              </a>
            </li>
            <li>
              {hasPublishedVideo ? (
                <a href="/#video" className="flex min-h-11 items-center text-sm transition-colors hover:text-white" style={{ color: "#ebdecc" }}>
                  Video
                </a>
              ) : (
                <Link href="/?type=video" className="flex min-h-11 items-center text-sm transition-colors hover:text-white" style={{ color: "#ebdecc" }}>
                  Video
                </Link>
              )}
            </li>
          </ul>
        </nav>

        {categories.length > 0 && (
          <nav aria-label="Kategori berita">
            <p
              className="mb-3 text-xs font-bold uppercase tracking-wider"
              style={{ color: "#f2a83b" }}
            >
              Kategori
            </p>
            <ul className="flex flex-col gap-2">
              {categories.map((cat) => {
                const visible = visibleCategorySlugs.includes(cat.slug);
                const cls = "flex min-h-11 items-center text-sm transition-colors hover:text-white";
                return (
                  <li key={cat.slug}>
                    {visible ? (
                      <a href={`/#${cat.slug}`} className={cls} style={{ color: "#ebdecc" }}>
                        {cat.name}
                      </a>
                    ) : (
                      <Link href={`/kategori/${cat.slug}`} className={cls} style={{ color: "#ebdecc" }}>
                        {cat.name}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>
        )}
      </div>

      <div style={{ borderTop: "1px solid #3d2a1a" }}>
        <div className="site-container flex flex-col items-center py-5 text-center text-xs" style={{ color: "#a89880" }}>
          <p>© {tahunJakarta()} The Jogja Sun. Hak cipta dilindungi.</p>
        </div>
      </div>
    </footer>
  );
}
