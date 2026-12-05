import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { saveBase64Image } from "@/lib/storage";
import { leaveCreateSchema } from "@/lib/validators";

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return fail("UNAUTHORIZED", "Silakan login terlebih dahulu.", 401);
    }

    const leaves = await prisma.leaveRequest.findMany({
      where: { userId: session.sub },
      include: {
        reviewedBy: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return ok({ leaves });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return fail("UNAUTHORIZED", "Silakan login terlebih dahulu.", 401);
    }

    const body = await req.json();
    const parsed = leaveCreateSchema.parse(body);

    const overlap = await prisma.leaveRequest.findFirst({
      where: {
        userId: session.sub,
        status: { in: ["PENDING", "APPROVED"] },
        startDate: { lte: parsed.endDate },
        endDate: { gte: parsed.startDate },
      },
    });

    if (overlap) {
      return fail(
        "LEAVE_OVERLAP",
        `Terdapat pengajuan izin/cuti lain yang bertabrakan pada rentang tanggal ${overlap.startDate} s/d ${overlap.endDate}.`,
        409
      );
    }

    const attachmentUrl = parsed.attachmentBase64
      ? saveBase64Image("leaves", session.employeeCode, parsed.attachmentBase64)
      : null;

    const leave = await prisma.leaveRequest.create({
      data: {
        userId: session.sub,
        type: parsed.type,
        startDate: parsed.startDate,
        endDate: parsed.endDate,
        reason: parsed.reason,
        attachmentUrl,
        status: "PENDING",
      },
    });

    return ok({ leave }, "Pengajuan izin/cuti berhasil dikirim.", 201);
  } catch (err) {
    return handleApiError(err);
  }
}
