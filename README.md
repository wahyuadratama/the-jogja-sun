# The Jogja Sun

Portal berita Yogyakarta. Stack: Next.js (App Router, TypeScript) + Express + MariaDB.

## Tim
- Iftitah Ramadhani
- Zaenal Wahyudin
- M. Idham Kholid
- Arjuna Kilwalaga

## Prasyarat
- Node.js 20+
- Laragon (MariaDB + phpMyAdmin)

## Fitur
- Publik: homepage (hero, grid, pagination, pencarian, filter video), detail artikel/video (`/artikel/[slug]`), halaman kategori (`/kategori/[slug]`)
- Admin (`/admin/login`): dashboard statistik, CRUD berita, upload cover, artikel video embed YouTube, upload video MP4 resumable (chunk, maks. 200 MiB), manajemen kategori, manajemen pengguna (peran editor/admin)
- API: lihat `apps/api/API.md`

## Setup Database
1. Pastikan Laragon berjalan dan service MySQL aktif
2. Buat database `the_jogja_sun` via phpMyAdmin
3. Import `apps/api/schema.sql` di phpMyAdmin (skema final; untuk instalasi baru **tidak** perlu menjalankan migrasi)

Database lama (sebelum Backend Tahap 2A/2B) dimigrasikan dari `apps/api`:

```powershell
cd apps\api
npm run migrate
```

Perintah migrasi menerapkan `migrations/002_backend_stage2a.sql` dan `003_backend_stage2b.sql` yang belum tercatat di tabel `schema_migrations`. Jangan jalankan migrasi pada database yang baru di-import dari `schema.sql`.

## Setup Environment
Salin file contoh lalu isi nilainya:

```powershell
Copy-Item apps\api\.env.example apps\api\.env
Copy-Item apps\web\.env.example apps\web\.env
```

- `apps/api/.env`: `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `JWT_SECRET` (**wajib minimal 32 karakter**), `FRONTEND_ORIGIN`, konfigurasi video (`VIDEO_UPLOAD_DIR`, `VIDEO_UPLOAD_CHUNK_DIR`, `VIDEO_STORAGE_QUOTA_BYTES`, `FFPROBE_PATH` opsional)
- `apps/web/.env`: `NEXT_PUBLIC_API_URL` (default `http://localhost:4000`)

## Buat Akun Admin Pertama
Dari `apps/api`, jalankan `npm run seed:admin` lalu isi prompt nama, email, dan password interaktif.

## Menjalankan Web (Next.js)
```powershell
cd apps\web
npm install
npm run dev
```
Buka http://localhost:3000

## Menjalankan API (Express)
```powershell
cd apps\api
npm install
npm run dev
```
API berjalan di http://localhost:4000 (`GET /health` untuk cek status)

## Build Production
API:
```powershell
cd apps\api
npm run build
npm run start
```

Web:
```powershell
cd apps\web
npm run build
npm run start
```

Catatan production:
- Atur `FRONTEND_ORIGIN` (API) dan `NEXT_PUBLIC_API_URL` (web) ke origin publik yang benar.
- File video hasil upload tidak disajikan sebagai static `/uploads`; streaming hanya lewat endpoint video di API.
- Kebijakan fallback data contoh: di development, halaman publik memakai artikel contoh bila API tidak tersedia (ada banner "Mode pengembangan"); di **production** fallback dimatikan — halaman menampilkan keadaan kosong bila API mati.

## Cleanup Video Upload
Dari `apps\api`, dry-run terlebih dahulu, periksa kandidat, baru terapkan:

```powershell
npm run cleanup:video-uploads
npm run cleanup:video-uploads -- --apply
```

## Testing
- Parser MP4 (tanpa database): dari `apps\api`, `npm run test:mp4`
- Test E2E backend (butuh Laragon/MySQL **dan** API berjalan di `localhost:4000`):
  - `apps\api\test-backend-tahap1.ps1` — interaktif, memprompt email/password admin
  - `apps\api\test-backend-tahap2a.ps1` — interaktif, memprompt admin dan editor tes
  - `apps\api\test-backend-tahap2b.ps1` — menerima parameter `-Email`, `-Password`, `-VideoPath`, `-PosterPath`

## Struktur Monorepo
```
apps/
  web/   — Next.js frontend
  api/   — Express backend + schema.sql + migrations/
```

## Branch
- `master` — production-ready
- `fase-1-homepage` — homepage (Fase 1)
- `fase-2-detail-kategori-api` — detail artikel & kategori (Fase 2)
- `fase-3-admin-panel` — admin panel, video, pengguna & kategori (Fase 3 + Backend Tahap 1/2A/2B)
