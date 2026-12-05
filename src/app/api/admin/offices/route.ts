import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-guard";
import { getClientIp } from "@/lib/auth";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { officeSchema } from "@/lib/validators";

export async function GET(req: NextRequest) {
  try {
    const { errorResponse } = await requireAdmin(req);
    if (errorResponse) return errorResponse;

    const offices = await prisma.officeLocation.findMany({
      include: {
        _count: { select: { users: true, attendanceLogs: true } },
      },
      orderBy: { createdAt: "asc" },
    });

    return ok({ offices });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { session, errorResponse } = await requireAdmin(req);
    if (errorResponse || !session) return errorResponse;

    const body = await req.json();
    const parsed = officeSchema.parse(body);

    const existing = await prisma.officeLocation.findUnique({
      where: { code: parsed.code },
    });
    if (existing) {
      return fail("OFFICE_CODE_EXISTS", `Kode cabang ${parsed.code} sudah digunakan.`, 409);
    }

    const office = await prisma.officeLocation.create({
      data: {
        code: parsed.code,
        name: parsed.name,
        address: parsed.address,
        latitude: parsed.latitude,
        longitude: parsed.longitude,
        radiusMeters: parsed.radiusMeters,
        timezone: parsed.timezone,
        isActive: parsed.isActive ?? true,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: session.sub,
        action: "OFFICE_CREATED",
        targetType: "OfficeLocation",
        targetId: office.id,
        metadataJson: JSON.stringify({ code: office.code, name: office.name }),
        ipAddress: getClientIp(req),
      },
    });

    return ok({ office }, "Lokasi kantor berhasil ditambahkan.", 201);
  } catch (err) {
    return handleApiError(err);
  }
}
