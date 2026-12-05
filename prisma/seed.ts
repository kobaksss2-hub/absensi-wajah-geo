import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function createPlaceholderSvg(title: string, subtitle: string, accent: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="0 0 480 480">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="100%" stop-color="${accent}"/>
    </linearGradient>
  </defs>
  <rect width="480" height="480" fill="url(#bg)"/>
  <circle cx="240" cy="185" r="72" fill="#e2e8f0" opacity="0.9"/>
  <path d="M125 385 C125 305, 355 305, 355 385 Z" fill="#e2e8f0" opacity="0.85"/>
  <rect x="24" y="24" width="432" height="56" rx="12" fill="#020617" opacity="0.65"/>
  <text x="44" y="58" font-family="Arial, sans-serif" font-size="18" font-weight="bold" fill="#f8fafc">${title}</text>
  <rect x="24" y="406" width="432" height="48" rx="10" fill="#020617" opacity="0.72"/>
  <text x="44" y="436" font-family="Arial, sans-serif" font-size="14" fill="#cbd5e1">${subtitle}</text>
</svg>`;
}

function ensureSampleImage(relativePath: string, title: string, subtitle: string, accent: string): string {
  const fullPath = path.join(process.cwd(), "storage", "uploads", relativePath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, createPlaceholderSvg(title, subtitle, accent), "utf8");
  return `/api/files/${relativePath.replace(/\\/g, "/")}`;
}

function createDeterministicDescriptor(seedOffset: number): number[] {
  const vec: number[] = [];
  for (let i = 0; i < 128; i++) {
    vec.push(Number((Math.sin(i * 0.37 + seedOffset) * 0.12).toFixed(6)));
  }
  return vec;
}

function formatDateKey(date: Date, timeZone = "Asia/Jakarta"): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

async function main() {
  console.log("Memulai seeding database GeoFace Attend...");

  // 1. Default System Settings
  const defaultSettings: Array<{ key: string; value: string }> = [
    { key: "autoApproveFaceEnrollment", value: "false" },
    { key: "faceDistanceThreshold", value: "0.48" },
    { key: "maxGpsAccuracyMeters", value: "150" },
    { key: "maxTravelSpeedKmh", value: "120" },
    { key: "enforceTimezoneMatch", value: "false" },
  ];

  for (const item of defaultSettings) {
    await prisma.systemSetting.upsert({
      where: { key: item.key },
      update: { value: item.value },
      create: item,
    });
  }

  // 2. Office Locations
  const hqOffice = await prisma.officeLocation.upsert({
    where: { code: "HQ-JKT" },
    update: {},
    create: {
      code: "HQ-JKT",
      name: "Kantor Pusat Jakarta",
      address: "Jl. Jenderal Sudirman Kav. 52-53, Jakarta Selatan",
      latitude: -6.2246,
      longitude: 106.8096,
      radiusMeters: 100,
      timezone: "Asia/Jakarta",
      isActive: true,
    },
  });

  const bandungOffice = await prisma.officeLocation.upsert({
    where: { code: "BR-BDG" },
    update: {},
    create: {
      code: "BR-BDG",
      name: "Cabang Bandung",
      address: "Jl. Asia Afrika No. 88, Bandung, Jawa Barat",
      latitude: -6.9218,
      longitude: 107.6069,
      radiusMeters: 120,
      timezone: "Asia/Jakarta",
      isActive: true,
    },
  });

  // 3. Work Shifts
  const regularShift = await prisma.workShift.upsert({
    where: { name: "Shift Reguler Pagi" },
    update: {},
    create: {
      name: "Shift Reguler Pagi",
      startTime: "08:00",
      endTime: "17:00",
      lateToleranceMinutes: 15,
      earlyLeaveToleranceMinutes: 0,
      isDefault: true,
      isActive: true,
    },
  });

  await prisma.workShift.upsert({
    where: { name: "Shift Operasional Siang" },
    update: {},
    create: {
      name: "Shift Operasional Siang",
      startTime: "13:00",
      endTime: "21:00",
      lateToleranceMinutes: 15,
      earlyLeaveToleranceMinutes: 0,
      isDefault: false,
      isActive: true,
    },
  });

  // 4. Users (Admin + Employees)
  const adminPasswordHash = await bcrypt.hash("Admin123!", 10);
  const employeePasswordHash = await bcrypt.hash("Karyawan123!", 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@kantor.id" },
    update: {},
    create: {
      employeeCode: "ADM-001",
      name: "Admin HR",
      email: "admin@kantor.id",
      passwordHash: adminPasswordHash,
      role: "ADMIN",
      department: "Human Resources",
      position: "HR Manager",
      phone: "08111000222",
      officeId: hqOffice.id,
      shiftId: regularShift.id,
      faceStatus: "APPROVED",
      faceApprovedAt: new Date(),
      isActive: true,
    },
  });

  const budi = await prisma.user.upsert({
    where: { email: "budi@kantor.id" },
    update: {},
    create: {
      employeeCode: "EMP-001",
      name: "Budi Santoso",
      email: "budi@kantor.id",
      passwordHash: employeePasswordHash,
      role: "EMPLOYEE",
      department: "Engineering",
      position: "Software Engineer",
      phone: "081234567890",
      officeId: hqOffice.id,
      shiftId: regularShift.id,
      faceStatus: "UNREGISTERED",
      isActive: true,
    },
  });

  const siti = await prisma.user.upsert({
    where: { email: "siti@kantor.id" },
    update: {},
    create: {
      employeeCode: "EMP-002",
      name: "Siti Rahmawati",
      email: "siti@kantor.id",
      passwordHash: employeePasswordHash,
      role: "EMPLOYEE",
      department: "Product",
      position: "UI/UX Designer",
      phone: "081298765432",
      officeId: hqOffice.id,
      shiftId: regularShift.id,
      faceStatus: "APPROVED",
      faceEnrolledAt: new Date(Date.now() - 8 * 86400_000),
      faceApprovedAt: new Date(Date.now() - 8 * 86400_000),
      faceApprovedById: admin.id,
      isActive: true,
    },
  });

  const andi = await prisma.user.upsert({
    where: { email: "andi@kantor.id" },
    update: {},
    create: {
      employeeCode: "EMP-003",
      name: "Andi Wijaya",
      email: "andi@kantor.id",
      passwordHash: employeePasswordHash,
      role: "EMPLOYEE",
      department: "Operations",
      position: "Field Coordinator",
      phone: "081345678901",
      officeId: bandungOffice.id,
      shiftId: regularShift.id,
      faceStatus: "PENDING",
      faceEnrolledAt: new Date(Date.now() - 3600_000),
      isActive: true,
    },
  });

  // 5. Face profiles for Siti (APPROVED) and Andi (PENDING approval queue)
  const sitiFront = ensureSampleImage("enrollments/seed-siti-front.svg", "Siti Rahmawati", "Sampel Wajah - Lurus", "#0369a1");
  const sitiLeft = ensureSampleImage("enrollments/seed-siti-left.svg", "Siti Rahmawati", "Sampel Wajah - Kiri", "#0369a1");
  const sitiRight = ensureSampleImage("enrollments/seed-siti-right.svg", "Siti Rahmawati", "Sampel Wajah - Kanan", "#0369a1");

  const sitiDesc1 = createDeterministicDescriptor(1.1);
  const sitiDesc2 = createDeterministicDescriptor(1.12);
  const sitiDesc3 = createDeterministicDescriptor(1.08);

  await prisma.faceProfile.upsert({
    where: { userId: siti.id },
    update: {},
    create: {
      userId: siti.id,
      descriptorsJson: JSON.stringify({
        samples: [sitiDesc1, sitiDesc2, sitiDesc3],
        centroid: sitiDesc1,
      }),
      sampleFrontUrl: sitiFront,
      sampleLeftUrl: sitiLeft,
      sampleRightUrl: sitiRight,
      modelVersion: "vladmandic-face-api-v1",
    },
  });

  const andiFront = ensureSampleImage("enrollments/seed-andi-front.svg", "Andi Wijaya", "Sampel Wajah - Lurus", "#0f766e");
  const andiLeft = ensureSampleImage("enrollments/seed-andi-left.svg", "Andi Wijaya", "Sampel Wajah - Kiri", "#0f766e");
  const andiRight = ensureSampleImage("enrollments/seed-andi-right.svg", "Andi Wijaya", "Sampel Wajah - Kanan", "#0f766e");

  const andiDesc = createDeterministicDescriptor(2.5);
  await prisma.faceProfile.upsert({
    where: { userId: andi.id },
    update: {},
    create: {
      userId: andi.id,
      descriptorsJson: JSON.stringify({
        samples: [andiDesc, andiDesc, andiDesc],
        centroid: andiDesc,
      }),
      sampleFrontUrl: andiFront,
      sampleLeftUrl: andiLeft,
      sampleRightUrl: andiRight,
      modelVersion: "vladmandic-face-api-v1",
    },
  });

  // 6. Dummy Attendance Logs for the past 7 days (leaving today clean for Budi)
  const now = new Date();
  for (let daysAgo = 7; daysAgo >= 1; daysAgo--) {
    const day = new Date(now.getTime() - daysAgo * 86400_000);
    const dateKey = formatDateKey(day, "Asia/Jakarta");

    // Budi: 6 days history (mix of PRESENT, LATE, PERMIT)
    const budiPhotoIn = ensureSampleImage(`attendance/seed-budi-${dateKey}-in.svg`, "Budi Santoso", `Clock-In ${dateKey}`, "#1d4ed8");
    const budiPhotoOut = ensureSampleImage(`attendance/seed-budi-${dateKey}-out.svg`, "Budi Santoso", `Clock-Out ${dateKey}`, "#1e293b");

    const isBudiLate = daysAgo === 3 || daysAgo === 6;
    const isBudiPermit = daysAgo === 4;

    const budiInTime = new Date(`${dateKey}T${isBudiLate ? "08:28:00" : "07:54:00"}+07:00`);
    const budiOutTime = new Date(`${dateKey}T17:06:00+07:00`);

    await prisma.attendanceLog.upsert({
      where: { userId_dateKey: { userId: budi.id, dateKey } },
      update: {},
      create: {
        userId: budi.id,
        officeId: hqOffice.id,
        shiftId: regularShift.id,
        dateKey,
        status: isBudiPermit ? "PERMIT" : isBudiLate ? "LATE" : "PRESENT",
        clockInAt: isBudiPermit ? null : budiInTime,
        clockInLat: isBudiPermit ? null : hqOffice.latitude + 0.00018,
        clockInLng: isBudiPermit ? null : hqOffice.longitude - 0.00012,
        clockInAccuracy: isBudiPermit ? null : 14,
        clockInDistanceMeters: isBudiPermit ? null : 24,
        clockInFaceSimilarity: isBudiPermit ? null : 92.4,
        clockInFaceDistance: isBudiPermit ? null : 0.28,
        clockInPhotoUrl: isBudiPermit ? null : budiPhotoIn,
        clockInLivenessPassed: !isBudiPermit,
        clockInLivenessType: isBudiPermit ? null : "BLINK_TWICE,TURN_RIGHT",
        clockInDeviceTimezone: "Asia/Jakarta",
        clockOutAt: isBudiPermit ? null : budiOutTime,
        clockOutLat: isBudiPermit ? null : hqOffice.latitude + 0.00011,
        clockOutLng: isBudiPermit ? null : hqOffice.longitude + 0.00009,
        clockOutAccuracy: isBudiPermit ? null : 16,
        clockOutDistanceMeters: isBudiPermit ? null : 16,
        clockOutFaceSimilarity: isBudiPermit ? null : 90.8,
        clockOutFaceDistance: isBudiPermit ? null : 0.3,
        clockOutPhotoUrl: isBudiPermit ? null : budiPhotoOut,
        clockOutLivenessPassed: !isBudiPermit,
        clockOutLivenessType: isBudiPermit ? null : "BLINK_TWICE",
        clockOutDeviceTimezone: "Asia/Jakarta",
        lateMinutes: isBudiLate ? 28 : 0,
        workDurationMinutes: isBudiPermit ? 0 : isBudiLate ? 518 : 552,
        notes: isBudiPermit ? "Izin keperluan keluarga (Disetujui)" : null,
      },
    });

    // Siti: 7 days history
    const sitiPhotoIn = ensureSampleImage(`attendance/seed-siti-${dateKey}-in.svg`, "Siti Rahmawati", `Clock-In ${dateKey}`, "#0284c7");
    const sitiPhotoOut = ensureSampleImage(`attendance/seed-siti-${dateKey}-out.svg`, "Siti Rahmawati", `Clock-Out ${dateKey}`, "#0f172a");
    const isSitiLate = daysAgo === 2;
    const sitiInTime = new Date(`${dateKey}T${isSitiLate ? "08:21:00" : "07:49:00"}+07:00`);
    const sitiOutTime = new Date(`${dateKey}T17:12:00+07:00`);

    await prisma.attendanceLog.upsert({
      where: { userId_dateKey: { userId: siti.id, dateKey } },
      update: {},
      create: {
        userId: siti.id,
        officeId: hqOffice.id,
        shiftId: regularShift.id,
        dateKey,
        status: isSitiLate ? "LATE" : "PRESENT",
        clockInAt: sitiInTime,
        clockInLat: hqOffice.latitude - 0.00014,
        clockInLng: hqOffice.longitude + 0.00021,
        clockInAccuracy: 12,
        clockInDistanceMeters: 28,
        clockInFaceSimilarity: 94.1,
        clockInFaceDistance: 0.24,
        clockInPhotoUrl: sitiPhotoIn,
        clockInLivenessPassed: true,
        clockInLivenessType: "BLINK_TWICE,TURN_LEFT",
        clockInDeviceTimezone: "Asia/Jakarta",
        clockOutAt: sitiOutTime,
        clockOutLat: hqOffice.latitude - 0.0001,
        clockOutLng: hqOffice.longitude + 0.00015,
        clockOutAccuracy: 11,
        clockOutDistanceMeters: 20,
        clockOutFaceSimilarity: 93.2,
        clockOutFaceDistance: 0.26,
        clockOutPhotoUrl: sitiPhotoOut,
        clockOutLivenessPassed: true,
        clockOutLivenessType: "TURN_RIGHT,BLINK_TWICE",
        clockOutDeviceTimezone: "Asia/Jakarta",
        lateMinutes: isSitiLate ? 21 : 0,
        workDurationMinutes: isSitiLate ? 531 : 563,
      },
    });

    // Andi: 7 days history including 1 suspicious GPS flag on daysAgo === 1
    const andiPhotoIn = ensureSampleImage(`attendance/seed-andi-${dateKey}-in.svg`, "Andi Wijaya", `Clock-In ${dateKey}`, "#0d9488");
    const isSuspicious = daysAgo === 1;
    await prisma.attendanceLog.upsert({
      where: { userId_dateKey: { userId: andi.id, dateKey } },
      update: {},
      create: {
        userId: andi.id,
        officeId: bandungOffice.id,
        shiftId: regularShift.id,
        dateKey,
        status: daysAgo === 5 ? "LATE" : "PRESENT",
        clockInAt: new Date(`${dateKey}T${daysAgo === 5 ? "08:35:00" : "07:58:00"}+07:00`),
        clockInLat: bandungOffice.latitude + 0.0003,
        clockInLng: bandungOffice.longitude - 0.0002,
        clockInAccuracy: isSuspicious ? 0 : 18,
        clockInDistanceMeters: 40,
        clockInFaceSimilarity: 88.6,
        clockInFaceDistance: 0.34,
        clockInPhotoUrl: andiPhotoIn,
        clockInLivenessPassed: true,
        clockInLivenessType: "BLINK_TWICE,TURN_RIGHT",
        clockInDeviceTimezone: isSuspicious ? "Asia/Singapore" : "Asia/Jakarta",
        clockInSuspicious: isSuspicious,
        clockInAnomalyNotes: isSuspicious
          ? "Akurasi GPS tidak wajar (0m); Zona waktu perangkat (Asia/Singapore) berbeda dengan kantor (Asia/Jakarta)"
          : null,
        lateMinutes: daysAgo === 5 ? 35 : 0,
        workDurationMinutes: 540,
      },
    });
  }

  // Add today's log ONLY for Siti so Admin today dashboard has live metrics while Budi can still test Clock-In today
  const todayKey = formatDateKey(now, "Asia/Jakarta");
  const sitiTodayIn = ensureSampleImage(`attendance/seed-siti-${todayKey}-in.svg`, "Siti Rahmawati", `Clock-In ${todayKey}`, "#0284c7");
  await prisma.attendanceLog.upsert({
    where: { userId_dateKey: { userId: siti.id, dateKey: todayKey } },
    update: {},
    create: {
      userId: siti.id,
      officeId: hqOffice.id,
      shiftId: regularShift.id,
      dateKey: todayKey,
      status: "PRESENT",
      clockInAt: new Date(`${todayKey}T07:52:00+07:00`),
      clockInLat: hqOffice.latitude + 0.0001,
      clockInLng: hqOffice.longitude + 0.00012,
      clockInAccuracy: 10,
      clockInDistanceMeters: 17,
      clockInFaceSimilarity: 95.0,
      clockInFaceDistance: 0.22,
      clockInPhotoUrl: sitiTodayIn,
      clockInLivenessPassed: true,
      clockInLivenessType: "BLINK_TWICE,TURN_LEFT",
      clockInDeviceTimezone: "Asia/Jakarta",
      lateMinutes: 0,
    },
  });

  // 7. Dummy Leave Requests
  const existingLeaves = await prisma.leaveRequest.count();
  if (existingLeaves === 0) {
    const tomorrow = formatDateKey(new Date(now.getTime() + 2 * 86400_000));
    const dayAfter = formatDateKey(new Date(now.getTime() + 3 * 86400_000));
    await prisma.leaveRequest.createMany({
      data: [
        {
          userId: siti.id,
          type: "LEAVE",
          startDate: tomorrow,
          endDate: dayAfter,
          reason: "Cuti tahunan untuk acara keluarga di luar kota.",
          status: "PENDING",
        },
        {
          userId: budi.id,
          type: "PERMIT",
          startDate: formatDateKey(new Date(now.getTime() - 4 * 86400_000)),
          endDate: formatDateKey(new Date(now.getTime() - 4 * 86400_000)),
          reason: "Izin mengurus dokumen kependudukan.",
          status: "APPROVED",
          reviewedById: admin.id,
          reviewedAt: new Date(now.getTime() - 5 * 86400_000),
          reviewNote: "Disetujui oleh HR.",
        },
      ],
    });
  }

  // 8. Initial AuditLog
  const auditCount = await prisma.auditLog.count();
  if (auditCount === 0) {
    await prisma.auditLog.create({
      data: {
        actorId: admin.id,
        action: "SYSTEM_SEEDED",
        targetType: "System",
        metadataJson: JSON.stringify({ message: "Inisialisasi data demo awal selesai" }),
      },
    });
  }

  console.log("Seeding selesai!");
  console.log("Akun Demo:");
  console.log("  Admin    : admin@kantor.id / Admin123!");
  console.log("  Karyawan : budi@kantor.id  / Karyawan123!");
  console.log("  Karyawan : siti@kantor.id  / Karyawan123!");
  console.log("  Karyawan : andi@kantor.id  / Karyawan123!");
}

main()
  .catch((err) => {
    console.error("Gagal seeding database:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
