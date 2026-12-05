import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientIp, getSessionFromRequest } from "@/lib/auth";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { computeCentroid } from "@/lib/face-server";
import { getSystemSettings } from "@/lib/settings";
import { saveBase64Image } from "@/lib/storage";
import { enrollSchema } from "@/lib/validators";

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return fail("UNAUTHORIZED", "Silakan login terlebih dahulu.", 401);
    }

    const body = await req.json();
    const parsed = enrollSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { id: session.sub },
    });

    if (!user || !user.isActive) {
      return fail("UNAUTHORIZED", "Akun tidak aktif atau tidak ditemukan.", 401);
    }

    if (user.faceStatus === "APPROVED") {
      return fail(
        "ALREADY_ENROLLED",
        "Wajah Anda sudah terdaftar dan disetujui. Hubungi Admin jika perlu reset biometrik.",
        409
      );
    }

    const samples = [
      parsed.front.descriptor,
      parsed.left.descriptor,
      parsed.right.descriptor,
    ];
    const centroid = computeCentroid(samples);

    const sampleFrontUrl = saveBase64Image(
      "enrollments",
      `${user.employeeCode}-front`,
      parsed.front.imageBase64
    );
    const sampleLeftUrl = saveBase64Image(
      "enrollments",
      `${user.employeeCode}-left`,
      parsed.left.imageBase64
    );
    const sampleRightUrl = saveBase64Image(
      "enrollments",
      `${user.employeeCode}-right`,
      parsed.right.imageBase64
    );

    const settings = await getSystemSettings();
    const nextFaceStatus = settings.autoApproveFaceEnrollment ? "APPROVED" : "PENDING";
    const now = new Date();

    await prisma.$transaction([
      prisma.faceProfile.upsert({
        where: { userId: user.id },
        update: {
          descriptorsJson: JSON.stringify({ samples, centroid }),
          sampleFrontUrl,
          sampleLeftUrl,
          sampleRightUrl,
          modelVersion: "vladmandic-face-api-v1",
        },
        create: {
          userId: user.id,
          descriptorsJson: JSON.stringify({ samples, centroid }),
          sampleFrontUrl,
          sampleLeftUrl,
          sampleRightUrl,
          modelVersion: "vladmandic-face-api-v1",
        },
      }),
      prisma.user.update({
        where: { id: user.id },
        data: {
          faceStatus: nextFaceStatus,
          faceRejectionReason: null,
          faceEnrolledAt: now,
          faceApprovedAt: nextFaceStatus === "APPROVED" ? now : null,
        },
      }),
      prisma.auditLog.create({
        data: {
          actorId: user.id,
          action: "FACE_ENROLLED",
          targetType: "User",
          targetId: user.id,
          metadataJson: JSON.stringify({
            autoApproved: settings.autoApproveFaceEnrollment,
            status: nextFaceStatus,
          }),
          ipAddress: getClientIp(req),
        },
      }),
    ]);

    return ok(
      {
        faceStatus: nextFaceStatus,
        sampleFrontUrl,
        sampleLeftUrl,
        sampleRightUrl,
      },
      nextFaceStatus === "APPROVED"
        ? "Registrasi wajah berhasil dan langsung aktif (Mode Demo)."
        : "Registrasi 3 sudut wajah berhasil dikirim. Menunggu verifikasi Admin."
    );
  } catch (err) {
    return handleApiError(err);
  }
}
