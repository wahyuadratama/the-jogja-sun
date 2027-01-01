interface ErrorStateProps {
  title?: string;
  message?: string;
}

// Keadaan gangguan API untuk halaman publik: pesan jujur + coba lagi
// yang benar-benar memuat ulang halaman saat ini (href kosong = URL sekarang).
export default function ErrorState({
  title = "Berita tidak dapat dimuat",
  message = "Maaf, terjadi gangguan saat memuat berita. Silakan coba lagi sebentar lagi.",
}: ErrorStateProps) {
  return (
    <section className="site-container w-full py-16 text-center" role="alert">
      <h2
        className="mb-3 pb-3 text-2xl"
        style={{
          fontFamily: "var(--font-playfair-display)",
          fontWeight: 700,
          color: "#472b12",
          borderBottom: "2px solid #e8590d",
          display: "inline-block",
        }}
      >
        {title}
      </h2>
      <p
        className="mx-auto mt-4 max-w-md text-sm leading-relaxed"
        style={{ color: "#73695e", fontFamily: "var(--font-plus-jakarta-sans)" }}
      >
        {message}
      </p>
      <a
        href=""
        className="mt-6 inline-flex min-h-11 items-center rounded-lg px-5 text-sm font-bold text-white transition-colors hover:bg-[#c24e0a]"
        style={{ backgroundColor: "#e8590d", fontFamily: "var(--font-plus-jakarta-sans)" }}
      >
        Coba lagi
      </a>
    </section>
  );
}
