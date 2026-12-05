import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { getDateKeyInTimezone } from "@/lib/time";

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return fail("UNAUTHORIZED", "Silakan login terlebih dahulu.", 401);
    }

    const monthParam = req.nextUrl.searchParams.get("month");
    const month =
      monthParam && /^\d{4}-\d{2}$/.test(monthParam)
        ? monthParam
        : getDateKeyInTimezone(new Date()).slice(0, 7);

    const logs = await prisma.attendanceLog.findMany({
      where: {
        userId: session.sub,
        dateKey: { startsWith: month },
      },
      include: {
        office: { select: { id: true, name: true, code: true, timezone: true } },
        shift: { select: { id: true, name: true, startTime: true, endTime: true } },
      },
      orderBy: { dateKey: "desc" },
    });

    const summary = {
      total: logs.length,
      present: logs.filter((l) => l.status === "PRESENT").length,
      late: logs.filter((l) => l.status === "LATE").length,
      leave: logs.filter((l) => l.status === "LEAVE").length,
      permit: logs.filter((l) => l.status === "PERMIT").length,
      sick: logs.filter((l) => l.status === "SICK").length,
      absent: logs.filter((l) => l.status === "ABSENT").length,
    };

    return ok({ month, summary, logs });
  } catch (err) {
    return handleApiError(err);
  }
}
