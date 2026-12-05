import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-guard";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { enumerateDateKeys } from "@/lib/time";
import { leaveReviewSchema } from "@/lib/validators";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { session, errorResponse } = await requireAdmin(req);
    if (errorResponse || !session) return errorResponse;

    const { id } = await context.params;
    const body = await req.json();
    const parsed = leaveReviewSchema.parse(body);

    const leave = await prisma.leaveRequest.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, officeId: true, shiftId: true } },
      },
    });

    if (!leave) {
      return fail("NOT_FOUND", "Pengajuan izin/cuti tidak ditemukan.", 404);
    }

    if (leave.status !== "PENDING") {
      return fail("ALREADY_REVIEWED", "Pengajuan ini sudah diproses sebelumnya.", 409);
    }

    const fallbackOffice =
      leave.user.officeId ??
      (await prisma.officeLocation.findFirst({ where: { isActive: true } }))?.id;

    const updated = await prisma.$transaction(async (tx) => {
      const nextLeave = await tx.leaveRequest.update({
        where: { id },
        data: {
          status: parsed.decision,
          reviewedById: session.sub,
          reviewedAt: new Date(),
          reviewNote: parsed.reviewNote ?? null,
        },
      });

      if (parsed.decision === "APPROVED" && fallbackOffice) {
        const dates = enumerateDateKeys(leave.startDate, leave.endDate);
        for (const dateKey of dates) {
          await tx.attendanceLog.upsert({
            where: { userId_dateKey: { userId: leave.userId, dateKey } },
            update: {
              status: leave.type,
              notes: leave.reason,
            },
            create: {
              userId: leave.userId,
              officeId: fallbackOffice,
              shiftId: leave.user.shiftId,
              dateKey,
              status: leave.type,
              notes: leave.reason,
            },
          });
        }
      }

      return nextLeave;
    });

    return ok(
      { leave: updated },
      parsed.decision === "APPROVED"
        ? "Pengajuan disetujui dan disinkronkan ke log absensi."
        : "Pengajuan izin/cuti ditolak."
    );
  } catch (err) {
    return handleApiError(err);
  }
}
