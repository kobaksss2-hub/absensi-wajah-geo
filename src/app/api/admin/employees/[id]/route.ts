import bcrypt from "bcryptjs";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-guard";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { employeeUpdateSchema } from "@/lib/validators";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { errorResponse } = await requireAdmin(req);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const body = await req.json();
    const parsed = employeeUpdateSchema.parse(body);

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      return fail("NOT_FOUND", "Karyawan tidak ditemukan.", 404);
    }

    const updateData: Record<string, unknown> = {
      ...(parsed.employeeCode !== undefined ? { employeeCode: parsed.employeeCode } : {}),
      ...(parsed.name !== undefined ? { name: parsed.name } : {}),
      ...(parsed.email !== undefined ? { email: parsed.email } : {}),
      ...(parsed.role !== undefined ? { role: parsed.role } : {}),
      ...(parsed.department !== undefined ? { department: parsed.department } : {}),
      ...(parsed.position !== undefined ? { position: parsed.position } : {}),
      ...(parsed.phone !== undefined ? { phone: parsed.phone } : {}),
      ...(parsed.officeId !== undefined ? { officeId: parsed.officeId } : {}),
      ...(parsed.shiftId !== undefined ? { shiftId: parsed.shiftId } : {}),
      ...(parsed.isActive !== undefined ? { isActive: parsed.isActive } : {}),
    };

    if (parsed.password) {
      updateData.passwordHash = await bcrypt.hash(parsed.password, 10);
    }

    const employee = await prisma.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        employeeCode: true,
        name: true,
        email: true,
        role: true,
        department: true,
        position: true,
        phone: true,
        isActive: true,
        faceStatus: true,
        officeId: true,
        shiftId: true,
      },
    });

    return ok({ employee }, "Data karyawan berhasil diperbarui.");
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { session, errorResponse } = await requireAdmin(req);
    if (errorResponse || !session) return errorResponse;

    const { id } = await context.params;
    if (id === session.sub) {
      return fail("CANNOT_DELETE_SELF", "Anda tidak dapat menghapus akun Anda sendiri.", 400);
    }

    const user = await prisma.user.findUnique({
      where: { id },
      include: { _count: { select: { attendanceLogs: true } } },
    });

    if (!user) {
      return fail("NOT_FOUND", "Karyawan tidak ditemukan.", 404);
    }

    if (user._count.attendanceLogs > 0) {
      await prisma.user.update({ where: { id }, data: { isActive: false } });
      return ok(
        { deactivated: true },
        "Karyawan memiliki riwayat absensi sehingga dinonaktifkan agar log audit tetap terjaga."
      );
    }

    await prisma.user.delete({ where: { id } });
    return ok({ deleted: true }, "Data karyawan berhasil dihapus.");
  } catch (err) {
    return handleApiError(err);
  }
}
