import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-guard";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { shiftSchema } from "@/lib/validators";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { errorResponse } = await requireAdmin(req);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const body = await req.json();
    const parsed = shiftSchema.partial().parse(body);

    const existing = await prisma.workShift.findUnique({ where: { id } });
    if (!existing) {
      return fail("NOT_FOUND", "Shift tidak ditemukan.", 404);
    }

    const shift = await prisma.$transaction(async (tx) => {
      if (parsed.isDefault) {
        await tx.workShift.updateMany({
          where: { id: { not: id } },
          data: { isDefault: false },
        });
      }
      return tx.workShift.update({
        where: { id },
        data: parsed,
      });
    });

    return ok({ shift }, "Jadwal shift berhasil diperbarui.");
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { errorResponse } = await requireAdmin(req);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const shift = await prisma.workShift.findUnique({
      where: { id },
      include: { _count: { select: { users: true, attendanceLogs: true } } },
    });

    if (!shift) {
      return fail("NOT_FOUND", "Shift tidak ditemukan.", 404);
    }

    if (shift.isDefault) {
      return fail("CANNOT_DELETE_DEFAULT", "Shift default tidak dapat dihapus.", 400);
    }

    if (shift._count.users > 0 || shift._count.attendanceLogs > 0) {
      await prisma.workShift.update({ where: { id }, data: { isActive: false } });
      return ok({ deactivated: true }, "Shift sedang digunakan sehingga dinonaktifkan.");
    }

    await prisma.workShift.delete({ where: { id } });
    return ok({ deleted: true }, "Jadwal shift berhasil dihapus.");
  } catch (err) {
    return handleApiError(err);
  }
}
