import bcrypt from "bcryptjs";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-guard";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { employeeCreateSchema } from "@/lib/validators";

export async function GET(req: NextRequest) {
  try {
    const { errorResponse } = await requireAdmin(req);
    if (errorResponse) return errorResponse;

    const search = req.nextUrl.searchParams.get("search")?.trim() ?? "";
    const faceStatus = req.nextUrl.searchParams.get("faceStatus");
    const officeId = req.nextUrl.searchParams.get("officeId");

    const employees = await prisma.user.findMany({
      where: {
        ...(faceStatus && faceStatus !== "ALL" ? { faceStatus } : {}),
        ...(officeId && officeId !== "ALL" ? { officeId } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search } },
                { email: { contains: search } },
                { employeeCode: { contains: search } },
                { department: { contains: search } },
              ],
            }
          : {}),
      },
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
        faceRejectionReason: true,
        faceEnrolledAt: true,
        faceApprovedAt: true,
        officeId: true,
        shiftId: true,
        createdAt: true,
        office: { select: { id: true, name: true, code: true } },
        shift: { select: { id: true, name: true, startTime: true, endTime: true } },
        faceProfile: {
          select: {
            id: true,
            sampleFrontUrl: true,
            sampleLeftUrl: true,
            sampleRightUrl: true,
            createdAt: true,
          },
        },
      },
      orderBy: [{ faceStatus: "asc" }, { createdAt: "desc" }],
    });

    return ok({ employees });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { errorResponse } = await requireAdmin(req);
    if (errorResponse) return errorResponse;

    const body = await req.json();
    const parsed = employeeCreateSchema.parse(body);

    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email: parsed.email }, { employeeCode: parsed.employeeCode }],
      },
    });

    if (existing) {
      return fail(
        "USER_EXISTS",
        existing.email === parsed.email
          ? `Email ${parsed.email} sudah terdaftar.`
          : `NIP/Kode ${parsed.employeeCode} sudah terdaftar.`,
        409
      );
    }

    const passwordHash = await bcrypt.hash(parsed.password, 10);

    const employee = await prisma.user.create({
      data: {
        employeeCode: parsed.employeeCode,
        name: parsed.name,
        email: parsed.email,
        passwordHash,
        role: parsed.role,
        department: parsed.department,
        position: parsed.position,
        phone: parsed.phone ?? null,
        officeId: parsed.officeId ?? null,
        shiftId: parsed.shiftId ?? null,
        isActive: parsed.isActive ?? true,
        faceStatus: "UNREGISTERED",
      },
      select: {
        id: true,
        employeeCode: true,
        name: true,
        email: true,
        role: true,
        department: true,
        position: true,
        faceStatus: true,
        isActive: true,
      },
    });

    return ok({ employee }, "Data karyawan berhasil ditambahkan.", 201);
  } catch (err) {
    return handleApiError(err);
  }
}
