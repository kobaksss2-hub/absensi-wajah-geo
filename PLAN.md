# Rencana Arsitektur & Implementasi (`PLAN.md`)
## Sistem Absensi Karyawan Berbasis Pengenalan Wajah (*Face Recognition*) & Geolokasi (*GPS Geofencing*)

**Direktori Proyek Usulan:** `C:\Users\ASUS\absensi-wajah-geo`  
**Target Kualitas:** Siap Produksi (*Production-Ready*), Mobile-First untuk Karyawan, Desktop Dashboard untuk Admin, Aman dengan Validasi Server-Side Berlapis.

---

## 1. Ringkasan Arsitektur & Tech Stack

| Layer | Teknologi Pilihan | Alasan Pemilihan & Peran |
| :--- | :--- | :--- |
| **Framework Full-Stack** | **Next.js 15/16 (App Router) + TypeScript** | SSR/CSR fleksibel, Route Handlers REST API terpadu, Middleware untuk proteksi rute berbasis JWT Cookie. |
| **UI & Styling** | **Tailwind CSS + Shadcn UI + Lucide Icons + Sonner** | Komponen aksesibel, konsisten, responsif *mobile-first*, *loading skeleton*, dan *toast notification* (tanpa `alert()`/`confirm()` bawaan browser). |
| **Grafik Analitik** | **Recharts** (atau komponen chart responsif SVG) | Visualisasi tren kehadiran 7 hari terakhir di Dashboard Admin. |
| **Face Recognition & Liveness** | **`@vladmandic/face-api` (Browser) + Server Matching (Node.js)** | Menyediakan deteksi wajah, 68 *facial landmarks* (untuk analisis EAR kedip mata, pose kepala kiri/kanan, dan posisi bingkai oval), serta ekstraksi *face descriptor* 128-dimensi dalam satu pipeline lokal (`public/models/`). Pencocokan *Euclidean distance* dilakukan mutlak di server. |
| **Peta & Geofencing** | **Leaflet + `react-leaflet` + OpenStreetMap Tiles** | Gratis tanpa kartu kredit/API key. Interaktif di Admin (klik peta untuk set koordinat & lingkaran radius) dan preview lokasi pada log audit/absen karyawan (di-load via `next/dynamic` dengan `ssr: false`). |
| **Validasi Schema** | **Zod** | Validasi ketat seluruh payload API, query parameter, environment, dan form client-server. |
| **Database & ORM** | **Prisma ORM + SQLite** (siap migrasi ke **PostgreSQL**) | Setup lokal nol-konfigurasi dengan SQLite, desain skema portabel agar tinggal mengganti `provider = "postgresql"` dan `DATABASE_URL` untuk produksi. |
| **Autentikasi & Keamanan** | **`jose` (JWT HTTP-only Cookie) + `bcryptjs`** | Token JWT ditandatangani dengan `HS256` dalam cookie `HttpOnly`, `SameSite=Lax`, mendukung verifikasi di Edge Middleware maupun Node Route Handlers. |
| **Export Laporan** | **CSV UTF-8 (with BOM) + Generator `.xlsx` (`exceljs` / `xlsx` aman)** | Ekspor data log absensi terfilter yang langsung rapi dibuka di Microsoft Excel. |

---

## 2. Struktur Folder Proyek

```text
absensi-wajah-geo/
├── prisma/
│   ├── schema.prisma               # Skema database portabel (SQLite -> PostgreSQL)
│   └── seed.ts                     # Seeder akun default, kantor, shift, & data 7 hari
├── public/
│   ├── models/                     # Model bobot @vladmandic/face-api (disajikan lokal)
│   │   ├── ssd_mobilenetv1_model-* # Atau tiny_face_detector_model-* (ringan untuk HP)
│   │   ├── face_landmark_68_model-*
│   │   └── face_recognition_model-*
│   └── manifest.webmanifest        # Metadata PWA-ready untuk pengalaman mobile
├── storage/
│   └── uploads/                    # Penyimpanan foto selfie & enrollment (non-public!)
│       ├── enrollments/            # Foto 3 sudut registrasi wajah
│       ├── attendance/             # Foto bukti clock-in & clock-out
│       └── leaves/                 # Lampiran surat izin/sakit (opsional)
├── src/
│   ├── middleware.ts               # Guard autentikasi JWT cookie & RBAC route redirect
│   ├── app/
│   │   ├── layout.tsx              # Root layout, Font, Toaster (Sonner), Theme
│   │   ├── page.tsx                # Redirect otomatis sesuai role (/employee atau /admin)
│   │   ├── (auth)/
│   │   │   └── login/page.tsx      # Halaman login modern + tombol isi demo cepat
│   │   ├── (employee)/             # Portal Karyawan (Mobile-First + Bottom Nav)
│   │   │   ├── layout.tsx          # Shell mobile (header ringkas + bottom navigation bar)
│   │   │   ├── employee/
│   │   │   │   ├── page.tsx        # Beranda: status absen hari ini, jam real-time, shortcut
│   │   │   │   ├── attendance/page.tsx # Kamera Liveness + GPS Geofencing Clock-In/Out
│   │   │   │   ├── enroll/page.tsx # Registrasi wajah 3 sudut (lurus, kiri, kanan)
│   │   │   │   ├── history/page.tsx# Kalender & daftar riwayat bulanan + detail bukti
│   │   │   │   └── leave/page.tsx  # Form pengajuan & status izin/cuti/sakit
│   │   ├── (admin)/                # Dashboard Admin (Desktop Sidebar + Topbar)
│   │   │   ├── layout.tsx          # Shell admin responsif (sidebar + header)
│   │   │   └── admin/
│   │   │       ├── page.tsx        # Analitik real-time, kartu KPI, grafik tren 7 hari
│   │   │       ├── offices/page.tsx# Manajemen cabang & peta geofencing Leaflet interaktif
│   │   │       ├── shifts/page.tsx # Manajemen jadwal shift & toleransi keterlambatan
│   │   │       ├── employees/page.tsx # CRUD karyawan, reset biometrik, approval wajah
│   │   │       ├── logs/page.tsx   # Audit log absensi, filter, peta, selfie, Export CSV/XLSX
│   │   │       ├── leaves/page.tsx # Persetujuan pengajuan izin/cuti/sakit
│   │   │       └── settings/page.tsx # Pengaturan anti-cheat & mode demo/auto-approve
│   │   └── api/
│   │       ├── health/route.ts
│   │       ├── auth/
│   │       │   ├── login/route.ts
│   │       │   ├── logout/route.ts
│   │       │   └── me/route.ts
│   │       ├── files/[...path]/route.ts # Endpoint terautentikasi untuk serving foto selfie
│   │       ├── employee/
│   │       │   ├── dashboard/route.ts
│   │       │   ├── enroll/route.ts
│   │       │   ├── attendance/
│   │       │   │   ├── challenge/route.ts # Terbitkan liveness challenge token (nonce)
│   │       │   │   ├── clock-in/route.ts
│   │       │   │   ├── clock-out/route.ts
│   │       │   │   └── history/route.ts
│   │       │   └── leaves/route.ts
│   │       └── admin/
│   │           ├── analytics/route.ts
│   │           ├── offices/route.ts & [id]/route.ts
│   │           ├── shifts/route.ts & [id]/route.ts
│   │           ├── employees/route.ts & [id]/route.ts
│   │           ├── employees/[id]/face-approve/route.ts
│   │           ├── employees/[id]/face-reset/route.ts
│   │           ├── logs/route.ts
│   │           ├── logs/export/route.ts
│   │           ├── leaves/route.ts & [id]/route.ts
│   │           └── settings/route.ts
│   ├── components/
│   │   ├── ui/                     # Komponen Shadcn UI (Button, Card, Dialog, Table, Badge, Skeleton, dll.)
│   │   ├── shared/
│   │   │   ├── StatusBadge.tsx     # Badge status seragam (Hadir, Terlambat, Izin, dll.)
│   │   │   ├── ConfirmDialog.tsx   # Dialog konfirmasi non-blocking pengganti confirm()
│   │   │   └── LeafletMap.tsx      # Komponen peta Leaflet dinamis (marker, circle radius, click handler)
│   │   ├── face/
│   │   │   ├── FaceCameraGuide.tsx # Engine kamera + overlay SVG oval + lighting & pose check
│   │   │   ├── LivenessScanner.tsx # State machine tantangan acak (kedip 2x / tengok kiri/kanan)
│   │   │   └── FaceEnrollmentFlow.tsx # Flow 3 sampel sudut wajah
│   │   ├── employee/
│   │   │   ├── MobileBottomNav.tsx
│   │   │   └── AttendanceHistoryCalendar.tsx
│   │   └── admin/
│   │       ├── AdminSidebar.tsx
│   │       ├── AttendanceTrendChart.tsx
│   │       ├── OfficeMapEditor.tsx
│   │       ├── FaceApprovalModal.tsx
│   │       └── AttendanceDetailModal.tsx
│   ├── lib/
│   │   ├── prisma.ts               # Singleton PrismaClient
│   │   ├── auth.ts                 # Sign/Verify JWT, cookie helpers, getCurrentUser()
│   │   ├── storage.ts              # Simpan & baca file gambar base64/buffer secara aman (anti path-traversal)
│   │   ├── geo.ts                  # Rumus Haversine, cek akurasi GPS, cek kecepatan perpindahan, cek timezone
│   │   ├── face-server.ts          # Validasi descriptor 128-d, hitung Euclidean distance & similarity %
│   │   ├── time.ts                 # Helper timezone kantor (dateKey YYYY-MM-DD, hitung keterlambatan)
│   │   ├── rate-limit.ts           # Rate limiter in-memory sederhana untuk endpoint sensitif
│   │   └── validators/             # Kumpulan Zod schemas per domain (auth, office, shift, attendance, leave)
│   └── types/
│       └── index.ts                # Shared TypeScript interfaces & constants
├── .env.example
├── next.config.ts
├── package.json
├── tsconfig.json
└── README.md
```

---

## 3. Skema Database (`prisma/schema.prisma`)

> **Catatan Portabilitas SQLite -> PostgreSQL:**  
> Pada Prisma dengan konektor `sqlite`, tipe native `enum` tidak didukung oleh SQLite. Oleh karena itu, seluruh kolom status/role menggunakan tipe `String` yang divalidasi ketat dengan **Zod** dan konstanta TypeScript di aplikasi, sedangkan array vektor wajah 128-dimensi disimpan dalam kolom teks JSON terstruktur. Dengan pendekatan ini, migrasi ke PostgreSQL cukup mengubah `provider = "postgresql"` dan `DATABASE_URL` tanpa merombak model bisnis.

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

model OfficeLocation {
  id           String   @id @default(cuid())
  code         String   @unique
  name         String
  address      String
  latitude     Float
  longitude    Float
  radiusMeters Int      @default(100)
  timezone     String   @default("Asia/Jakarta")
  isActive     Boolean  @default(true)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  users          User[]
  attendanceLogs AttendanceLog[]
}

model WorkShift {
  id                         String   @id @default(cuid())
  name                       String   @unique
  startTime                  String   // Format "HH:mm", mis. "08:00"
  endTime                    String   // Format "HH:mm", mis. "17:00"
  lateToleranceMinutes       Int      @default(15)
  earlyLeaveToleranceMinutes Int      @default(0)
  isDefault                  Boolean  @default(false)
  isActive                   Boolean  @default(true)
  createdAt                  DateTime @default(now())
  updatedAt                  DateTime @updatedAt

  users          User[]
  attendanceLogs AttendanceLog[]
}

model User {
  id                  String    @id @default(cuid())
  employeeCode        String    @unique
  name                String
  email               String    @unique
  passwordHash        String
  role                String    @default("EMPLOYEE") // ADMIN | EMPLOYEE
  department          String    @default("Umum")
  position            String    @default("Staf")
  phone               String?
  isActive            Boolean   @default(true)

  // Status Biometrik Wajah
  faceStatus          String    @default("UNREGISTERED") // UNREGISTERED | PENDING | APPROVED | REJECTED
  faceRejectionReason String?
  faceEnrolledAt      DateTime?
  faceApprovedAt      DateTime?
  faceApprovedById    String?

  officeId            String?
  office              OfficeLocation? @relation(fields: [officeId], references: [id], onDelete: SetNull)

  shiftId             String?
  shift               WorkShift?      @relation(fields: [shiftId], references: [id], onDelete: SetNull)

  createdAt           DateTime  @default(now())
  updatedAt           DateTime  @updatedAt

  faceProfile         FaceProfile?
  attendanceLogs      AttendanceLog[]
  leaveRequests       LeaveRequest[]      @relation("EmployeeLeaves")
  reviewedLeaves      LeaveRequest[]      @relation("ReviewedLeaves")
  livenessChallenges  LivenessChallenge[]
  auditLogs           AuditLog[]

  @@index([role, isActive])
  @@index([faceStatus])
}

model FaceProfile {
  id              String   @id @default(cuid())
  userId          String   @unique
  user            User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  // JSON berisi { samples: number[][], centroid: number[], version: string }
  // samples = 3 descriptor 128-dimensi (lurus, kiri, kanan)
  descriptorsJson String
  sampleFrontUrl  String
  sampleLeftUrl   String
  sampleRightUrl  String
  modelVersion    String   @default("vladmandic-face-api-v1")

  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
}

model LivenessChallenge {
  id             String    @id @default(cuid())
  userId         String
  user           User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  nonce          String    @unique
  actionType     String    // CLOCK_IN | CLOCK_OUT
  // JSON array tantangan acak berurutan, mis. ["BLINK_TWICE", "TURN_LEFT"]
  challengesJson String
  expiresAt      DateTime
  usedAt         DateTime?
  createdAt      DateTime  @default(now())

  @@index([userId, actionType, expiresAt])
}

model AttendanceLog {
  id                    String         @id @default(cuid())
  userId                String
  user                  User           @relation(fields: [userId], references: [id], onDelete: Cascade)
  officeId              String
  office                OfficeLocation @relation(fields: [officeId], references: [id], onDelete: Restrict)
  shiftId               String?
  shift                 WorkShift?     @relation(fields: [shiftId], references: [id], onDelete: SetNull)

  // Tanggal kerja dalam format "YYYY-MM-DD" sesuai timezone kantor
  dateKey               String
  status                String         // PRESENT | LATE | LEAVE | PERMIT | SICK | ABSENT

  // Detail Clock-In
  clockInAt             DateTime?
  clockInLat            Float?
  clockInLng            Float?
  clockInAccuracy       Float?
  clockInDistanceMeters Float?
  clockInFaceSimilarity Float?         // Persentase 0 - 100
  clockInFaceDistance   Float?         // Jarak Euclidean (mis. 0.34)
  clockInPhotoUrl       String?
  clockInLivenessPassed Boolean        @default(false)
  clockInLivenessType   String?
  clockInDeviceTimezone String?
  clockInIp             String?
  clockInUserAgent      String?
  clockInSuspicious     Boolean        @default(false)
  clockInAnomalyNotes   String?

  // Detail Clock-Out
  clockOutAt             DateTime?
  clockOutLat            Float?
  clockOutLng            Float?
  clockOutAccuracy       Float?
  clockOutDistanceMeters Float?
  clockOutFaceSimilarity Float?
  clockOutFaceDistance   Float?
  clockOutPhotoUrl       String?
  clockOutLivenessPassed Boolean       @default(false)
  clockOutLivenessType   String?
  clockOutDeviceTimezone String?
  clockOutIp             String?
  clockOutUserAgent      String?
  clockOutSuspicious     Boolean       @default(false)
  clockOutAnomalyNotes   String?

  lateMinutes           Int            @default(0)
  workDurationMinutes   Int            @default(0)
  notes                 String?

  createdAt             DateTime       @default(now())
  updatedAt             DateTime       @updatedAt

  @@unique([userId, dateKey])
  @@index([dateKey, status])
  @@index([officeId, dateKey])
}

model LeaveRequest {
  id            String    @id @default(cuid())
  userId        String
  user          User      @relation("EmployeeLeaves", fields: [userId], references: [id], onDelete: Cascade)
  type          String    // LEAVE | PERMIT | SICK
  startDate     String    // YYYY-MM-DD
  endDate       String    // YYYY-MM-DD
  reason        String
  attachmentUrl String?
  status        String    @default("PENDING") // PENDING | APPROVED | REJECTED
  reviewedById  String?
  reviewedBy    User?     @relation("ReviewedLeaves", fields: [reviewedById], references: [id], onDelete: SetNull)
  reviewedAt    DateTime?
  reviewNote    String?

  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt

  @@index([userId, status])
  @@index([startDate, endDate])
}

model SystemSetting {
  key       String   @id
  value     String
  updatedAt DateTime @updatedAt
}

model AuditLog {
  id           String   @id @default(cuid())
  actorId      String?
  actor        User?    @relation(fields: [actorId], references: [id], onDelete: SetNull)
  action       String   // FACE_APPROVED | FACE_REJECTED | FACE_RESET | OFFICE_UPDATED | GPS_ANOMALY_BLOCKED | ...
  targetType   String
  targetId     String?
  metadataJson String?
  ipAddress    String?
  createdAt    DateTime @default(now())

  @@index([action, createdAt])
}
```

---

## 4. Spesifikasi Endpoint REST API

Seluruh endpoint mengembalikan format JSON terstandar:
- **Sukses:** `{ success: true, data: ..., message?: string }`
- **Error:** `{ success: false, error: { code: string, message: string, details?: unknown } }`

### A. Autentikasi & File Terproteksi
| Method | Endpoint | Akses | Deskripsi & Validasi |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Publik (Rate-limited) | Validasi `email` & `password` (Zod), verifikasi hash bcrypt, set HTTP-only JWT cookie (`absensi_session`). |
| `POST` | `/api/auth/logout` | Authenticated | Menghapus HTTP-only cookie sesi. |
| `GET` | `/api/auth/me` | Authenticated | Mengembalikan profil user aktif + info kantor, shift, & `faceStatus`. |
| `GET` | `/api/files/[...path]` | Authenticated | Menyajikan foto dari `storage/uploads/` dengan proteksi path-traversal: `EMPLOYEE` hanya boleh mengakses fotonya sendiri; `ADMIN` boleh mengakses semua foto audit. |

### B. Portal Karyawan (`/api/employee/...`)
| Method | Endpoint | Akses | Deskripsi & Validasi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/employee/dashboard` | `EMPLOYEE` / `ADMIN` | Data status absensi hari ini (`clockInAt`, `clockOutAt`, `status`), info kantor (koordinat & radius), jadwal shift, dan ringkasan bulan berjalan. |
| `POST` | `/api/employee/enroll` | `EMPLOYEE` | Menerima 3 sampel (`front`, `left`, `right`) berisi `descriptor: number[128]` + `imageBase64`. Validasi panjang descriptor = 128, simpan foto ke `storage/uploads/enrollments/`, hitung centroid, set `faceStatus = PENDING` (atau `APPROVED` jika pengaturan `autoApproveFaceEnrollment = true`). |
| `POST` | `/api/employee/attendance/challenge` | `EMPLOYEE` | Menerbitkan tantangan liveness acak (`nonce`, 2 aksi dari pool `["BLINK_TWICE", "TURN_LEFT", "TURN_RIGHT"]`, masa berlaku 90 detik) untuk `CLOCK_IN` atau `CLOCK_OUT`. |
| `POST` | `/api/employee/attendance/clock-in` | `EMPLOYEE` | Validasi Zod + cek status wajah `APPROVED` + validasi nonce liveness (belum dipakai & belum expired) + cek belum clock-in hari ini + **Haversine geofencing** + **Anti-Fake GPS checks** + **Server-side Euclidean distance matching** + simpan foto bukti + hitung keterlambatan berdasarkan `WorkShift`. |
| `POST` | `/api/employee/attendance/clock-out` | `EMPLOYEE` | Alur validasi identik dengan `clock-in`, memastikan sudah `clock-in` hari ini dan belum `clock-out`, lalu menghitung `workDurationMinutes`. |
| `GET` | `/api/employee/attendance/history` | `EMPLOYEE` | Query `?month=YYYY-MM`. Mengembalikan rekap harian, statistik bulanan (Hadir, Terlambat, Izin, Cuti, Sakit, Alpa), dan detail bukti absen. |
| `GET` | `/api/employee/leaves` | `EMPLOYEE` | Daftar pengajuan izin/cuti/sakit pribadi. |
| `POST` | `/api/employee/leaves` | `EMPLOYEE` | Pengajuan baru (`type`, `startDate`, `endDate`, `reason`, optional `attachmentBase64`). Validasi `endDate >= startDate` dan tidak bentrok dengan pengajuan disetujui. |

### C. Dashboard Admin (`/api/admin/...`)
| Method | Endpoint | Akses | Deskripsi & Validasi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/analytics` | `ADMIN` | Statistik hari ini (Total Aktif, Hadir, Terlambat, Belum Absen, Izin/Cuti, Anomali GPS), tren kehadiran 7 hari terakhir, daftar antrean approval wajah & izin pending. |
| `GET` / `POST` | `/api/admin/offices` | `ADMIN` | List & tambah cabang kantor (`name`, `code`, `address`, `latitude`, `longitude`, `radiusMeters`, `timezone`). |
| `PATCH` / `DELETE` | `/api/admin/offices/[id]` | `ADMIN` | Update koordinat/radius/status atau hapus cabang (tolak hapus jika masih punya log atau arsipkan via `isActive = false`). |
| `GET` / `POST` | `/api/admin/shifts` | `ADMIN` | List & tambah jadwal shift (`name`, `startTime`, `endTime`, `lateToleranceMinutes`, `isDefault`). |
| `PATCH` / `DELETE` | `/api/admin/shifts/[id]` | `ADMIN` | Update atau nonaktifkan shift. |
| `GET` / `POST` | `/api/admin/employees` | `ADMIN` | List (filter search, office, faceStatus) & tambah karyawan baru (auto-hash password). |
| `PATCH` / `DELETE` | `/api/admin/employees/[id]` | `ADMIN` | Edit data karyawan, assign cabang & shift, aktif/nonaktif akun. |
| `POST` | `/api/admin/employees/[id]/face-approve` | `ADMIN` | Setujui (`APPROVED`) atau tolak (`REJECTED` + alasan) registrasi wajah karyawan; catat `AuditLog`. |
| `POST` | `/api/admin/employees/[id]/face-reset` | `ADMIN` | Hapus `FaceProfile` lama dan kembalikan `faceStatus = UNREGISTERED` agar karyawan dapat mendaftarkan ulang wajahnya; catat `AuditLog`. |
| `GET` | `/api/admin/logs` | `ADMIN` | Filter log absensi (`from`, `to`, `officeId`, `status`, `suspiciousOnly`, `search`, paginasi). |
| `GET` | `/api/admin/logs/export` | `ADMIN` | Export log terfilter dalam format `?format=csv` (UTF-8 BOM) atau `?format=xlsx`. |
| `GET` | `/api/admin/leaves` | `ADMIN` | Daftar seluruh pengajuan izin/cuti/sakit karyawan dengan filter status. |
| `PATCH` | `/api/admin/leaves/[id]` | `ADMIN` | Setujui/tolak pengajuan. Jika `APPROVED`, otomatis sinkronkan/buat entri `AttendanceLog` status `LEAVE`/`PERMIT`/`SICK` pada rentang tanggal tersebut (hari kerja). |
| `GET` / `PATCH` | `/api/admin/settings` | `ADMIN` | Kelola konfigurasi sistem (`autoApproveFaceEnrollment`, `faceDistanceThreshold`, `maxGpsAccuracyMeters`, `maxTravelSpeedKmh`, `enforceTimezoneMatch`). |

---

## 5. Alur Keamanan & Mekanisme Anti-Kecurangan

### 5.1. Face Recognition & Liveness Detection (Anti-Foto / Anti-Video Replay)
1. **Enrollment 3 Sudut (`FaceEnrollmentFlow`):**
   - Kamera menampilkan *oval guide* SVG di tengah layar.
   - Pemeriksaan pra-ambil di browser: (a) ukuran *bounding box* wajah memadai (tidak terlalu jauh/terpotong), (b) wajah berada di dalam area oval, (c) kecerahan frame (*mean luminance* kanal canvas) berada dalam rentang aman (`45 - 235`) agar tidak gelap/overexposed.
   - Pengambilan 3 sampel terpandu berdasarkan estimasi *yaw* dari *68 facial landmarks* (rasio jarak hidung ke mata kiri vs kanan):
     1. **Lurus (Frontal):** rasio simetris (`0.42 - 0.58`)
     2. **Menoleh Kiri:** rasio condong ke sisi kiri
     3. **Menoleh Kanan:** rasio condong ke sisi kanan
   - Ketiga descriptor 128-dimensi + centroidnya dikirim ke server bersama 3 foto sampel.
2. **Tantangan Liveness Dinamis Berbatas Waktu (`LivenessChallenge`):**
   - Sebelum kamera absensi memulai verifikasi, klien memanggil `POST /api/employee/attendance/challenge`.
   - Server menghasilkan `nonce` acak satu kali pakai (*single-use*) berlaku **90 detik** berisi 2 tantangan acak, misalnya `["BLINK_TWICE", "TURN_RIGHT"]`.
   - Di browser (`LivenessScanner`), `@vladmandic/face-api` berjalan real-time (tiap ~120ms):
     - **Kedip Mata (`BLINK_TWICE`):** Menghitung *Eye Aspect Ratio (EAR)* dari landmark mata kiri (titik 36–41) & kanan (42–47). Satu kedipan tercatat saat EAR turun di bawah ambang (`< 0.22`) lalu kembali naik (`> 0.25`), dan harus terjadi 2 kali.
     - **Tengok Kepala (`TURN_LEFT` / `TURN_RIGHT`):** Menghitung perpindahan posisi horizontal ujung hidung relatif terhadap garis tengah kedua mata/pipi melewati ambang deviasi sudut tertentu.
   - Hanya setelah semua tantangan selesai dalam jendela waktu yang sama pada satu sesi kamera, tombol konfirmasi/otomatis capture mengambil foto *selfie* menghadap depan dan mengekstrak *face descriptor* 128-dimensi.
3. **Pencocokan Wajah di Sisi Server (`src/lib/face-server.ts`):**
   - Server **tidak pernah** mempercayai skor kecocokan dari client.
   - Server memvalidasi ulang `nonce` (ada, milik user tersebut, belum `usedAt`, belum kadaluarsa) dan langsung menandainya terpakai (`usedAt = now()`).
   - Server menghitung **jarak Euclidean** antara `incomingDescriptor` dan ke-3 sampel + centroid milik user di `FaceProfile`, lalu mengambil jarak minimum (`minDistance`):
     $$d(\mathbf{p}, \mathbf{q}) = \sqrt{\sum_{i=1}^{128} (p_i - q_i)^2}$$
   - Ambang batas default: **`minDistance <= 0.48`** (dapat dikonfigurasi Admin di `SystemSetting`).
   - Konversi ke persentase kemiripan informatif untuk audit UI: `similarity = clamp((1 - minDistance / 0.8) * 100, 0, 100)` atau skala terkalibrasi, dan tolak dengan HTTP `422` beserta pesan jelas (*"Wajah tidak cocok (skor 48%). Pastikan pencahayaan cukup dan tidak memakai masker/kacamata hitam."*) jika gagal.

### 5.2. Geofencing & Anti-Fake GPS (Validasi Server-Side)
1. **Rumus Haversine Mutlak di Server (`src/lib/geo.ts`):**
   - Menghitung jarak bola bumi ($R = 6.371.000\text{ m}$) antara koordinat karyawan $(\phi_1, \lambda_1)$ dan koordinat cabang kantor $(\phi_2, \lambda_2)$:
     $$a = \sin^2\left(\frac{\Delta\phi}{2}\right) + \cos(\phi_1)\cos(\phi_2)\sin^2\left(\frac{\Delta\lambda}{2}\right), \quad d = 2R \cdot \text{atan2}(\sqrt{a}, \sqrt{1-a})$$
   - Jika `distanceMeters > office.radiusMeters`, tolak absensi dengan pesan spesifik: *"Anda berada 240m dari Kantor Pusat, maksimal radius yang diizinkan adalah 100m."*
2. **Deteksi Anomali Lokasi (4 Lapis):**
   - **Validasi Akurasi GPS (`accuracy`):**
     - Tolak jika `accuracy > maxGpsAccuracyMeters` (default `150m` — sinyal terlalu kabur/berbasis IP kasar) dengan pesan *"Sinyal GPS kurang akurat (±320m). Aktifkan GPS presisi tinggi dan coba di area terbuka."*
     - Flag mencurigakan (`isSuspicious = true`) jika `accuracy <= 0` atau angka bulat sangat sempurna berulang (indikasi injeksi mock GPS).
   - **Deteksi Kecepatan Perpindahan Tidak Wajar (*Impossible Travel*):**
     - Cek log absensi terakhir user (dalam 24 jam terakhir). Jika jarak perpindahan $\Delta d > 500\text{ m}$ dengan kecepatan rata-rata $\frac{\Delta d}{\Delta t} > 120\text{ km/jam}$ dalam waktu kurang dari 2 jam, tandai `suspicious` dan blokir (atau catat ke `AuditLog` sesuai kebijakan `maxTravelSpeedKmh`).
   - **Pencocokan Zona Waktu Perangkat:**
     - Bandingkan `deviceTimezone` (dari `Intl.DateTimeFormat().resolvedOptions().timeZone`) dan `utcOffsetMinutes` terhadap `office.timezone` (mis. `Asia/Jakarta`). Jika berbeda saat `enforceTimezoneMatch = true`, tolak atau beri flag anomali `TIMEZONE_MISMATCH`.
   - **Integritas Payload & Privasi File:**
     - Timestamp absensi **selalu** berasal dari jam server (`new Date()`), tidak pernah dari clock perangkat klien.
     - Foto bukti disimpan di `storage/uploads/` (di luar `public/`) sehingga tidak bisa diakses tanpa cookie autentikasi lewat `/api/files/[...path]`.

### 5.3. Keamanan Autentikasi & Otorisasi
- Password di-hash dengan `bcryptjs` (cost factor 10–12).
- JWT disimpan pada cookie `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` pada HTTPS/produksi.
- `src/middleware.ts` memblokir akses `/employee/*` dan `/admin/*` bagi pengguna yang belum login, serta mencegah role `EMPLOYEE` membuka halaman `/admin/*`.
- Setiap Route Handler `/api/admin/*` wajib memeriksa `session.role === "ADMIN"` secara eksplisit di server (defense-in-depth).

---

## 6. Arsitektur UI/UX & Halaman

### A. Portal Karyawan (*Mobile-First*, Max-Width Container di Desktop agar Tetap Nyaman)
- **Bottom Navigation Bar** tetap di layar HP: `Beranda`, `Absen`, `Riwayat`, `Izin/Cuti`.
- **`/employee` (Beranda):** Greeting, kartu status hari ini (Belum Absen / Sudah Masuk / Selesai), countdown/jam kerja shift, banner peringatan jika wajah belum terdaftar atau masih menunggu approval Admin, dan tombol cepat menuju Absen.
- **`/employee/enroll` (Registrasi Wajah):** Stepper visual 3 langkah (Lurus -> Kiri -> Kanan), overlay oval dinamis berwarna indikator (merah = posisi/cahaya kurang, hijau = siap tangkap), preview 3 hasil foto sebelum submit.
- **`/employee/attendance` (Absen Masuk/Pulang):**
  - Kartu status GPS real-time: menampilkan jarak saat ini ke kantor (meter), akurasi GPS (±m), indikator hijau/merah radius, dan mini-map Leaflet posisi vs lingkaran kantor.
  - Kamera Liveness: menampilkan instruksi tantangan besar & jelas (mis. *"Kedipkan mata 2 kali (1/2)"* lalu *"Tengok kepala ke kanan"*), progress bar waktu 90 detik, dan otomatis memproses saat tantangan lolos.
  - Menampilkan kartu ringkasan hasil absensi (jam tercatat server, jarak, skor kemiripan wajah %).
- **`/employee/history` (Riwayat):** Filter bulan, ringkasan angka status, tampilan kalender bulanan berwarna + list detail dengan modal lihat foto selfie masuk/pulang.
- **`/employee/leave` (Izin/Cuti):** Form pengajuan dengan validasi tanggal dan daftar riwayat pengajuan beserta badge status (`Menunggu`, `Disetujui`, `Ditolak`).

### B. Dashboard Admin (*Desktop-First Sidebar + Responsive Grid*)
- **`/admin` (Overview):** 4 Kartu KPI real-time (Hadir, Terlambat, Belum Absen, Izin/Cuti) + badge peringatan jika ada anomali GPS atau antrean wajah pending; grafik tren kehadiran 7 hari terakhir; tabel feed aktivitas hari ini.
- **`/admin/offices` (Geofencing Map):** Split view — daftar cabang kantor di kiri, peta Leaflet interaktif di kanan. Klik di peta langsung memindahkan marker & memperbarui koordinat form, slider radius langsung mengubah ukuran lingkaran geofence di peta.
- **`/admin/shifts` (Shift & Jam Kerja):** Tabel shift + modal tambah/edit dengan pengatur jam masuk/pulang dan toleransi terlambat (menit).
- **`/admin/employees` (Karyawan & Approval Wajah):** Tab *Semua Karyawan* & Tab *Menunggu Approval Wajah (badge counter)*. Modal Approval menampilkan 3 foto sudut wajah berdampingan dengan tombol Setujui / Tolak (wajib alasan). Tersedia aksi *Reset Biometrik* dengan dialog konfirmasi.
- **`/admin/logs` (Audit & Laporan):** Filter lengkap (rentang tanggal, cabang, status, pencarian nama/NIP, toggle *Hanya Anomali GPS*), tabel paginasi, tombol **Export CSV** & **Export Excel (.xlsx)**, serta modal Audit Detail (foto selfie masuk & pulang, mini-map posisi karyawan di dalam/luar radius kantor, skor wajah, dan catatan anomali).
- **`/admin/leaves` (Persetujuan Izin/Cuti):** Review pengajuan karyawan dengan aksi Setujui/Tolak + catatan Admin.
- **`/admin/settings` (Pengaturan Sistem):** Toggle *Auto-Approve Face Enrollment* (berguna saat demo instan), ambang batas *Euclidean distance*, batas akurasi GPS, batas kecepatan perjalanan, dan penegakan zona waktu.

---

## 7. Data Seeding (`prisma/seed.ts`) & Akun Demo

Skrip `prisma/seed.ts` akan membuat data awal yang idempoten (`upsert`):
1. **Lokasi Kantor Default:** *Kantor Pusat Jakarta* (`HQ-JKT`), koordinat contoh `-6.2088, 106.8456`, radius `100` meter, timezone `Asia/Jakarta` (+ 1 cabang sekunder *Cabang Bandung* untuk simulasi multi-cabang).
2. **Shift Default:** *Shift Reguler Pagi* (`08:00` – `17:00`, toleransi telat `15` menit).
3. **Akun Default:**
   - **Admin:** `admin@kantor.id` / `Admin123!` (Role: `ADMIN`)
   - **Karyawan Utama:** `budi@kantor.id` / `Karyawan123!` (Role: `EMPLOYEE`, nama: *Budi Santoso*, `faceStatus: UNREGISTERED` agar alur enrollment wajah dapat langsung diuji dari awal)
   - **2 Karyawan Dummy Tambahan** (mis. `siti@kantor.id` dan `andi@kantor.id`, password `Karyawan123!`) dengan data historis absensi 7 hari terakhir (kombinasi Hadir, Terlambat, Izin, dan 1 contoh log dengan anomali GPS untuk menguji fitur audit Admin) serta 1 pengajuan cuti `PENDING`.
4. **System Settings Default:** `autoApproveFaceEnrollment = false` (bisa diubah di UI Admin), `faceDistanceThreshold = 0.48`, `maxGpsAccuracyMeters = 150`, `maxTravelSpeedKmh = 120`, `enforceTimezoneMatch = false` (flagging aktif, blokir opsional).

---

## 8. Pembagian Fase Pengerjaan

1. **Fase 1 — Inisialisasi Proyek, Dependencies, Database & Seeding**
   - Inisialisasi Next.js App Router + TypeScript + Tailwind CSS + Shadcn UI di `C:\Users\ASUS\absensi-wajah-geo`.
   - Instalasi dependensi (`prisma`, `@prisma/client`, `zod`, `jose`, `bcryptjs`, `@vladmandic/face-api`, `leaflet`, `react-leaflet`, `lucide-react`, `sonner`, `recharts`, `xlsx`).
   - Unduh & tempatkan file bobot model `@vladmandic/face-api` secara lokal ke `public/models/` agar bebas error CDN.
   - Tulis `prisma/schema.prisma`, jalankan `prisma db push` / `prisma migrate dev`, dan buat `prisma/seed.ts` lalu verifikasi seeding.

2. **Fase 2 — Core Libraries, Autentikasi, & Seluruh Backend REST API**
   - Implementasi `src/lib/prisma.ts`, `auth.ts`, `geo.ts`, `face-server.ts`, `storage.ts`, `time.ts`, dan schema Zod.
   - Implementasi `src/middleware.ts` untuk RBAC & session cookie.
   - Implementasi seluruh Route Handlers (`/api/auth/*`, `/api/files/*`, `/api/employee/*`, `/api/admin/*`) beserta error handling terstruktur.

3. **Fase 3 — UI Autentikasi & Dashboard Admin Lengkap**
   - Halaman `/login` dengan form tervalidasi & quick-fill kredensial demo.
   - Shell & layout Dashboard Admin (`/admin/*`).
   - Halaman Analitik (KPI + grafik tren 7 hari), Manajemen Kantor dengan peta Leaflet interaktif, Manajemen Shift, Manajemen Karyawan & Approval/Reset Wajah, Log Audit + Modal Detail + Export CSV/XLSX, Approval Izin/Cuti, serta Pengaturan Sistem.

4. **Fase 4 — Portal Karyawan Mobile-First, Face Enrollment & Liveness Attendance**
   - Shell Mobile-First + Bottom Navigation (`/employee/*`).
   - Komponen `FaceCameraGuide` (oval guide + cek pencahayaan & framing).
   - Halaman `/employee/enroll` (pengambilan 3 sudut wajah: lurus, kiri, kanan).
   - Komponen `LivenessScanner` (tantangan acak: kedip mata 2x & tengok kanan/kiri via landmark EAR & head-pose) terintegrasi dengan API `/challenge`.
   - Halaman `/employee/attendance` (geofencing real-time + mini-map + liveness + clock-in/clock-out).
   - Halaman `/employee/history` (kalender/daftar bulanan + foto bukti) & `/employee/leave` (pengajuan izin/cuti/sakit).

5. **Fase 5 — Verifikasi Build, Typecheck, Lint, Uji Alur End-to-End & Dokumentasi**
   - Buat `README.md` lengkap (instalasi, setup `.env`, migrasi/seed database, akun demo, cara uji kamera/GPS).
   - Jalankan `npm run lint`, `npx tsc --noEmit`, dan `npm run build` hingga bersih tanpa error.
   - Uji endpoint API utama & skenario Haversine/Face Matching/Auth secara terotomasi (unit/integration check) dan verifikasi aplikasi berjalan normal.
