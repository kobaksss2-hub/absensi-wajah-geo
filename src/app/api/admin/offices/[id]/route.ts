import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-guard";
import { getClientIp } from "@/lib/auth";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { officeSchema } from "@/lib/validators";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { session, errorResponse } = await requireAdmin(req);
    if (errorResponse || !session) return errorResponse;

    const { id } = await context.params;
    const body = await req.json();
    const parsed = officeSchema.partial().parse(body);

    const existing = await prisma.officeLocation.findUnique({ where: { id } });
    if (!existing) {
      return fail("NOT_FOUND", "Lokasi kantor tidak ditemukan.", 404);
    }

    if (parsed.code && parsed.code !== existing.code) {
      const conflict = await prisma.officeLocation.findUnique({
        where: { code: parsed.code },
      });
      if (conflict) {
        return fail("OFFICE_CODE_EXISTS", `Kode cabang ${parsed.code} sudah digunakan.`, 409);
      }
    }

    const office = await prisma.officeLocation.update({
      where: { id },
      data: parsed,
    });

    await prisma.auditLog.create({
      data: {
        actorId: session.sub,
        action: "OFFICE_UPDATED",
        targetType: "OfficeLocation",
        targetId: office.id,
        metadataJson: JSON.stringify(parsed),
        ipAddress: getClientIp(req),
      },
    });

    return ok({ office }, "Lokasi kantor berhasil diperbarui.");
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
    const office = await prisma.officeLocation.findUnique({
      where: { id },
      include: { _count: { select: { attendanceLogs: true, users: true } } },
    });

    if (!office) {
      return fail("NOT_FOUND", "Lokasi kantor tidak ditemukan.", 404);
    }

    if (office._count.attendanceLogs > 0 || office._count.users > 0) {
      await prisma.officeLocation.update({
        where: { id },
        data: { isActive: false },
      });
      return ok(
        { deactivated: true },
        "Cabang memiliki riwayat absensi/karyawan sehingga dinonaktifkan (arsip)."
      );
    }

    await prisma.officeLocation.delete({ where: { id } });

    await prisma.auditLog.create({
      data: {
        actorId: session.sub,
        action: "OFFICE_DELETED",
        targetType: "OfficeLocation",
        targetId: id,
        metadataJson: JSON.stringify({ code: office.code, name: office.name }),
        ipAddress: getClientIp(req),
      },
    });

    return ok({ deleted: true }, "Lokasi kantor berhasil dihapus.");
  } catch (err) {
    return handleApiError(err);
  }
}
