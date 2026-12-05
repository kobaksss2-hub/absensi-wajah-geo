import ExcelJS from "exceljs";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-guard";
import { handleApiError } from "@/lib/api-response";
import { buildAttendanceLogWhere } from "@/lib/log-query";
import { formatTimeIndo } from "@/lib/utils";

const STATUS_LABELS: Record<string, string> = {
  PRESENT: "Hadir",
  LATE: "Terlambat",
  LEAVE: "Cuti",
  PERMIT: "Izin",
  SICK: "Sakit",
  ABSENT: "Alpa",
};

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(req: NextRequest) {
  try {
    const { errorResponse } = await requireAdmin(req);
    if (errorResponse) return errorResponse;

    const sp = req.nextUrl.searchParams;
    const format = sp.get("format") === "xlsx" ? "xlsx" : "csv";

    const where = buildAttendanceLogWhere({
      from: sp.get("from"),
      to: sp.get("to"),
      officeId: sp.get("officeId"),
      status: sp.get("status"),
      suspiciousOnly: sp.get("suspiciousOnly") === "true",
      search: sp.get("search"),
    });

    const logs = await prisma.attendanceLog.findMany({
      where,
      include: {
        user: { select: { employeeCode: true, name: true, department: true } },
        office: { select: { name: true, timezone: true } },
      },
      orderBy: [{ dateKey: "desc" }, { createdAt: "desc" }],
      take: 5000,
    });

    const rows = logs.map((log) => ({
      tanggal: log.dateKey,
      nip: log.user.employeeCode,
      nama: log.user.name,
      departemen: log.user.department,
      cabang: log.office.name,
      status: STATUS_LABELS[log.status] ?? log.status,
      jamMasuk: log.clockInAt ? formatTimeIndo(log.clockInAt, log.office.timezone) : "-",
      jarakMasukM: log.clockInDistanceMeters != null ? Math.round(log.clockInDistanceMeters) : "-",
      skorWajahMasuk: log.clockInFaceSimilarity != null ? `${log.clockInFaceSimilarity}%` : "-",
      jamPulang: log.clockOutAt ? formatTimeIndo(log.clockOutAt, log.office.timezone) : "-",
      jarakPulangM: log.clockOutDistanceMeters != null ? Math.round(log.clockOutDistanceMeters) : "-",
      skorWajahPulang: log.clockOutFaceSimilarity != null ? `${log.clockOutFaceSimilarity}%` : "-",
      terlambatMenit: log.lateMinutes,
      durasiKerjaMenit: log.workDurationMinutes,
      anomaliGps: log.clockInSuspicious || log.clockOutSuspicious ? "YA" : "TIDAK",
      catatanAnomali: [log.clockInAnomalyNotes, log.clockOutAnomalyNotes]
        .filter(Boolean)
        .join(" | "),
    }));

    const stamp = new Date().toISOString().slice(0, 10);

    if (format === "xlsx") {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet("Laporan Absensi");

      sheet.columns = [
        { header: "Tanggal", key: "tanggal", width: 14 },
        { header: "NIP", key: "nip", width: 12 },
        { header: "Nama Karyawan", key: "nama", width: 24 },
        { header: "Departemen", key: "departemen", width: 18 },
        { header: "Cabang Kantor", key: "cabang", width: 22 },
        { header: "Status", key: "status", width: 13 },
        { header: "Jam Masuk", key: "jamMasuk", width: 12 },
        { header: "Jarak Masuk (m)", key: "jarakMasukM", width: 16 },
        { header: "Skor Wajah Masuk", key: "skorWajahMasuk", width: 18 },
        { header: "Jam Pulang", key: "jamPulang", width: 12 },
        { header: "Jarak Pulang (m)", key: "jarakPulangM", width: 16 },
        { header: "Skor Wajah Pulang", key: "skorWajahPulang", width: 18 },
        { header: "Telat (Menit)", key: "terlambatMenit", width: 14 },
        { header: "Durasi (Menit)", key: "durasiKerjaMenit", width: 15 },
        { header: "Anomali GPS", key: "anomaliGps", width: 13 },
        { header: "Catatan Anomali", key: "catatanAnomali", width: 38 },
      ];

      sheet.getRow(1).font = { bold: true };
      rows.forEach((r) => sheet.addRow(r));

      const arrayBuffer = await workbook.xlsx.writeBuffer();
      return new NextResponse(Buffer.from(arrayBuffer), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="laporan-absensi-${stamp}.xlsx"`,
        },
      });
    }

    const headers = [
      "Tanggal",
      "NIP",
      "Nama Karyawan",
      "Departemen",
      "Cabang Kantor",
      "Status",
      "Jam Masuk",
      "Jarak Masuk (m)",
      "Skor Wajah Masuk",
      "Jam Pulang",
      "Jarak Pulang (m)",
      "Skor Wajah Pulang",
      "Telat (Menit)",
      "Durasi (Menit)",
      "Anomali GPS",
      "Catatan Anomali",
    ];

    const csvLines = [
      headers.map(escapeCsvCell).join(","),
      ...rows.map((r) =>
        [
          r.tanggal,
          r.nip,
          r.nama,
          r.departemen,
          r.cabang,
          r.status,
          r.jamMasuk,
          r.jarakMasukM,
          r.skorWajahMasuk,
          r.jamPulang,
          r.jarakPulangM,
          r.skorWajahPulang,
          r.terlambatMenit,
          r.durasiKerjaMenit,
          r.anomaliGps,
          r.catatanAnomali,
        ]
          .map(escapeCsvCell)
          .join(",")
      ),
    ];

    // UTF-8 BOM agar Excel langsung membaca karakter dengan benar
    const csvContent = "\uFEFF" + csvLines.join("\r\n");

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="laporan-absensi-${stamp}.csv"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
