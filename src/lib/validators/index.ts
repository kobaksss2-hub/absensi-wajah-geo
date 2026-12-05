import { z } from "zod";
import { LEAVE_TYPES, USER_ROLES } from "@/types";

export const loginSchema = z.object({
  email: z.string().trim().email("Format email tidak valid"),
  password: z.string().min(6, "Password minimal 6 karakter"),
});

const descriptorSchema = z
  .array(z.number().finite())
  .length(128, "Face descriptor harus memiliki tepat 128 dimensi");

const imageBase64Schema = z
  .string()
  .min(32, "Data gambar tidak valid")
  .refine(
    (val) => /^data:image\/(jpeg|jpg|png|webp);base64,/.test(val),
    "Format gambar harus base64 JPEG, PNG, atau WebP"
  );

export const enrollSchema = z.object({
  front: z.object({
    descriptor: descriptorSchema,
    imageBase64: imageBase64Schema,
  }),
  left: z.object({
    descriptor: descriptorSchema,
    imageBase64: imageBase64Schema,
  }),
  right: z.object({
    descriptor: descriptorSchema,
    imageBase64: imageBase64Schema,
  }),
});

export const challengeRequestSchema = z.object({
  actionType: z.enum(["CLOCK_IN", "CLOCK_OUT"]),
});

export const attendanceSubmitSchema = z.object({
  challengeNonce: z.string().min(10, "Token tantangan liveness wajib disertakan"),
  completedChallenges: z
    .array(z.enum(["BLINK_TWICE", "TURN_LEFT", "TURN_RIGHT"]))
    .min(1, "Verifikasi keaktifan wajah wajib diselesaikan"),
  descriptor: descriptorSchema,
  photoBase64: imageBase64Schema,
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accuracy: z.number().min(0).max(50000),
  deviceTimezone: z.string().min(2).max(80).optional(),
  notes: z.string().max(300).optional(),
});

export const leaveCreateSchema = z
  .object({
    type: z.enum(LEAVE_TYPES),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal mulai harus YYYY-MM-DD"),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal selesai harus YYYY-MM-DD"),
    reason: z.string().trim().min(5, "Alasan minimal 5 karakter").max(500),
    attachmentBase64: imageBase64Schema.optional(),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "Tanggal selesai tidak boleh lebih awal dari tanggal mulai",
    path: ["endDate"],
  });

export const officeSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Kode cabang minimal 2 karakter")
    .max(20)
    .toUpperCase(),
  name: z.string().trim().min(3, "Nama lokasi minimal 3 karakter").max(100),
  address: z.string().trim().min(5, "Alamat minimal 5 karakter").max(300),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  radiusMeters: z.number().int().min(15, "Radius minimal 15 meter").max(5000, "Radius maksimal 5000 meter"),
  timezone: z.string().trim().min(3).max(60).default("Asia/Jakarta"),
  isActive: z.boolean().optional(),
});

export const shiftSchema = z.object({
  name: z.string().trim().min(2, "Nama shift minimal 2 karakter").max(80),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Format jam masuk harus HH:mm"),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Format jam pulang harus HH:mm"),
  lateToleranceMinutes: z.number().int().min(0).max(180),
  earlyLeaveToleranceMinutes: z.number().int().min(0).max(180).default(0),
  isDefault: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export const employeeCreateSchema = z.object({
  employeeCode: z.string().trim().min(2).max(24).toUpperCase(),
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(100),
  email: z.string().trim().email("Format email tidak valid").toLowerCase(),
  password: z.string().min(6, "Password minimal 6 karakter"),
  role: z.enum(USER_ROLES).default("EMPLOYEE"),
  department: z.string().trim().min(2).max(80).default("Umum"),
  position: z.string().trim().min(2).max(80).default("Staf"),
  phone: z.string().trim().max(30).optional().nullable(),
  officeId: z.string().cuid().optional().nullable(),
  shiftId: z.string().cuid().optional().nullable(),
  isActive: z.boolean().optional(),
});

export const employeeUpdateSchema = z.object({
  employeeCode: z.string().trim().min(2).max(24).toUpperCase().optional(),
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  password: z.string().min(6).optional(),
  role: z.enum(USER_ROLES).optional(),
  department: z.string().trim().min(2).max(80).optional(),
  position: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().max(30).optional().nullable(),
  officeId: z.string().cuid().optional().nullable(),
  shiftId: z.string().cuid().optional().nullable(),
  isActive: z.boolean().optional(),
});

export const faceApproveSchema = z
  .object({
    decision: z.enum(["APPROVE", "REJECT"]),
    reason: z.string().trim().max(300).optional(),
  })
  .refine((v) => v.decision !== "REJECT" || (v.reason && v.reason.length >= 3), {
    message: "Alasan penolakan wajib diisi minimal 3 karakter",
    path: ["reason"],
  });

export const leaveReviewSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  reviewNote: z.string().trim().max(300).optional(),
});

export const settingsUpdateSchema = z.object({
  autoApproveFaceEnrollment: z.boolean().optional(),
  faceDistanceThreshold: z.number().min(0.25).max(0.75).optional(),
  maxGpsAccuracyMeters: z.number().int().min(20).max(1000).optional(),
  maxTravelSpeedKmh: z.number().int().min(20).max(500).optional(),
  enforceTimezoneMatch: z.boolean().optional(),
});
