import Link from "next/link";

export default function NotFound() {
  return (
    <main
      className="flex min-h-[70vh] flex-col items-center justify-center px-6 py-16 text-center"
      style={{ backgroundColor: "#fff9f2" }}
    >
      <p
        className="text-sm font-bold tracking-widest"
        style={{ color: "#e8590d", fontFamily: "var(--font-plus-jakarta-sans)" }}
      >
        404
      </p>
      <h1
        className="mt-3 text-3xl"
        style={{ fontFamily: "var(--font-playfair-display)", fontWeight: 700, color: "#472b12" }}
      >
        Halaman tidak ditemukan
      </h1>
      <p
        className="mt-3 max-w-md text-sm leading-relaxed"
        style={{ color: "#73695e", fontFamily: "var(--font-plus-jakarta-sans)" }}
      >
        Maaf, halaman atau artikel yang kamu cari tidak tersedia.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex min-h-11 items-center rounded-lg px-5 text-sm font-bold text-white transition-colors hover:bg-[#c24e0a]"
        style={{ backgroundColor: "#e8590d", fontFamily: "var(--font-plus-jakarta-sans)" }}
      >
        Kembali ke beranda
      </Link>
    </main>
  );
}
