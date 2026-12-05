import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-guard";
import { handleApiError, ok } from "@/lib/api-response";
import { getDateKeyInTimezone } from "@/lib/time";

export async function GET(req: NextRequest) {
  try {
    const { errorResponse } = await requireAdmin(req);
    if (errorResponse) return errorResponse;

    const now = new Date();
    const todayKey = getDateKeyInTimezone(now, "Asia/Jakarta");

    // 7 hari terakhir (dari 6 hari lalu s/d hari ini)
    const last7Keys: string[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 86400_000);
      last7Keys.push(getDateKeyInTimezone(d, "Asia/Jakarta"));
    }

    const [
      totalActiveEmployees,
      todayLogs,
      weeklyLogs,
      pendingFaceUsers,
      pendingLeavesCount,
      recentLogs,
    ] = await Promise.all([
      prisma.user.count({ where: { role: "EMPLOYEE", isActive: true } }),
      prisma.attendanceLog.findMany({
        where: { dateKey: todayKey },
        include: {
          user: { select: { id: true, name: true, employeeCode: true, department: true } },
          office: { select: { id: true, name: true } },
        },
      }),
      prisma.attendanceLog.findMany({
        where: { dateKey: { in: last7Keys } },
        select: { dateKey: true, status: true },
      }),
      prisma.user.count({ where: { role: "EMPLOYEE", faceStatus: "PENDING" } }),
      prisma.leaveRequest.count({ where: { status: "PENDING" } }),
      prisma.attendanceLog.findMany({
        take: 10,
        orderBy: { updatedAt: "desc" },
        include: {
          user: { select: { id: true, name: true, employeeCode: true, department: true } },
          office: { select: { id: true, name: true } },
        },
      }),
    ]);

    const presentToday = todayLogs.filter((l) => l.status === "PRESENT").length;
    const lateToday = todayLogs.filter((l) => l.status === "LATE").length;
    const leaveToday = todayLogs.filter((l) =>
      ["LEAVE", "PERMIT", "SICK"].includes(l.status)
    ).length;
    const accountedUserIds = new Set(todayLogs.map((l) => l.userId));
    const notYetToday = Math.max(0, totalActiveEmployees - accountedUserIds.size);
    const suspiciousToday = todayLogs.filter(
      (l) => l.clockInSuspicious || l.clockOutSuspicious
    ).length;

    const trend = last7Keys.map((dateKey) => {
      const dayItems = weeklyLogs.filter((l) => l.dateKey === dateKey);
      const label = new Intl.DateTimeFormat("id-ID", {
        weekday: "short",
        day: "numeric",
        month: "short",
      }).format(new Date(`${dateKey}T00:00:00+07:00`));

      return {
        dateKey,
        label,
        hadir: dayItems.filter((l) => l.status === "PRESENT").length,
        terlambat: dayItems.filter((l) => l.status === "LATE").length,
        izinCuti: dayItems.filter((l) => ["LEAVE", "PERMIT", "SICK"].includes(l.status)).length,
      };
    });

    return ok({
      todayKey,
      stats: {
        totalActiveEmployees,
        presentToday,
        lateToday,
        notYetToday,
        leaveToday,
        suspiciousToday,
        pendingFaceUsers,
        pendingLeavesCount,
      },
      trend,
      recentLogs,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
