# Blueprint Pengembangan Backend BPS Sulut (BFF & CMS)

Dokumen ini merupakan panduan langkah demi langkah (blueprint) untuk developer (terutama junior) atau AI agent dalam mengembangkan dan memelihara backend aplikasi.

## Arsitektur Saat Ini
Backend ini menggunakan arsitektur **BFF (Backend-For-Frontend)** ditambah fungsionalitas **CMS**.
- **Framework**: Node.js dengan Express.js dan TypeScript.
- **Tujuan Utama**: 
  1. Mengambil data indikator dari API BPS (Strategic Indicators).
  2. Menggabungkan data BPS dengan **data override manual** dan **data series** yang disimpan di Database lokal/cloud.
  3. Menyediakan format JSON yang bersih untuk dikonsumsi oleh aplikasi Mobile.

## Task List & Pembagian Tugas (Bite-sized Tasks)

### Fase 1: Setup Database (Untuk Manual Override & Series)
Task ini bertujuan untuk menyiapkan database (disarankan PostgreSQL via Supabase/Neon untuk serverless, atau SQLite untuk lokal).

- [ ] **Task 1.1: Install ORM (Prisma)**
  - Jalankan `npm install prisma --save-dev` dan `npm install @prisma/client`.
  - Jalankan `npx prisma init` untuk membuat folder `prisma` dan file `.env`.
- [ ] **Task 1.2: Buat Schema Database**
  - Di dalam `prisma/schema.prisma`, buat model `IndicatorOverride` (id, indicator_id, title, value, unit).
  - Buat model `IndicatorSeries` (id, indicator_id, period_label, value).
- [ ] **Task 1.3: Migrasi Database**
  - Jalankan `npx prisma migrate dev --name init` untuk membuat tabel.

### Fase 2: CRUD Endpoint untuk Admin (CMS)
Task ini membangun endpoint agar pegawai bisa menginput data manual.

- [ ] **Task 2.1: Setup Admin Routes**
  - Buat file `src/routes/admin.ts`.
  - Daftarkan route ini di `src/server.ts` (misal: `app.use('/api/admin', adminRoutes)`).
- [ ] **Task 2.2: Endpoint Get All Indicators**
  - Buat route `GET /indicators` yang mengambil data dasar dari BPS + status apakah data ini sudah di-override di DB.
- [ ] **Task 2.3: Endpoint Update Override**
  - Buat route `POST /indicators/:indicator_id/override`.
  - Terima body `{ value, title, unit }` dan simpan/update ke tabel `IndicatorOverride` via Prisma.
- [ ] **Task 2.4: Endpoint Update Series**
  - Buat route `POST /indicators/:indicator_id/series`.
  - Terima body array of `{ period, value }` dan simpan ke tabel `IndicatorSeries`.

### Fase 3: Integrasi Data (BFF Layer)
Task ini memodifikasi output yang dikirim ke Mobile App.

- [ ] **Task 3.1: Modifikasi `indicatorPoster.ts`**
  - Di dalam `buildPosterPayload`, setelah data didapat dari BPS, query database Prisma untuk mencari override.
  - Jika ada override untuk suatu `indicator_id`, ganti value BPS dengan value dari DB.
- [ ] **Task 3.2: Masukkan Data Series ke Payload**
  - Query tabel `IndicatorSeries`.
  - Sisipkan array `series` ke dalam masing-masing item indikator di JSON output.

### Fase 4: Keamanan (Security)
- [ ] **Task 4.1: Autentikasi Admin**
  - Tambahkan middleware JWT untuk memproteksi `/api/admin/*`.
  - Buat route `POST /api/admin/login` dengan hardcoded admin credentials (atau tabel User jika perlu) yang mengembalikan token JWT.
- [ ] **Task 4.2: Rate Limiting & CORS**
  - (Sudah diimplementasi sebagian di `server.ts`). Pastikan CORS hanya mengizinkan domain admin dan mobile app.

---
**Catatan untuk Developer Junior:**
Kerjakan task di atas secara berurutan. Gunakan TypeScript interfaces untuk semua payload API agar terhindar dari error. Lakukan testing menggunakan Postman atau CURL untuk setiap endpoint yang selesai dibuat.
