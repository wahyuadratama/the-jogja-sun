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

## Setup Database
1. Pastikan Laragon berjalan dan service MySQL aktif
2. Buat database `the_jogja_sun` via phpMyAdmin
3. Import `apps/api/schema.sql` di phpMyAdmin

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
API berjalan di http://localhost:4000

## Build Production Web
```powershell
cd apps\web
npm run build
npm run start
```

## Struktur Monorepo
```
apps/
  web/   — Next.js frontend
  api/   — Express backend + schema.sql
```

## Branch
- `master` — production-ready
- `fase-1-homepage` — homepage (Fase 1)
