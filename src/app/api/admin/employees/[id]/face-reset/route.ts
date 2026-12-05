import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-guard";
import { getClientIp } from "@/lib/auth";
import { fail, handleApiError, ok } from "@/lib/api-response";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { session, errorResponse } = await requireAdmin(req);
    if (errorResponse || !session) return errorResponse;

    const { id } = await context.params;
    const user = await prisma.user.findUnique({ where: { id } });

    if (!user) {
      return fail("NOT_FOUND", "Karyawan tidak ditemukan.", 404);
    }

    await prisma.$transaction([
      prisma.faceProfile.deleteMany({ where: { userId: id } }),
      prisma.user.update({
        where: { id },
        data: {
          faceStatus: "UNREGISTERED",
          faceRejectionReason: null,
          faceEnrolledAt: null,
          faceApprovedAt: null,
          faceApprovedById: null,
        },
      }),
      prisma.auditLog.create({
        data: {
          actorId: session.sub,
          action: "FACE_BIOMETRIC_RESET",
          targetType: "User",
          targetId: id,
          metadataJson: JSON.stringify({ employeeName: user.name }),
          ipAddress: getClientIp(req),
        },
      }),
    ]);

    return ok(
      { reset: true },
      `Data biometrik wajah ${user.name} telah direset. Karyawan dapat mendaftar ulang.`
    );
  } catch (err) {
    return handleApiError(err);
  }
}
