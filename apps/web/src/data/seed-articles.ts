export interface ArticleVideo {
  source_type: "embed" | "upload";
  provider: string | null;
  external_id: string | null;
  embed_url: string | null;
  stream_url: string | null;
}

export interface Article {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  content?: string;
  category: string;
  category_slug?: string;
  cover_url: string;
  alt_text: string;
  author: string;
  author_id?: number | null;
  published_at: string;
  content_type?: "article" | "video";
  video?: ArticleVideo | null;
}

export const seedArticles: Article[] = [
  {
    id: 1,
    slug: "malioboro-berbenah-wajah-baru",
    title: "Malioboro Berbenah: Wajah Baru Ikon Wisata Jogja Mulai Terlihat",
    excerpt:
      "Revitalisasi kawasan Malioboro memasuki tahap akhir. Pedestrian lebih luas, PKL tertata, dan wajah baru mulai terlihat jelang akhir tahun.",
    category: "Wisata",
    cover_url: "/images/placeholder-hero.svg",
    alt_text: "Kawasan Malioboro yang sedang direvitalisasi",
    author: "Iftitah Ramadhani",
    published_at: "2026-11-28",
  },
  {
    id: 2,
    slug: "grebeg-maulud-keraton-yogyakarta",
    title: "Grebeg Maulud Keraton Yogyakarta Dihadiri Ribuan Warga",
    excerpt:
      "Tradisi Grebeg Maulud kembali digelar Keraton Yogyakarta. Ribuan warga berebut gunungan di halaman Masjid Gedhe Kauman.",
    category: "Budaya",
    cover_url: "/images/placeholder-card.svg",
    alt_text: "Prosesi Grebeg Maulud di Keraton Yogyakarta",
    author: "Zaenal Wahyudin",
    published_at: "2026-11-25",
  },
  {
    id: 3,
    slug: "ugm-raih-peringkat-asia",
    title: "UGM Raih Peringkat 50 Besar Universitas Terbaik Asia 2026",
    excerpt:
      "Universitas Gadjah Mada berhasil masuk 50 besar universitas terbaik Asia versi QS Rankings 2026, naik 12 peringkat dari tahun lalu.",
    category: "Pendidikan",
    cover_url: "/images/placeholder-card.svg",
    alt_text: "Gedung rektorat Universitas Gadjah Mada",
    author: "M. Idham Kholid",
    published_at: "2026-11-22",
  },
  {
    id: 4,
    slug: "festival-kesenian-yogyakarta-2026",
    title: "Festival Kesenian Yogyakarta 2026 Hadirkan 200 Seniman Lokal",
    excerpt:
      "FKY 2026 resmi dibuka di Taman Budaya Yogyakarta. Dua ratus seniman lokal tampil dalam rangkaian pertunjukan selama dua pekan.",
    category: "Budaya",
    cover_url: "/images/placeholder-card.svg",
    alt_text: "Pertunjukan seni di Festival Kesenian Yogyakarta",
    author: "Arjuna Kilwalaga",
    published_at: "2026-11-20",
  },
  {
    id: 5,
    slug: "wisata-gunung-merapi-dibuka-kembali",
    title: "Jalur Pendakian Gunung Merapi Dibuka Kembali Setelah Enam Bulan",
    excerpt:
      "BPPTKG menyatakan aktivitas Merapi menurun. Jalur pendakian via Selo dan Kinahrejo resmi dibuka kembali mulai 1 Desember 2026.",
    category: "Wisata",
    cover_url: "/images/placeholder-card.svg",
    alt_text: "Puncak Gunung Merapi dari kejauhan",
    author: "Iftitah Ramadhani",
    published_at: "2026-11-18",
  },
  {
    id: 6,
    slug: "pemkot-revitalisasi-malioboro-tahap-dua",
    title: "Pemkot Yogyakarta Umumkan Revitalisasi Malioboro Tahap Dua",
    excerpt:
      "Pemerintah Kota Yogyakarta resmi mengumumkan revitalisasi kawasan Malioboro tahap dua akan dimulai November 2026 dengan anggaran Rp 45 miliar.",
    category: "Umum",
    cover_url: "/images/placeholder-card.svg",
    alt_text: "Suasana Jalan Malioboro Yogyakarta",
    author: "Zaenal Wahyudin",
    published_at: "2026-11-15",
  },
  {
    id: 7,
    slug: "batik-jogja-tembus-pasar-eropa",
    title: "Batik Jogja Tembus Pasar Eropa, Ekspor Naik 40 Persen",
    excerpt:
      "Pengrajin batik Yogyakarta mencatat kenaikan ekspor 40 persen ke pasar Eropa. Motif Parang dan Kawung jadi favorit pembeli mancanegara.",
    category: "Budaya",
    cover_url: "/images/placeholder-card.svg",
    alt_text: "Pengrajin batik di Yogyakarta",
    author: "M. Idham Kholid",
    published_at: "2026-11-12",
  },
  {
    id: 8,
    slug: "sekolah-vokasi-ugm-buka-prodi-baru",
    title: "Sekolah Vokasi UGM Buka Prodi Kecerdasan Buatan Tahun 2027",
    excerpt:
      "Sekolah Vokasi UGM akan membuka program studi Kecerdasan Buatan pada tahun akademik 2027. Pendaftaran dibuka mulai Januari 2027.",
    category: "Pendidikan",
    cover_url: "/images/placeholder-card.svg",
    alt_text: "Kampus Sekolah Vokasi UGM",
    author: "Arjuna Kilwalaga",
    published_at: "2026-11-10",
  },
];
