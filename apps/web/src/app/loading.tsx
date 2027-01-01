// Skeleton saat halaman (terutama beranda) menunggu data dari server.
export default function Loading() {
  const block = "rounded-xl bg-[#efe0cb]";
  return (
    <main style={{ backgroundColor: "#fff9f2", minHeight: "100vh" }} aria-busy="true" aria-label="Memuat berita">
      <div className="site-container w-full py-6 sm:py-8">
        <div className={`${block} mb-3 h-10 w-56 animate-pulse`} />
        <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
          <div className={`${block} aspect-[16/9] w-full animate-pulse lg:aspect-auto lg:h-[520px]`} />
          <div className="flex flex-col gap-4">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className={`${block} h-16 animate-pulse`} />
            ))}
          </div>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className={`${block} aspect-[16/9] animate-pulse`} />
          ))}
        </div>
      </div>
    </main>
  );
}
