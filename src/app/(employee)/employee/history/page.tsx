"use client";

import { useEffect, useMemo, useState } from "react";
import { Calendar, Eye } from "lucide-react";
import { toast } from "sonner";
import { AttendanceStatusBadge } from "@/components/shared/StatusBadge";
import { Skeleton } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDateIndo, formatDurationMinutes, formatTimeIndo } from "@/lib/utils";

interface HistoryLog {
  id: string;
  dateKey: string;
  status: string;
  clockInAt: string | null;
  clockInDistanceMeters: number | null;
  clockInFaceSimilarity: number | null;
  clockInPhotoUrl: string | null;
  clockOutAt: string | null;
  clockOutDistanceMeters: number | null;
  clockOutFaceSimilarity: number | null;
  clockOutPhotoUrl: string | null;
  lateMinutes: number;
  workDurationMinutes: number;
  notes: string | null;
  office: { name: string; timezone: string };
}

const STATUS_DOT: Record<string, string> = {
  PRESENT: "bg-emerald-500 text-white",
  LATE: "bg-amber-500 text-white",
  LEAVE: "bg-sky-500 text-white",
  PERMIT: "bg-violet-500 text-white",
  SICK: "bg-violet-500 text-white",
  ABSENT: "bg-red-500 text-white",
};

export default function EmployeeHistoryPage() {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [logs, setLogs] = useState<HistoryLog[]>([]);
  const [summary, setSummary] = useState({
    present: 0,
    late: 0,
    leave: 0,
    permit: 0,
    sick: 0,
    absent: 0,
  });
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<HistoryLog | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`/api/employee/attendance/history?month=${month}`);
        const json = await res.json();
        if (res.ok && json.success) {
          setLogs(json.data.logs);
          setSummary(json.data.summary);
        } else {
          toast.error(json.error?.message ?? "Gagal memuat riwayat absensi.");
        }
      } catch {
        toast.error("Gagal menghubungi server.");
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, [month]);

  const calendarCells = useMemo(() => {
    const [yStr, mStr] = month.split("-");
    const year = Number(yStr);
    const mon = Number(mStr);
    const firstDay = new Date(year, mon - 1, 1).getDay(); // 0=Sun
    const daysInMonth = new Date(year, mon, 0).getDate();
    const logMap = new Map(logs.map((l) => [l.dateKey, l]));

    const cells: Array<{ day: number | null; dateKey?: string; log?: HistoryLog }> = [];
    for (let i = 0; i < firstDay; i++) cells.push({ day: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const dateKey = `${month}-${String(d).padStart(2, "0")}`;
      cells.push({ day: d, dateKey, log: logMap.get(dateKey) });
    }
    return cells;
  }, [month, logs]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Calendar className="h-5 w-5 text-sky-700" />
          Riwayat Absensi
        </h1>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium"
        />
      </div>

      {/* Ringkasan */}
      <div className="grid grid-cols-4 gap-2 text-center">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-2.5">
          <p className="text-base font-bold text-emerald-700">{summary.present}</p>
          <p className="text-[10px] font-medium text-emerald-800">Hadir</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5">
          <p className="text-base font-bold text-amber-700">{summary.late}</p>
          <p className="text-[10px] font-medium text-amber-800">Telat</p>
        </div>
        <div className="rounded-xl border border-sky-200 bg-sky-50 p-2.5">
          <p className="text-base font-bold text-sky-700">
            {summary.leave + summary.permit + summary.sick}
          </p>
          <p className="text-[10px] font-medium text-sky-800">Izin/Cuti</p>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50 p-2.5">
          <p className="text-base font-bold text-red-700">{summary.absent}</p>
          <p className="text-[10px] font-medium text-red-800">Alpa</p>
        </div>
      </div>

      {loading ? (
        <Skeleton className="h-64 rounded-2xl" />
      ) : (
        <>
          {/* Kalender Bulanan */}
          <Card>
            <CardContent className="p-4">
              <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-slate-400 mb-2">
                {["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"].map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {calendarCells.map((cell, idx) =>
                  cell.day == null ? (
                    <div key={`empty-${idx}`} />
                  ) : (
                    <button
                      key={cell.dateKey}
                      type="button"
                      disabled={!cell.log}
                      onClick={() => cell.log && setSelected(cell.log)}
                      className={`flex h-9 items-center justify-center rounded-lg text-xs font-medium transition-colors ${
                        cell.log
                          ? `${STATUS_DOT[cell.log.status] ?? "bg-slate-600 text-white"} cursor-pointer`
                          : "bg-slate-50 text-slate-500"
                      }`}
                    >
                      {cell.day}
                    </button>
                  )
                )}
              </div>
            </CardContent>
          </Card>

          {/* List Detail */}
          <div className="space-y-2.5">
            {logs.length === 0 ? (
              <Card>
                <CardContent className="p-6 text-center text-xs text-slate-500">
                  Belum ada catatan absensi pada bulan ini.
                </CardContent>
              </Card>
            ) : (
              logs.map((log) => (
                <Card key={log.id}>
                  <CardContent className="flex items-center justify-between gap-3 p-3.5">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-900">
                          {formatDateIndo(log.dateKey, log.office.timezone)}
                        </span>
                        <AttendanceStatusBadge status={log.status} />
                      </div>
                      <p className="text-xs text-slate-500 font-mono">
                        Masuk: {formatTimeIndo(log.clockInAt, log.office.timezone)} • Pulang:{" "}
                        {formatTimeIndo(log.clockOutAt, log.office.timezone)}
                      </p>
                      {log.notes && <p className="text-[11px] text-slate-500">{log.notes}</p>}
                    </div>
                    <Button size="sm" variant="outline" onClick={() => setSelected(log)}>
                      <Eye className="h-3.5 w-3.5" />
                    </Button>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </>
      )}

      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Detail Absensi — {selected?.dateKey}</DialogTitle>
            <DialogDescription>
              {selected?.office.name} • Durasi:{" "}
              {formatDurationMinutes(selected?.workDurationMinutes)}
            </DialogDescription>
          </DialogHeader>

          {selected && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold">
                    Masuk ({formatTimeIndo(selected.clockInAt, selected.office.timezone)})
                  </p>
                  {selected.clockInPhotoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={selected.clockInPhotoUrl}
                      alt="Selfie Masuk"
                      className="aspect-square w-full rounded-xl object-cover border border-slate-200"
                    />
                  ) : (
                    <div className="flex aspect-square items-center justify-center rounded-xl bg-slate-100 text-xs text-slate-400">
                      Tidak ada foto
                    </div>
                  )}
                  <p className="text-[11px] text-slate-500">
                    Jarak: {selected.clockInDistanceMeters ?? "-"}m • Wajah:{" "}
                    {selected.clockInFaceSimilarity ?? "-"}%
                  </p>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold">
                    Pulang ({formatTimeIndo(selected.clockOutAt, selected.office.timezone)})
                  </p>
                  {selected.clockOutPhotoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={selected.clockOutPhotoUrl}
                      alt="Selfie Pulang"
                      className="aspect-square w-full rounded-xl object-cover border border-slate-200"
                    />
                  ) : (
                    <div className="flex aspect-square items-center justify-center rounded-xl bg-slate-100 text-xs text-slate-400">
                      Belum pulang
                    </div>
                  )}
                  <p className="text-[11px] text-slate-500">
                    Jarak: {selected.clockOutDistanceMeters ?? "-"}m • Wajah:{" "}
                    {selected.clockOutFaceSimilarity ?? "-"}%
                  </p>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
