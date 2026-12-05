import type { Prisma } from "@prisma/client";

export interface LogFilterParams {
  from?: string | null;
  to?: string | null;
  officeId?: string | null;
  status?: string | null;
  suspiciousOnly?: boolean;
  search?: string | null;
}

export function buildAttendanceLogWhere(params: LogFilterParams): Prisma.AttendanceLogWhereInput {
  const where: Prisma.AttendanceLogWhereInput = {};

  if (params.from || params.to) {
    where.dateKey = {
      ...(params.from ? { gte: params.from } : {}),
      ...(params.to ? { lte: params.to } : {}),
    };
  }

  if (params.officeId && params.officeId !== "ALL") {
    where.officeId = params.officeId;
  }

  if (params.status && params.status !== "ALL") {
    where.status = params.status;
  }

  if (params.suspiciousOnly) {
    where.OR = [{ clockInSuspicious: true }, { clockOutSuspicious: true }];
  }

  if (params.search && params.search.trim().length > 0) {
    const q = params.search.trim();
    where.user = {
      OR: [
        { name: { contains: q } },
        { employeeCode: { contains: q } },
        { email: { contains: q } },
      ],
    };
  }

  return where;
}
