export function getDateKeyInTimezone(date: Date = new Date(), timeZone = "Asia/Jakarta"): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function getTimeMinutesInTimezone(date: Date, timeZone = "Asia/Jakarta"): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return hour * 60 + minute;
}

export function parseHHmmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function computeClockInStatus(
  now: Date,
  shiftStartTime: string,
  lateToleranceMinutes: number,
  timeZone = "Asia/Jakarta"
): { status: "PRESENT" | "LATE"; lateMinutes: number } {
  const nowMinutes = getTimeMinutesInTimezone(now, timeZone);
  const startMinutes = parseHHmmToMinutes(shiftStartTime);
  const diff = nowMinutes - startMinutes;

  if (diff > lateToleranceMinutes) {
    return { status: "LATE", lateMinutes: diff };
  }
  return { status: "PRESENT", lateMinutes: 0 };
}

export function enumerateDateKeys(startDate: string, endDate: string): string[] {
  const results: string[] = [];
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    return results;
  }

  const cursor = new Date(start);
  let safety = 0;
  while (cursor <= end && safety < 62) {
    results.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    safety++;
  }
  return results;
}
