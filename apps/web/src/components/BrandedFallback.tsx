import Image from "next/image";

// Fallback kecil dan rapi untuk artikel tanpa cover asli maupun foto sementara:
// logo media di atas latar coklat, bukan grafis kategori raksasa.
export default function BrandedFallback() {
  return (
    <div
      className="absolute inset-0 flex items-center justify-center"
      style={{ backgroundColor: "#472b12" }}
      aria-hidden="true"
    >
      <Image src="/images/logo-icon.png" alt="" width={48} height={48} className="h-10 w-10 sm:h-12 sm:w-12" />
    </div>
  );
}
