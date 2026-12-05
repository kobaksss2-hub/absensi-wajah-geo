import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-guard";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { shiftSchema } from "@/lib/validators";

export async function GET(req: NextRequest) {
  try {
    const { errorResponse } = await requireAdmin(req);
    if (errorResponse) return errorResponse;

    const shifts = await prisma.workShift.findMany({
      include: { _count: { select: { users: true } } },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    });

    return ok({ shifts });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { errorResponse } = await requireAdmin(req);
    if (errorResponse) return errorResponse;

    const body = await req.json();
    const parsed = shiftSchema.parse(body);

    const existing = await prisma.workShift.findUnique({ where: { name: parsed.name } });
    if (existing) {
      return fail("SHIFT_EXISTS", `Shift "${parsed.name}" sudah ada.`, 409);
    }

    const shift = await prisma.$transaction(async (tx) => {
      if (parsed.isDefault) {
        await tx.workShift.updateMany({ data: { isDefault: false } });
      }
      return tx.workShift.create({
        data: {
          name: parsed.name,
          startTime: parsed.startTime,
          endTime: parsed.endTime,
          lateToleranceMinutes: parsed.lateToleranceMinutes,
          earlyLeaveToleranceMinutes: parsed.earlyLeaveToleranceMinutes,
          isDefault: parsed.isDefault ?? false,
          isActive: parsed.isActive ?? true,
        },
      });
    });

    return ok({ shift }, "Jadwal shift berhasil ditambahkan.", 201);
  } catch (err) {
    return handleApiError(err);
  }
}
