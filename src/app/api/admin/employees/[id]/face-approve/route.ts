import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-guard";
import { getClientIp } from "@/lib/auth";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { faceApproveSchema } from "@/lib/validators";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { session, errorResponse } = await requireAdmin(req);
    if (errorResponse || !session) return errorResponse;

    const { id } = await context.params;
    const body = await req.json();
    const parsed = faceApproveSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { id },
      include: { faceProfile: true },
    });

    if (!user) {
      return fail("NOT_FOUND", "Karyawan tidak ditemukan.", 404);
    }

    if (!user.faceProfile) {
      return fail(
        "NO_FACE_PROFILE",
        "Karyawan belum mengirimkan sampel registrasi wajah.",
        400
      );
    }

    const isApprove = parsed.decision === "APPROVE";
    const updated = await prisma.$transaction(async (tx) => {
      const nextUser = await tx.user.update({
        where: { id },
        data: {
          faceStatus: isApprove ? "APPROVED" : "REJECTED",
          faceApprovedAt: isApprove ? new Date() : null,
          faceApprovedById: isApprove ? session.sub : null,
          faceRejectionReason: isApprove ? null : parsed.reason ?? "Sampel wajah ditolak",
        },
        select: {
          id: true,
          name: true,
          faceStatus: true,
          faceRejectionReason: true,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: session.sub,
          action: isApprove ? "FACE_APPROVED" : "FACE_REJECTED",
          targetType: "User",
          targetId: id,
          metadataJson: JSON.stringify({
            employeeName: user.name,
            reason: parsed.reason ?? null,
          }),
          ipAddress: getClientIp(req),
        },
      });

      return nextUser;
    });

    return ok(
      { user: updated },
      isApprove
        ? `Registrasi wajah ${user.name} disetujui.`
        : `Registrasi wajah ${user.name} ditolak.`
    );
  } catch (err) {
    return handleApiError(err);
  }
}
