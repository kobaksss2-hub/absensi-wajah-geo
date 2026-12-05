import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-guard";
import { handleApiError, ok } from "@/lib/api-response";
import { buildAttendanceLogWhere } from "@/lib/log-query";

export async function GET(req: NextRequest) {
  try {
    const { errorResponse } = await requireAdmin(req);
    if (errorResponse) return errorResponse;

    const sp = req.nextUrl.searchParams;
    const page = Math.max(1, Number(sp.get("page") ?? "1") || 1);
    const pageSize = Math.min(100, Math.max(10, Number(sp.get("pageSize") ?? "25") || 25));

    const where = buildAttendanceLogWhere({
      from: sp.get("from"),
      to: sp.get("to"),
      officeId: sp.get("officeId"),
      status: sp.get("status"),
      suspiciousOnly: sp.get("suspiciousOnly") === "true",
      search: sp.get("search"),
    });

    const [total, logs] = await Promise.all([
      prisma.attendanceLog.count({ where }),
      prisma.attendanceLog.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              employeeCode: true,
              name: true,
              department: true,
              position: true,
            },
          },
          office: {
            select: {
              id: true,
              code: true,
              name: true,
              latitude: true,
              longitude: true,
              radiusMeters: true,
              timezone: true,
            },
          },
          shift: {
            select: {
              id: true,
              name: true,
              startTime: true,
              endTime: true,
            },
          },
        },
        orderBy: [{ dateKey: "desc" }, { updatedAt: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return ok({
      logs,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
