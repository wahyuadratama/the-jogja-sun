import type { Article } from "@/lib/api";
import { slugify } from "@/lib/api";

export interface ResolvedCover {
  src: string;
  alt: string;
  /** true bila foto sementara bebas lisensi, bukan cover asli dari CMS/API */
  isTemp: boolean;
  /** Kredit fotografer untuk foto sementara (lisensi CC BY/BY-SA mewajibkan atribusi). */
  credit?: string;
}

// TEMP COVER — ganti dengan foto redaksi sebelum launching.
// Foto sementara berlisensi bebas dari Wikimedia Commons untuk artikel yang
// belum punya cover asli. Sumber & lisensi lengkap: public/images/temp-covers/SUMBER.md
// Cover asli dari API selalu menang; mapping ini hanya dipakai bila cover_url
// artikel kosong atau masih berupa grafis kategori generik.
const CC = "Wikimedia Commons";
const TEMP_COVER_BY_SLUG: Record<string, { file: string; alt: string; credit?: string }> = {
  "trans-jogja-rute-dan-jadwal-terbaru-melayani-warga": {
    file: "trans-jogja.jpg", alt: "Bus Trans Jogja melintasi jalanan Yogyakarta",
    credit: `Foto: Meniirtjakarintan / ${CC} (CC BY-SA 4.0)`,
  },
  "grebeg-maulud-keraton-yogyakarta-dirayakan-meriah": {
    file: "grebeg-maulud.jpg", alt: "Prosesi Grebeg Maulud di Keraton Yogyakarta",
    credit: `Foto: Boimar admaja / ${CC} (CC BY-SA 4.0)`,
  },
  "revitalisasi-malioboro-wajah-baru-kawasan-wisata-legendaris": {
    file: "malioboro.jpg", alt: "Delman melintasi Jalan Malioboro, Yogyakarta",
    credit: `Foto: Herusutimbul / ${CC} (CC BY-SA 4.0)`,
  },
  "ugm-perkuat-riset-dan-inovasi-untuk-masyarakat": {
    file: "ugm.jpg", alt: "Gedung Grha Sabha Pramana Universitas Gadjah Mada",
    credit: `Foto: Risanprasetyo / ${CC} (CC BY-SA 4.0)`,
  },
  "kuliner-legendaris-jogja-tak-pernah-sepi-pembeli": {
    file: "kuliner-gudeg.jpg", alt: "Gudeg sedang dimasak",
    credit: `Foto: Dietrich Ayala / ${CC} (CC BY 2.0)`,
  },
  "menikmati-senja-di-pantai-parangtritis": {
    file: "pantai-parangtritis.jpg", alt: "Panorama Pantai Parangtritis",
    credit: `Foto: Sam Hidayat / ${CC} (CC BY-SA 4.0)`,
  },
  "batik-tulis-giriloyo-imogiri-diwariskan-turun-temurun": {
    file: "batik-imogiri.jpg", alt: "Maestro batik tulis membatik di Wukirsari, Imogiri, Bantul",
    credit: `Foto: Aconkyeah / ${CC} (CC BY-SA 4.0)`,
  },
  "perpustakaan-daerah-yogyakarta-ruang-belajar-warga": {
    file: "perpustakaan-ugm.jpg", alt: "Gedung perpustakaan universitas di Yogyakarta",
    credit: `Foto: Aisha Tanduk / ${CC} (CC BY-SA 4.0)`,
  },
  "lava-tour-merapi-petualangan-menyusuri-lereng-gunung": {
    file: "lava-tour-merapi.jpg", alt: "Jeep Lava Tour dengan latar Gunung Merapi",
    credit: `Foto: Wrsrachma / ${CC} (CC BY-SA 4.0)`,
  },
  "sekaten-tradisi-gamelan-dan-pasar-malam-yogyakarta": {
    file: "sekaten-gamelan.jpg", alt: "Perangkat gamelan Sekaten",
    credit: `Foto: Pandjisaputra94 / ${CC} (CC BY-SA 4.0)`,
  },
  "program-beasiswa-pendidikan-bagi-pelajar-yogyakarta": {
    file: "mahasiswa-ugm.jpg", alt: "Mahasiswa mengikuti diskusi di kelas",
    credit: `Foto: Fahri Shidiqi / ${CC} (CC0)`,
  },
  "penghijauan-tepi-kali-code-wajah-baru-kawasan-sungai": {
    file: "kali-code.jpg", alt: "Sungai Code membelah permukiman Yogyakarta",
    credit: `Foto: DARMAS BS 9 / ${CC} (CC BY-SA 4.0)`,
  },
};

const TEMP_COVER_BY_CATEGORY: Record<string, { file: string; alt: string; credit?: string }> = {
  budaya: TEMP_COVER_BY_SLUG["grebeg-maulud-keraton-yogyakarta-dirayakan-meriah"],
  wisata: TEMP_COVER_BY_SLUG["revitalisasi-malioboro-wajah-baru-kawasan-wisata-legendaris"],
  pendidikan: TEMP_COVER_BY_SLUG["ugm-perkuat-riset-dan-inovasi-untuk-masyarakat"],
  umum: TEMP_COVER_BY_SLUG["trans-jogja-rute-dan-jadwal-terbaru-melayani-warga"],
};

// Grafis kategori generik dan placeholder lama bukan foto artikel.
function isGenericCover(url: string): boolean {
  return url.startsWith("/images/covers/") || url.startsWith("/images/placeholder-");
}

export function resolveCover(article: Pick<Article, "slug" | "title" | "cover_url" | "alt_text" | "category" | "category_slug">): ResolvedCover | null {
  const url = article.cover_url?.trim() ?? "";
  if (url && !isGenericCover(url)) {
    return { src: url, alt: article.alt_text?.trim() || article.title, isTemp: false };
  }
  const bySlug = TEMP_COVER_BY_SLUG[article.slug];
  if (bySlug) return { src: `/images/temp-covers/${bySlug.file}`, alt: bySlug.alt, isTemp: true, credit: bySlug.credit };
  const catSlug = article.category_slug ?? (article.category ? slugify(article.category) : "");
  const byCategory = TEMP_COVER_BY_CATEGORY[catSlug];
  if (byCategory) return { src: `/images/temp-covers/${byCategory.file}`, alt: byCategory.alt, isTemp: true, credit: byCategory.credit };
  return null;
}
