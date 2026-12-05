import { NextRequest } from "next/server";
import { getClientIp, getSessionFromRequest } from "@/lib/auth";
import { fail, handleApiError, ok } from "@/lib/api-response";
import {
  AttendanceDomainError,
  processAttendanceAction,
} from "@/lib/attendance-service";
import { checkRateLimit } from "@/lib/rate-limit";
import { attendanceSubmitSchema } from "@/lib/validators";

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return fail("UNAUTHORIZED", "Silakan login terlebih dahulu.", 401);
    }

    const rate = checkRateLimit(`clockout:${session.sub}`, 20, 60_000);
    if (!rate.allowed) {
      return fail(
        "RATE_LIMITED",
        `Terlalu banyak percobaan absensi. Coba lagi dalam ${rate.retryAfterSeconds} detik.`,
        429
      );
    }

    const body = await req.json();
    const input = attendanceSubmitSchema.parse(body);

    const result = await processAttendanceAction({
      userId: session.sub,
      actionType: "CLOCK_OUT",
      challengeNonce: input.challengeNonce,
      completedChallenges: input.completedChallenges,
      descriptor: input.descriptor,
      photoBase64: input.photoBase64,
      latitude: input.latitude,
      longitude: input.longitude,
      accuracy: input.accuracy,
      deviceTimezone: input.deviceTimezone,
      notes: input.notes,
      ipAddress: getClientIp(req),
      userAgent: req.headers.get("user-agent") ?? "unknown",
    });

    return ok(
      {
        attendance: result.record,
        faceSimilarity: result.faceSimilarity,
        distanceMeters: result.distanceMeters,
        isSuspicious: result.isSuspicious,
        anomalyNotes: result.anomalyNotes,
      },
      `Absensi pulang berhasil dicatat (kemiripan wajah ${result.faceSimilarity}%, jarak ${result.distanceMeters}m).`
    );
  } catch (err) {
    if (err instanceof AttendanceDomainError) {
      return fail(err.code, err.message, err.status, err.details);
    }
    return handleApiError(err);
  }
}
