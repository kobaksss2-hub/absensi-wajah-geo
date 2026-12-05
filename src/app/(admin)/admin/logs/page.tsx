"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Download,
  Eye,
  FileSpreadsheet,
  Search,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import { LeafletMap } from "@/components/shared/LeafletMap";
import { AttendanceStatusBadge } from "@/components/shared/StatusBadge";
import { Badge, Skeleton } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { formatDurationMinutes, formatTimeIndo } from "@/lib/utils";

interface AuditLogRow {
  id: string;
  dateKey: string;
  status: string;
  clockInAt: string | null;
  clockInLat: number | null;
  clockInLng: number | null;
  clockInAccuracy: number | null;
  clockInDistanceMeters: number | null;
  clockInFaceSimilarity: number | null;
  clockInFaceDistance: number | null;
  clockInPhotoUrl: string | null;
  clockInLivenessType: string | null;
  clockInDeviceTimezone: string | null;
  clockInIp: string | null;
  clockInSuspicious: boolean;
  clockInAnomalyNotes: string | null;
  clockOutAt: string | null;
  clockOutLat: number | null;
  clockOutLng: number | null;
  clockOutAccuracy: number | null;
  clockOutDistanceMeters: number | null;
  clockOutFaceSimilarity: number | null;
  clockOutPhotoUrl: string | null;
  clockOutLivenessType: string | null;
  clockOutSuspicious: boolean;
  clockOutAnomalyNotes: string | null;
  lateMinutes: number;
  workDurationMinutes: number;
  notes: string | null;
  user: { id: string; employeeCode: string; name: string; department: string; position: string };
  office: {
    id: string;
    code: string;
    name: string;
    latitude: number;
    longitude: number;
    radiusMeters: number;
    timezone: string;
  };
  shift: { id: string; name: string; startTime: string; endTime: string } | null;
}

interface OfficeOpt {
  id: string;
  name: string;
}

export default function AdminLogsPage() {
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [offices, setOffices] = useState<OfficeOpt[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedLog, setSelectedLog] = useState<AuditLogRow | null>(null);

  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [officeId, setOfficeId] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [search, setSearch] = useState("");
  const [suspiciousOnly, setSuspiciousOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const buildQueryString = useCallback(
    (extra?: Record<string, string>) => {
      const params = new URLSearchParams();
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      if (officeId !== "ALL") params.set("officeId", officeId);
      if (status !== "ALL") params.set("status", status);
      if (search.trim()) params.set("search", search.trim());
      if (suspiciousOnly) params.set("suspiciousOnly", "true");
      params.set("page", String(page));
      if (extra) {
        for (const [k, v] of Object.entries(extra)) params.set(k, v);
      }
      return params.toString();
    },
    [from, to, officeId, status, search, suspiciousOnly, page]
  );

  useEffect(() => {
    fetch("/api/admin/offices")
      .then((r) => r.json())
      .then((j) => {
        if (j.success) setOffices(j.data.offices);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch(`/api/admin/logs?${buildQueryString()}`);
        const json = await res.json();
        if (!active) return;
        if (res.ok && json.success) {
          setLogs(json.data.logs);
          setTotalPages(json.data.pagination.totalPages);
        } else {
          toast.error(json.error?.message ?? "Gagal memuat log absensi.");
        }
      } catch {
        if (active) toast.error("Gagal menghubungi server.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [buildQueryString]);

  function handleExport(format: "csv" | "xlsx") {
    const qs = buildQueryString({ format });
    const link = document.createElement("a");
    link.href = `/api/admin/logs/export?${qs}`;
    link.download = `laporan-absensi.${format}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    toast.success(`Mengunduh laporan format ${format.toUpperCase()}...`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Log Audit &amp; Laporan Absensi</h1>
          <p className="text-sm text-slate-500">
            Audit foto selfie, posisi GPS di peta, skor kecocokan wajah, dan ekspor laporan ke CSV atau Excel.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => handleExport("csv")}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button size="sm" onClick={() => handleExport("xlsx")}>
            <FileSpreadsheet className="h-4 w-4" />
            Export Excel (.xlsx)
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative lg:col-span-2">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Cari nama atau NIP..."
                value={search}
                onChange={(e) => {
                  setPage(1);
                  setSearch(e.target.value);
                }}
                className="pl-9"
              />
            </div>
            <Input
              type="date"
              value={from}
              onChange={(e) => {
                setPage(1);
                setFrom(e.target.value);
              }}
              aria-label="Dari tanggal"
            />
            <Input
              type="date"
              value={to}
              onChange={(e) => {
                setPage(1);
                setTo(e.target.value);
              }}
              aria-label="Sampai tanggal"
            />
            <select
              value={officeId}
              onChange={(e) => {
                setPage(1);
                setOfficeId(e.target.value);
              }}
              className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="ALL">Semua Cabang</option>
              {offices.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
            <select
              value={status}
              onChange={(e) => {
                setPage(1);
                setStatus(e.target.value);
              }}
              className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="ALL">Semua Status</option>
              <option value="PRESENT">Hadir</option>
              <option value="LATE">Terlambat</option>
              <option value="PERMIT">Izin</option>
              <option value="LEAVE">Cuti</option>
              <option value="SICK">Sakit</option>
            </select>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <Switch
                checked={suspiciousOnly}
                onCheckedChange={(v) => {
                  setPage(1);
                  setSuspiciousOnly(v);
                }}
              />
              <span>Tampilkan hanya yang memiliki anomali GPS / zona waktu</span>
            </label>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setFrom("");
                setTo("");
                setOfficeId("ALL");
                setStatus("ALL");
                setSearch("");
                setSuspiciousOnly(false);
                setPage(1);
              }}
            >
              Reset Filter
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      {loading ? (
        <Skeleton className="h-96 rounded-2xl" />
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Tanggal</th>
                    <th className="px-4 py-3">Karyawan</th>
                    <th className="px-4 py-3">Cabang</th>
                    <th className="px-4 py-3">Masuk</th>
                    <th className="px-4 py-3">Pulang</th>
                    <th className="px-4 py-3">Wajah / Jarak</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Audit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                        Tidak ada log absensi ditemukan.
                      </td>
                    </tr>
                  ) : (
                    logs.map((log) => {
                      const hasAnomaly = log.clockInSuspicious || log.clockOutSuspicious;
                      return (
                        <tr key={log.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono text-xs text-slate-600">{log.dateKey}</td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-slate-900">{log.user.name}</p>
                            <p className="text-xs text-slate-500">{log.user.employeeCode}</p>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">{log.office.name}</td>
                          <td className="px-4 py-3 font-mono text-xs">
                            {formatTimeIndo(log.clockInAt, log.office.timezone)}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs">
                            {formatTimeIndo(log.clockOutAt, log.office.timezone)}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            {log.clockInFaceSimilarity != null ? `${log.clockInFaceSimilarity}%` : "-"} /{" "}
                            {log.clockInDistanceMeters != null ? `${Math.round(log.clockInDistanceMeters)}m` : "-"}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-1">
                              <AttendanceStatusBadge status={log.status} />
                              {hasAnomaly && (
                                <Badge variant="danger">
                                  <AlertTriangle className="h-3 w-3" />
                                  Anomali
                                </Badge>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button size="sm" variant="outline" onClick={() => setSelectedLog(log)}>
                              <Eye className="h-3.5 w-3.5" />
                              Detail
                            </Button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
                <span>
                  Halaman {page} dari {totalPages}
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Sebelumnya
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Berikutnya
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Detail Audit Modal */}
      <Dialog open={Boolean(selectedLog)} onOpenChange={(o) => !o && setSelectedLog(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              Detail Audit Absensi — {selectedLog?.user.name} ({selectedLog?.dateKey})
            </DialogTitle>
            <DialogDescription>
              {selectedLog?.office.name} • Durasi kerja:{" "}
              {formatDurationMinutes(selectedLog?.workDurationMinutes)}
            </DialogDescription>
          </DialogHeader>

          {selectedLog && (
            <div className="space-y-5">
              {(selectedLog.clockInSuspicious || selectedLog.clockOutSuspicious) && (
                <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <div>
                    <p className="font-semibold">Deteksi Anomali GPS / Perangkat</p>
                    <p>{selectedLog.clockInAnomalyNotes || selectedLog.clockOutAnomalyNotes}</p>
                  </div>
                </div>
              )}

              {/* Foto Bukti Clock-In & Clock-Out */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2 rounded-xl border border-slate-200 p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900">Bukti Clock-In</span>
                    <span className="font-mono text-slate-500">
                      {formatTimeIndo(selectedLog.clockInAt, selectedLog.office.timezone)}
                    </span>
                  </div>
                  {selectedLog.clockInPhotoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={selectedLog.clockInPhotoUrl}
                      alt="Selfie Masuk"
                      className="aspect-video w-full rounded-lg object-cover bg-slate-100"
                    />
                  ) : (
                    <div className="flex aspect-video items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-400">
                      Tidak ada foto masuk
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-1 text-[11px] text-slate-600">
                    <span>Skor Wajah: <strong>{selectedLog.clockInFaceSimilarity ?? "-"}%</strong></span>
                    <span>Jarak: <strong>{selectedLog.clockInDistanceMeters != null ? `${Math.round(selectedLog.clockInDistanceMeters)}m` : "-"}</strong></span>
                    <span>Akurasi GPS: ±{selectedLog.clockInAccuracy ?? "-"}m</span>
                    <span>TZ: {selectedLog.clockInDeviceTimezone ?? "-"}</span>
                  </div>
                </div>

                <div className="space-y-2 rounded-xl border border-slate-200 p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900">Bukti Clock-Out</span>
                    <span className="font-mono text-slate-500">
                      {formatTimeIndo(selectedLog.clockOutAt, selectedLog.office.timezone)}
                    </span>
                  </div>
                  {selectedLog.clockOutPhotoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={selectedLog.clockOutPhotoUrl}
                      alt="Selfie Pulang"
                      className="aspect-video w-full rounded-lg object-cover bg-slate-100"
                    />
                  ) : (
                    <div className="flex aspect-video items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-400">
                      Belum / tidak ada foto pulang
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-1 text-[11px] text-slate-600">
                    <span>Skor Wajah: <strong>{selectedLog.clockOutFaceSimilarity ?? "-"}%</strong></span>
                    <span>Jarak: <strong>{selectedLog.clockOutDistanceMeters != null ? `${Math.round(selectedLog.clockOutDistanceMeters)}m` : "-"}</strong></span>
                    <span>Akurasi GPS: ±{selectedLog.clockOutAccuracy ?? "-"}m</span>
                    <span>Liveness: {selectedLog.clockOutLivenessType ?? "-"}</span>
                  </div>
                </div>
              </div>

              {/* Peta Geofencing Posisi Karyawan */}
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-700">
                  Visualisasi Titik Lokasi Absen vs Radius Kantor ({selectedLog.office.radiusMeters}m)
                </p>
                <LeafletMap
                  officeLat={selectedLog.office.latitude}
                  officeLng={selectedLog.office.longitude}
                  officeName={selectedLog.office.name}
                  radiusMeters={selectedLog.office.radiusMeters}
                  employeeLat={selectedLog.clockInLat}
                  employeeLng={selectedLog.clockInLng}
                  employeeLabel={`Clock-In: ${selectedLog.user.name}`}
                  heightClassName="h-60"
                />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
