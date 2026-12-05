# GeoFace Attend — Sistem Absensi Wajah & GPS Geofencing

Aplikasi absensi karyawan *production-ready* berbasis **Pengenalan Wajah (Face Recognition + Liveness Detection)** dan **Geolokasi (GPS Geofencing)** dengan arsitektur *mobile-first* untuk Portal Karyawan dan *dashboard* manajemen lengkap untuk Admin.

---

## Fitur Utama

### Portal Karyawan (Mobile-First)
- **Registrasi Wajah 3 Sudut (`Face Enrollment`):** Panduan bingkai oval SVG dengan indikator pencahayaan & posisi wajah untuk merekam 3 sampel sudut (lurus, toleh kiri, toleh kanan).
- **Absensi Masuk & Pulang (`Clock-In` / `Clock-Out`):**
  - **Liveness Detection Wajib:** Tantangan acak berbatas waktu 90 detik berbasis *server nonce* sekali pakai (*kedipkan mata 2x* & *tengok kiri/kanan*) untuk mencegah penipuan foto/video *replay*.
  - **Validasi Wajah Server-Side:** Pencocokan jarak *Euclidean* terhadap 3 sampel & centroid di server (`@vladmandic/face-api` 128-dimensi).
  - **GPS Geofencing & Anti-Fake GPS:** Perhitungan jarak rumus **Haversine** di server, pengecekan akurasi GPS, deteksi *impossible travel* (kecepatan perpindahan tidak wajar), serta pencocokan zona waktu perangkat.
- **Riwayat & Pengajuan Izin/Cuti:** Kalender bulanan interaktif, detail bukti foto *selfie*, serta formulir pengajuan Cuti/Izin/Sakit dengan lampiran.

### Dashboard Admin
- **Ringkasan Analitik Real-Time:** Kartu KPI hari ini (Hadir, Terlambat, Belum Absen, Izin/Cuti), grafik tren kehadiran 7 hari terakhir, serta alert antrean approval & anomali GPS.
- **Manajemen Lokasi Kantor (Peta Leaflet / OpenStreetMap):** Klik langsung pada peta untuk menentukan koordinat cabang dan atur radius geofence (meter).
- **Manajemen Shift & Jam Kerja:** Atur jam masuk, jam pulang, dan batas toleransi keterlambatan.
- **Manajemen Karyawan & Approval Wajah:** CRUD karyawan, peninjauan 3 foto sampel registrasi wajah (Approve/Reject), dan reset data biometrik.
- **Log Audit & Export Laporan:** Filter log absensi, tinjau foto bukti & titik lokasi di peta, serta unduh laporan ke **CSV** atau **Excel (.xlsx)**.
- **Pengaturan Anti-Cheat:** Atur ambang *Euclidean distance*, batas akurasi GPS, batas kecepatan perjalanan, dan toggle *Auto-Approve Enrollment (Mode Demo)*.

---

## Persyaratan Sistem
- **Node.js** v20+ (direkomendasikan v20/v22/v26)
- **npm** v10+

---

## Cara Instalasi & Menjalankan Secara Lokal

1. **Salin file environment (sudah tersedia `.env` untuk lokal):**
   ```bash
   cp .env.example .env
   ```
   Sesuaikan `JWT_SECRET` untuk lingkungan produksi.

2. **Instal dependensi (jika belum terinstal):**
   ```bash
   npm install --legacy-peer-deps
   ```

3. **Generate Prisma Client, Migrasi Skema SQLite, & Seeding Data Demo:**
   ```bash
   npx prisma generate
   npx prisma db push
   npx prisma db seed
   ```

4. **Jalankan server development:**
   ```bash
   npm run dev
   ```
   Buka [http://localhost:3000](http://localhost:3000) di browser.

5. **Build produksi:**
   ```bash
   npm run build
   npm run start
   ```

---

## Kredensial Akun Demo (Hasil Seeding)

| Role | Email | Password | Keterangan |
| :--- | :--- | :--- | :--- |
| **Admin HR** | `admin@kantor.id` | `Admin123!` | Akses penuh Dashboard Admin |
| **Karyawan** | `budi@kantor.id` | `Karyawan123!` | Status wajah `UNREGISTERED` (siap uji enrollment) |
| **Karyawan** | `siti@kantor.id` | `Karyawan123!` | Status wajah `APPROVED` + data 7 hari terakhir |
| **Karyawan** | `andi@kantor.id` | `Karyawan123!` | Status wajah `PENDING` (siap uji approval di Admin) |

### Tips Uji Coba Cepat
1. Login sebagai **Admin** (`admin@kantor.id`), buka menu **Lokasi & Geofencing**, klik tombol **"Lokasi Saya"** agar koordinat kantor sesuai dengan lokasi perangkat Anda saat menguji, lalu simpan.
2. Untuk pengujian cepat tanpa approval manual, aktifkan **Auto-Approve Registrasi Wajah (Mode Demo)** di menu **Pengaturan Anti-Cheat** (atau biarkan nonaktif untuk menguji alur persetujuan di menu **Karyawan & Wajah**).
3. Login sebagai **Budi** (`budi@kantor.id`), lakukan **Registrasi Wajah 3 Sudut**, lalu uji **Absen Masuk (Clock-In)** dengan tantangan liveness kedip mata & tengok kepala.

---

## Migrasi ke PostgreSQL (Produksi)
Skema `prisma/schema.prisma` dirancang portabel untuk PostgreSQL. Untuk beralih dari SQLite ke PostgreSQL:
1. Ubah `provider = "sqlite"` menjadi `provider = "postgresql"` pada `prisma/schema.prisma`.
2. Perbarui `DATABASE_URL` di `.env` ke connection string PostgreSQL.
3. Jalankan `npx prisma migrate deploy` dan `npx prisma db seed`.

---

## Verifikasi & Pengujian
```bash
npm run typecheck
npm run lint
npx tsx --test tests/security.test.ts
npm run build
```
