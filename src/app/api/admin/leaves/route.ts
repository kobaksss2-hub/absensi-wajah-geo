import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-guard";
import { handleApiError, ok } from "@/lib/api-response";

export async function GET(req: NextRequest) {
  try {
    const { errorResponse } = await requireAdmin(req);
    if (errorResponse) return errorResponse;

    const status = req.nextUrl.searchParams.get("status");

    const leaves = await prisma.leaveRequest.findMany({
      where: status && status !== "ALL" ? { status } : undefined,
      include: {
        user: {
          select: {
            id: true,
            employeeCode: true,
            name: true,
            department: true,
            position: true,
            officeId: true,
            shiftId: true,
          },
        },
        reviewedBy: { select: { id: true, name: true } },
      },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    });

    return ok({ leaves });
  } catch (err) {
    return handleApiError(err);
  }
}
