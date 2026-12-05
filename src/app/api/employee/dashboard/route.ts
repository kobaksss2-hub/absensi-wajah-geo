import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { getDateKeyInTimezone } from "@/lib/time";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return fail("UNAUTHORIZED", "Silakan login terlebih dahulu.", 401);
    }

    const user = await prisma.user.findUnique({
      where: { id: session.sub },
      include: { office: true, shift: true },
    });

    if (!user || !user.isActive) {
      return fail("UNAUTHORIZED", "Akun tidak aktif atau tidak ditemukan.", 401);
    }

    const office =
      user.office && user.office.isActive
        ? user.office
        : await prisma.officeLocation.findFirst({ where: { isActive: true } });

    const shift =
      user.shift && user.shift.isActive
        ? user.shift
        : await prisma.workShift.findFirst({ where: { isDefault: true, isActive: true } });

    const timeZone = office?.timezone ?? "Asia/Jakarta";
    const todayKey = getDateKeyInTimezone(new Date(), timeZone);
    const monthPrefix = todayKey.slice(0, 7);

    const [todayAttendance, monthLogs, pendingLeaves] = await Promise.all([
      prisma.attendanceLog.findUnique({
        where: { userId_dateKey: { userId: user.id, dateKey: todayKey } },
      }),
      prisma.attendanceLog.findMany({
        where: {
          userId: user.id,
          dateKey: { startsWith: monthPrefix },
        },
      }),
      prisma.leaveRequest.count({
        where: { userId: user.id, status: "PENDING" },
      }),
    ]);

    const summary = {
      present: monthLogs.filter((l) => l.status === "PRESENT").length,
      late: monthLogs.filter((l) => l.status === "LATE").length,
      leave: monthLogs.filter((l) => ["LEAVE", "PERMIT", "SICK"].includes(l.status)).length,
      absent: monthLogs.filter((l) => l.status === "ABSENT").length,
    };

    return ok({
      user: {
        id: user.id,
        employeeCode: user.employeeCode,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
        position: user.position,
        faceStatus: user.faceStatus,
        faceRejectionReason: user.faceRejectionReason,
      },
      office,
      shift,
      todayKey,
      todayAttendance,
      monthSummary: summary,
      pendingLeaves,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
