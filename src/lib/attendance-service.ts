import { prisma } from "@/lib/prisma";
import { matchFaceDescriptor } from "@/lib/face-server";
import { evaluateLocationSecurity, type PreviousGeoEvent } from "@/lib/geo";
import { getSystemSettings } from "@/lib/settings";
import { saveBase64Image } from "@/lib/storage";
import { computeClockInStatus, getDateKeyInTimezone } from "@/lib/time";
import type { LivenessChallengeType } from "@/types";

export class AttendanceDomainError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 422,
    public details?: unknown
  ) {
    super(message);
  }
}

export interface ProcessAttendanceInput {
  userId: string;
  actionType: "CLOCK_IN" | "CLOCK_OUT";
  challengeNonce: string;
  completedChallenges: LivenessChallengeType[];
  descriptor: number[];
  photoBase64: string;
  latitude: number;
  longitude: number;
  accuracy: number;
  deviceTimezone?: string;
  notes?: string;
  ipAddress: string;
  userAgent: string;
}

export async function processAttendanceAction(input: ProcessAttendanceInput) {
  const now = new Date();

  const user = await prisma.user.findUnique({
    where: { id: input.userId },
    include: {
      office: true,
      shift: true,
      faceProfile: true,
    },
  });

  if (!user || !user.isActive) {
    throw new AttendanceDomainError("USER_INACTIVE", "Akun tidak aktif atau tidak ditemukan.", 403);
  }

  if (user.faceStatus !== "APPROVED" || !user.faceProfile) {
    throw new AttendanceDomainError(
      "FACE_NOT_APPROVED",
      user.faceStatus === "PENDING"
        ? "Registrasi wajah Anda masih menunggu verifikasi Admin."
        : "Anda belum menyelesaikan registrasi wajah yang disetujui.",
      403
    );
  }

  const office =
    user.office && user.office.isActive
      ? user.office
      : await prisma.officeLocation.findFirst({ where: { isActive: true } });

  if (!office) {
    throw new AttendanceDomainError(
      "OFFICE_NOT_CONFIGURED",
      "Lokasi kantor belum dikonfigurasi oleh Admin.",
      400
    );
  }

  const shift =
    user.shift && user.shift.isActive
      ? user.shift
      : await prisma.workShift.findFirst({ where: { isDefault: true, isActive: true } });

  const dateKey = getDateKeyInTimezone(now, office.timezone);

  // Cek status absensi hari ini sebelum konsumsi nonce
  const existingLog = await prisma.attendanceLog.findUnique({
    where: { userId_dateKey: { userId: user.id, dateKey } },
  });

  if (input.actionType === "CLOCK_IN") {
    if (existingLog?.clockInAt) {
      throw new AttendanceDomainError(
        "ALREADY_CLOCKED_IN",
        "Anda sudah melakukan absensi masuk hari ini.",
        409
      );
    }
    if (existingLog && ["LEAVE", "PERMIT", "SICK"].includes(existingLog.status)) {
      throw new AttendanceDomainError(
        "ON_APPROVED_LEAVE",
        "Anda tercatat sedang izin/cuti/sakit yang disetujui hari ini.",
        409
      );
    }
  } else {
    if (!existingLog?.clockInAt) {
      throw new AttendanceDomainError(
        "NOT_CLOCKED_IN",
        "Anda belum melakukan absensi masuk hari ini.",
        400
      );
    }
    if (existingLog.clockOutAt) {
      throw new AttendanceDomainError(
        "ALREADY_CLOCKED_OUT",
        "Anda sudah melakukan absensi pulang hari ini.",
        409
      );
    }
  }

  // 1. Validasi Liveness Challenge Nonce (single-use & anti-replay)
  const challenge = await prisma.livenessChallenge.findUnique({
    where: { nonce: input.challengeNonce },
  });

  if (!challenge || challenge.userId !== user.id || challenge.actionType !== input.actionType) {
    throw new AttendanceDomainError(
      "INVALID_LIVENESS_TOKEN",
      "Token verifikasi keaktifan tidak valid. Silakan ulangi verifikasi wajah.",
      400
    );
  }
  if (challenge.usedAt) {
    throw new AttendanceDomainError(
      "LIVENESS_TOKEN_USED",
      "Sesi verifikasi wajah sudah digunakan. Silakan mulai tantangan baru.",
      400
    );
  }
  if (challenge.expiresAt < now) {
    throw new AttendanceDomainError(
      "LIVENESS_TOKEN_EXPIRED",
      "Waktu verifikasi keaktifan wajah habis (maks 90 detik). Silakan coba lagi.",
      400
    );
  }

  const expectedChallenges = JSON.parse(challenge.challengesJson) as LivenessChallengeType[];
  const allCompleted = expectedChallenges.every((c) => input.completedChallenges.includes(c));
  if (!allCompleted) {
    throw new AttendanceDomainError(
      "LIVENESS_INCOMPLETE",
      "Semua tantangan keaktifan wajah harus diselesaikan terlebih dahulu.",
      422
    );
  }

  // Tandai challenge langsung terpakai untuk mencegah race/replay
  await prisma.livenessChallenge.update({
    where: { id: challenge.id },
    data: { usedAt: now },
  });

  const settings = await getSystemSettings();

  // 2. Pencocokan Wajah Server-Side (Euclidean Distance)
  const faceResult = matchFaceDescriptor(
    input.descriptor,
    user.faceProfile.descriptorsJson,
    settings.faceDistanceThreshold
  );

  if (!faceResult.matched) {
    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: "FACE_MISMATCH_REJECTED",
        targetType: "Attendance",
        metadataJson: JSON.stringify({
          actionType: input.actionType,
          minDistance: faceResult.minDistance,
          similarity: faceResult.similarity,
          threshold: settings.faceDistanceThreshold,
        }),
        ipAddress: input.ipAddress,
      },
    });
    throw new AttendanceDomainError(
      "FACE_MISMATCH",
      `Wajah tidak cocok (kemiripan ${faceResult.similarity}%). Pastikan pencahayaan cukup dan wajah menghadap kamera.`,
      422,
      { similarity: faceResult.similarity, minDistance: faceResult.minDistance }
    );
  }

  // 3. Ambil event geolokasi terakhir untuk cek Impossible Travel
  const lastLog = await prisma.attendanceLog.findFirst({
    where: {
      userId: user.id,
      OR: [{ clockOutAt: { not: null } }, { clockInAt: { not: null } }],
    },
    orderBy: { updatedAt: "desc" },
  });

  let previousEvent: PreviousGeoEvent | null = null;
  if (lastLog?.clockOutAt && lastLog.clockOutLat != null && lastLog.clockOutLng != null) {
    previousEvent = {
      latitude: lastLog.clockOutLat,
      longitude: lastLog.clockOutLng,
      timestamp: lastLog.clockOutAt,
    };
  } else if (lastLog?.clockInAt && lastLog.clockInLat != null && lastLog.clockInLng != null) {
    previousEvent = {
      latitude: lastLog.clockInLat,
      longitude: lastLog.clockInLng,
      timestamp: lastLog.clockInAt,
    };
  }

  // 4. Evaluasi Geofencing (Haversine) + Anti-Fake GPS
  const geoResult = evaluateLocationSecurity({
    userLat: input.latitude,
    userLng: input.longitude,
    accuracy: input.accuracy,
    deviceTimezone: input.deviceTimezone,
    officeName: office.name,
    officeLat: office.latitude,
    officeLng: office.longitude,
    officeRadiusMeters: office.radiusMeters,
    officeTimezone: office.timezone,
    maxGpsAccuracyMeters: settings.maxGpsAccuracyMeters,
    maxTravelSpeedKmh: settings.maxTravelSpeedKmh,
    enforceTimezoneMatch: settings.enforceTimezoneMatch,
    previousEvent,
    now,
  });

  if (!geoResult.allowed) {
    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: geoResult.rejectionCode ?? "GEO_BLOCKED",
        targetType: "Attendance",
        metadataJson: JSON.stringify({
          actionType: input.actionType,
          distanceMeters: geoResult.distanceMeters,
          radiusMeters: office.radiusMeters,
          accuracy: input.accuracy,
          anomalyNotes: geoResult.anomalyNotes,
        }),
        ipAddress: input.ipAddress,
      },
    });
    throw new AttendanceDomainError(
      geoResult.rejectionCode ?? "GEO_REJECTED",
      geoResult.rejectionReason ?? "Lokasi Anda di luar ketentuan absensi.",
      422,
      {
        distanceMeters: geoResult.distanceMeters,
        radiusMeters: office.radiusMeters,
      }
    );
  }

  // 5. Simpan foto bukti audit
  const photoUrl = saveBase64Image(
    "attendance",
    `${user.employeeCode}-${input.actionType.toLowerCase()}`,
    input.photoBase64
  );

  const livenessSummary = expectedChallenges.join(",");
  const anomalyText = geoResult.anomalyNotes.length > 0 ? geoResult.anomalyNotes.join("; ") : null;

  if (input.actionType === "CLOCK_IN") {
    const lateEval = shift
      ? computeClockInStatus(now, shift.startTime, shift.lateToleranceMinutes, office.timezone)
      : { status: "PRESENT" as const, lateMinutes: 0 };

    const record = await prisma.attendanceLog.upsert({
      where: { userId_dateKey: { userId: user.id, dateKey } },
      update: {
        officeId: office.id,
        shiftId: shift?.id ?? null,
        status: lateEval.status,
        clockInAt: now,
        clockInLat: input.latitude,
        clockInLng: input.longitude,
        clockInAccuracy: input.accuracy,
        clockInDistanceMeters: geoResult.distanceMeters,
        clockInFaceSimilarity: faceResult.similarity,
        clockInFaceDistance: faceResult.minDistance,
        clockInPhotoUrl: photoUrl,
        clockInLivenessPassed: true,
        clockInLivenessType: livenessSummary,
        clockInDeviceTimezone: input.deviceTimezone ?? null,
        clockInIp: input.ipAddress,
        clockInUserAgent: input.userAgent.slice(0, 250),
        clockInSuspicious: geoResult.isSuspicious,
        clockInAnomalyNotes: anomalyText,
        lateMinutes: lateEval.lateMinutes,
        notes: input.notes ?? null,
      },
      create: {
        userId: user.id,
        officeId: office.id,
        shiftId: shift?.id ?? null,
        dateKey,
        status: lateEval.status,
        clockInAt: now,
        clockInLat: input.latitude,
        clockInLng: input.longitude,
        clockInAccuracy: input.accuracy,
        clockInDistanceMeters: geoResult.distanceMeters,
        clockInFaceSimilarity: faceResult.similarity,
        clockInFaceDistance: faceResult.minDistance,
        clockInPhotoUrl: photoUrl,
        clockInLivenessPassed: true,
        clockInLivenessType: livenessSummary,
        clockInDeviceTimezone: input.deviceTimezone ?? null,
        clockInIp: input.ipAddress,
        clockInUserAgent: input.userAgent.slice(0, 250),
        clockInSuspicious: geoResult.isSuspicious,
        clockInAnomalyNotes: anomalyText,
        lateMinutes: lateEval.lateMinutes,
        notes: input.notes ?? null,
      },
      include: { office: true, shift: true },
    });

    return {
      record,
      faceSimilarity: faceResult.similarity,
      distanceMeters: geoResult.distanceMeters,
      isSuspicious: geoResult.isSuspicious,
      anomalyNotes: geoResult.anomalyNotes,
    };
  }

  // CLOCK_OUT
  const workDurationMinutes = existingLog?.clockInAt
    ? Math.max(0, Math.round((now.getTime() - existingLog.clockInAt.getTime()) / 60_000))
    : 0;

  const record = await prisma.attendanceLog.update({
    where: { id: existingLog!.id },
    data: {
      clockOutAt: now,
      clockOutLat: input.latitude,
      clockOutLng: input.longitude,
      clockOutAccuracy: input.accuracy,
      clockOutDistanceMeters: geoResult.distanceMeters,
      clockOutFaceSimilarity: faceResult.similarity,
      clockOutFaceDistance: faceResult.minDistance,
      clockOutPhotoUrl: photoUrl,
      clockOutLivenessPassed: true,
      clockOutLivenessType: livenessSummary,
      clockOutDeviceTimezone: input.deviceTimezone ?? null,
      clockOutIp: input.ipAddress,
      clockOutUserAgent: input.userAgent.slice(0, 250),
      clockOutSuspicious: geoResult.isSuspicious,
      clockOutAnomalyNotes: anomalyText,
      workDurationMinutes,
      notes: input.notes ? `${existingLog?.notes ? existingLog.notes + " | " : ""}${input.notes}` : existingLog?.notes,
    },
    include: { office: true, shift: true },
  });

  return {
    record,
    faceSimilarity: faceResult.similarity,
    distanceMeters: geoResult.distanceMeters,
    isSuspicious: geoResult.isSuspicious,
    anomalyNotes: geoResult.anomalyNotes,
  };
}
