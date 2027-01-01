# API The Jogja Sun - Backend Tahap 2B

## Autentikasi

Login: `POST /api/admin/login` dengan JSON `{ "email": "contoh@example.com", "password": "..." }`.
Gunakan respons `token` sebagai `Authorization: Bearer <token>`.
Token memuat `sub`, `role`, `email`, dan `name`. Pengguna yang dinonaktifkan ditolak `401`; middleware memeriksa status aktif pada setiap request.

Format error umum:

```json
{"error":"Pesan jelas"}
```

Status utama: `400` input tidak valid, `401` tanpa/invalid/tidak aktif, `403` peran tidak cukup, `404` tidak ada, `409` tabrakan unik, `503` database.

## Pagination

Endpoint daftar memakai envelope:

```json
{
  "data": [],
  "pagination": {"page":1,"limit":20,"total":0,"total_pages":0}
}
```

`page` mulai 1, `limit` default 20 dan maksimum 100. Nilai invalid ditolak `400`.
Kontrak Tahap 1 berupa array berubah menjadi envelope di Tahap 2A.

## Publik

### `GET /api/categories`
Tanpa auth. Hanya kategori aktif. Urut `sort_order` lalu nama. Respons memuat `id`, `name`, `slug`, dan `article_count`.

### `GET /api/articles`
Tanpa auth. Query:

- `q`: pencarian substring 2-100 karakter pada judul, ringkasan, isi, dan nama penulis.
- `category`: slug kategori aktif.
- `content_type`: `article` atau `video`.
- `page`, `limit`.

Tanpa `q`, urut `published_at` terbaru. Dengan `q`, artikel yang judulnya cocok diutamakan, lalu ringkasan, lalu tanggal terbaru. Draft tidak pernah dikembalikan. Pencarian memakai substring `LIKE` (bukan FULLTEXT) agar artikel yang baru terbit langsung dapat ditemukan tanpa menunggu optimasi index FTS InnoDB.

Contoh:

```text
GET /api/articles?category=wisata&content_type=article&page=1&limit=20
```

Kategori `video` adalah kategori legacy nonaktif dan tidak diterima untuk filter publik.

### `GET /api/articles/:slug`
Tanpa auth. Hanya published. Detail memuat:

```json
{
  "id": 1,
  "slug": "contoh-artikel",
  "title": "Judul Contoh",
  "category": {"id": 1, "name": "Budaya", "slug": "budaya"},
  "author": "Nama Contoh",
  "content_type": "article",
  "published_at": "2026-01-01 12:00:00"
}
```

Untuk video, respons memuat field `video`:

```json
{
  "video": {
    "source_type": "embed",
    "provider": "youtube",
    "external_id": "dQw4w9WgXcQ",
    "embed_url": "https://www.youtube.com/embed/dQw4w9WgXcQ",
    "stream_url": null
  }
}
```

## Admin

| Endpoint | Akses |
|---|---|
| `GET /api/admin/me` | login |
| `GET/POST/PUT/DELETE /api/admin/users*` | admin |
| `GET /api/admin/categories` | editor/admin |
| `POST/PUT/DELETE /api/admin/categories*` | admin |
| `GET/POST/PUT/DELETE /api/admin/articles*` | login |
| `GET /api/admin/stats` | login |
| `POST /api/admin/upload` | login |
| `/api/admin/video-uploads*` | login |
| `GET/HEAD /api/admin/articles/:id/video` | login |

Editor dapat membuat/mengubah/publish/unpublish semua konten. Editor hanya menghapus draft miliknya sendiri. Admin dapat menghapus konten apa pun.

### Daftar artikel admin

`GET /api/admin/articles?q=&status=&category=&content_type=&author_id=&page=&limit=`

Mengembalikan envelope pagination dan urut `updated_at` terbaru.

Untuk tulis artikel, gunakan `category_id` dengan kategori aktif. Slug kategori digunakan pada filter baca.

Field admin:

- `title`, `excerpt`, `content`, `category_id`, `status`, `published_at`, `cover_url`, `alt_text`
- `content_type: "article" | "video"`
- Artikel video embed: `video_source_type: "embed"` dan `video_url`
- Artikel video upload: `video_source_type: "upload"` dan `video_upload_id` dari upload berstatus `completed`
- Video upload berstatus `published` wajib memiliki `cover_url` sebagai poster
- `author_id` hanya dapat diubah admin

Status response create: `201 { "id": 1, "slug": "contoh-artikel" }`.

## Video embed YouTube

Embed YouTube menerima host `youtube.com`, `www.youtube.com`, `m.youtube.com`, dan `youtu.be`. Bentuk yang diterima watch, shorts, embed, dan youtu.be. ID harus 11 karakter `[A-Za-z0-9_-]`.

URL mentah dan iframe HTML tidak disimpan. Server menyimpan provider dan external ID, lalu membangun embed canonical. Sumber upload dan embed saling eksklusif.

Artikel `article` menolak seluruh field video. Metadata file (path, MIME, ukuran, durasi, dan dimensi) tidak dapat dikirim oleh klien.

## Pengguna

Create: `POST /api/admin/users` dengan `email`, `password`, `role`, dan `display_name`.
Update: `PUT /api/admin/users/:id` untuk nama, role, status aktif, dan password.
Delete: menonaktifkan user, bukan menghapus barisnya.
Admin tidak dapat menonaktifkan atau menurunkan diri sendiri. Admin aktif terakhir dilindungi.

## Kategori

Create/update/delete khusus admin. `DELETE` menonaktifkan kategori yang masih dipakai artikel; kategori tanpa artikel dihapus fisik.

## Statistik

`GET /api/admin/stats` mengembalikan:

```json
{
  "by_status": [],
  "by_content_type": [],
  "by_category": [],
  "video_storage": {
    "used_bytes": 0,
    "quota_bytes": 10737418240,
    "available_bytes": 10737418240,
    "assets_by_status": []
  }
}
```

## Upload MP4 resumable

Hanya MP4 dengan MIME `video/mp4`, maksimum 200 MiB. Finalisasi memakai `ffprobe` bila `FFPROBE_PATH` diisi; jika kosong, backend memakai parser ISO-BMFF bawaan yang membaca box metadata secara random-access dan melewati isi `mdat`. Jika `ffprobe` dipilih tetapi gagal atau menolak file, finalisasi gagal tanpa fallback.

Parser bawaan menerima major brand dan minimal satu compatible brand dari `isom`, `iso2`, `avc1`, `mp41`, atau `mp42`. Parser mewajibkan satu `moov`, satu track video `avc1` dengan `avcC`, maksimal satu track audio `mp4a` dengan `esds` object type AAC (`0x40`), dan minimal satu `mdat`. Box 32-bit dan largesize didukung; size 0 hanya untuk `mdat` terakhir. File fragmented (`moof`/`mvex`) dan track non-video/audio ditolak. Durasi yang disimpan berasal dari `mvhd`; dimensi berasal dari sample entry `avc1` (dimensi coded). Durasi header film, `tkhd`, dan track video harus berbeda paling banyak 2 detik. Parser membatasi ukuran file, jumlah box, kedalaman struktur, dan pembacaan metadata; ia tidak membaca media payload ke memori.

Konfigurasi opsional:

- `VIDEO_UPLOAD_DIR` (default `uploads/videos`): file MP4 final.
- `VIDEO_UPLOAD_CHUNK_DIR` (default `.video-upload-chunks`): chunk sementara; jangan sajikan sebagai static.
- `VIDEO_STORAGE_QUOTA_BYTES` (default 10 GiB): batas gabungan upload aktif, completed, dan attached.
- `FFPROBE_PATH` (opsional): jika diisi, pakai executable ffprobe; jika kosong, pakai parser MP4 bawaan. Nilai ini tidak mengubah `.env` pengguna saat menjalankan test; dapat di-override pada proses API saja.

### Protokol

1. `POST /api/admin/video-uploads` JSON `{ "filename":"clip.mp4", "mime_type":"video/mp4", "size_bytes":123456, "chunk_size":5242880 }`. `chunk_size` opsional, rentang 64 KiB–10 MiB. Respons `201` berisi `upload_id`, `total_chunks`, dan expiry 24 jam.
2. Kirim tiap chunk dengan `PUT /api/admin/video-uploads/:upload_id/chunks/:index`, `Content-Type: application/octet-stream`, dan `X-Chunk-SHA256: <sha256-hex>`. Ukuran chunk harus tepat sesuai sesi; pengiriman ulang chunk identik idempotent, sedangkan isi berbeda untuk index sama menghasilkan `409`.
3. Resume/status: `GET /api/admin/video-uploads/:upload_id` mengembalikan status dan `received_chunks`.
4. Finalisasi: `POST /api/admin/video-uploads/:upload_id/complete`. Semua chunk harus tersedia. Respons memuat SHA-256, metadata media, dan `validator` (`ffprobe` atau `builtin-mp4-parser`). Jika finalisasi gagal, sesi dapat dicoba lagi selama masih berlaku.
5. Lampirkan saat membuat artikel dengan `content_type:"video"`, `video_source_type:"upload"`, dan `video_upload_id`. Aset completed hanya dapat dipakai sekali dan harus dimiliki pengguna yang login (admin dapat mengambil alih aset pengguna lain). Gunakan `cover_url` untuk poster sebelum publish.
6. Sesi yang belum dipasang dapat dibatalkan dengan `DELETE /api/admin/video-uploads/:upload_id`. Aset attached harus dilepas dengan mengubah/menghapus artikel, bukan endpoint sesi.

### Streaming

- Published video upload tersedia di `GET/HEAD /api/articles/:slug/video` tanpa auth.
- Preview draft tersedia di `GET/HEAD /api/admin/articles/:id/video` dengan auth.
- Mendukung satu byte range (`Range: bytes=start-end` atau suffix range), respons `206` dengan `Content-Range`; range tak valid/tidak tersedia menghasilkan `416`.
- File video tidak disajikan melalui static `/uploads`. Jangan memetakan direktori upload video ke web server static.
- `/api/admin/stats` melaporkan pemakaian kuota dan jumlah/ukuran aset menurut status.

### Cleanup

Jalankan dry-run terlebih dahulu dari `apps/api`:

```powershell
npm run cleanup:video-uploads
```

Hanya setelah memeriksa kandidat, jalankan `npm run cleanup:video-uploads -- --apply`. Script tidak memilih aset attached dan membatasi penghapusan ke path di direktori video yang dikonfigurasi. Sesi upload kedaluwarsa setelah 24 jam; file completed yang tidak terpasang dipertahankan 7 hari sebelum menjadi kandidat.
