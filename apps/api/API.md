# API The Jogja Sun - Backend Tahap 2A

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

- `q`: pencarian 2-100 karakter pada judul, ringkasan, isi, dan nama penulis.
- `category`: slug kategori aktif.
- `content_type`: `article` atau `video`.
- `page`, `limit`.

Tanpa `q`, urut `published_at` terbaru. Dengan `q`, urut relevansi lalu tanggal. Draft tidak pernah dikembalikan.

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
    "provider": "youtube",
    "external_id": "dQw4w9WgXcQ",
    "embed_url": "https://www.youtube.com/embed/dQw4w9WgXcQ"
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

Editor dapat membuat/mengubah/publish/unpublish semua konten. Editor hanya menghapus draft miliknya sendiri. Admin dapat menghapus konten apa pun.

### Daftar artikel admin

`GET /api/admin/articles?q=&status=&category=&content_type=&author_id=&page=&limit=`

Mengembalikan envelope pagination dan urut `updated_at` terbaru.

Untuk tulis artikel, gunakan `category_id` dengan kategori aktif. Slug kategori digunakan pada filter baca.

Field admin:

- `title`, `excerpt`, `content`, `category_id`, `status`, `published_at`, `cover_url`, `alt_text`
- `content_type: "article" | "video"`
- Artikel video embed: `video_source_type: "embed"` dan `video_url`
- `author_id` hanya dapat diubah admin

Status response create: `201 { "id": 1, "slug": "contoh-artikel" }`.

## Video embed YouTube

Satu-satunya sumber video tahap ini adalah embed YouTube. Host sah: `youtube.com`, `www.youtube.com`, `m.youtube.com`, dan `youtu.be`. Bentuk yang diterima watch, shorts, embed, dan youtu.be. ID harus 11 karakter `[A-Za-z0-9_-]`.

URL mentah dan iframe HTML tidak disimpan. Server menyimpan provider dan external ID, lalu membangun embed canonical.

Artikel `article` menolak seluruh field video. Permintaan `video_source_type: "upload"` ditolak `400`: upload video belum tersedia pada tahap ini.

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
  "by_category": []
}
```

## Rencana upload video 2B

Tahap 2B akan menambah upload MP4 H.264/AAC melalui chunked/resumable upload, maksimum 200MB, poster, status progress, serta kuota storage. Hanya editor/admin. Saat ini fitur tersebut belum diimplementasikan.
