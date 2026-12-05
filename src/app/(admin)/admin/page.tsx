"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  ShieldAlert,
  UserCheck,
  Users,
  UserX,
} from "lucide-react";
import { toast } from "sonner";
import { AttendanceTrendChart, type TrendPoint } from "@/components/admin/AttendanceTrendChart";
import { AttendanceStatusBadge } from "@/components/shared/StatusBadge";
import { Badge, Skeleton } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatTimeIndo } from "@/lib/utils";

interface AnalyticsData {
  todayKey: string;
  stats: {
    totalActiveEmployees: number;
    presentToday: number;
    lateToday: number;
    notYetToday: number;
    leaveToday: number;
    suspiciousToday: number;
    pendingFaceUsers: number;
    pendingLeavesCount: number;
  };
  trend: TrendPoint[];
  recentLogs: Array<{
    id: string;
    dateKey: string;
    status: string;
    clockInAt: string | null;
    clockInDistanceMeters: number | null;
    clockInFaceSimilarity: number | null;
    clockInSuspicious: boolean;
    clockOutSuspicious: boolean;
    user: { id: string; name: string; employeeCode: string; department: string };
    office: { id: string; name: string };
  }>;
}

export default function AdminOverviewPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/admin/analytics");
        const json = await res.json();
        if (!res.ok || !json.success) {
          toast.error(json.error?.message ?? "Gagal memuat data analitik.");
          return;
        }
        setData(json.data);
      } catch {
        toast.error("Gagal terhubung ke server.");
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-9 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    );
  }

  if (!data) return null;

  const { stats } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Ringkasan Analitik Kehadiran</h1>
          <p className="text-sm text-slate-500">
            Pantau kehadiran real-time tanggal {data.todayKey} • Total {stats.totalActiveEmployees} karyawan aktif
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/logs">
              Lihat Log Audit
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>

      {/* Actionable Alerts */}
      {(stats.pendingFaceUsers > 0 || stats.pendingLeavesCount > 0 || stats.suspiciousToday > 0) && (
        <div className="grid gap-3 md:grid-cols-3">
          {stats.pendingFaceUsers > 0 && (
            <Link
              href="/admin/employees?tab=pending"
              className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-amber-900 hover:bg-amber-100/70 transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <UserCheck className="h-5 w-5 text-amber-600" />
                <div>
                  <p className="text-sm font-semibold">{stats.pendingFaceUsers} Registrasi Wajah Baru</p>
                  <p className="text-xs text-amber-700">Menunggu verifikasi Admin</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
          {stats.pendingLeavesCount > 0 && (
            <Link
              href="/admin/leaves"
              className="flex items-center justify-between rounded-xl border border-sky-200 bg-sky-50 p-3.5 text-sky-900 hover:bg-sky-100/70 transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <Clock className="h-5 w-5 text-sky-600" />
                <div>
                  <p className="text-sm font-semibold">{stats.pendingLeavesCount} Pengajuan Izin/Cuti</p>
                  <p className="text-xs text-sky-700">Perlu ditinjau segera</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
          {stats.suspiciousToday > 0 && (
            <Link
              href="/admin/logs?suspiciousOnly=true"
              className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-3.5 text-red-900 hover:bg-red-100/70 transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <ShieldAlert className="h-5 w-5 text-red-600" />
                <div>
                  <p className="text-sm font-semibold">{stats.suspiciousToday} Anomali Lokasi Hari Ini</p>
                  <p className="text-xs text-red-700">Periksa detail audit GPS</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Hadir Tepat Waktu</p>
              <p className="mt-1.5 text-3xl font-bold text-emerald-600">{stats.presentToday}</p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Terlambat</p>
              <p className="mt-1.5 text-3xl font-bold text-amber-600">{stats.lateToday}</p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
              <Clock className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Belum Absen</p>
              <p className="mt-1.5 text-3xl font-bold text-slate-800">{stats.notYetToday}</p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-600">
              <UserX className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Izin / Cuti / Sakit</p>
              <p className="mt-1.5 text-3xl font-bold text-sky-700">{stats.leaveToday}</p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-700">
              <Users className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Grafik Tren Mingguan */}
      <Card>
        <CardHeader>
          <CardTitle>Tren Kehadiran 7 Hari Terakhir</CardTitle>
          <CardDescription>Perbandingan jumlah hadir tepat waktu, terlambat, dan izin/cuti</CardDescription>
        </CardHeader>
        <CardContent>
          <AttendanceTrendChart data={data.trend} />
        </CardContent>
      </Card>

      {/* Feed Absensi Terbaru */}
      <Card>
        <CardHeader>
          <CardTitle>Aktivitas Absensi Terbaru</CardTitle>
          <CardDescription>10 catatan absensi terakhir beserta skor biometrik dan status GPS</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-3 pr-4">Tanggal</th>
                  <th className="py-3 pr-4">Karyawan</th>
                  <th className="py-3 pr-4">Cabang</th>
                  <th className="py-3 pr-4">Jam Masuk</th>
                  <th className="py-3 pr-4">Jarak / Wajah</th>
                  <th className="py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recentLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4 font-mono text-xs text-slate-600">{log.dateKey}</td>
                    <td className="py-3 pr-4">
                      <p className="font-medium text-slate-900">{log.user.name}</p>
                      <p className="text-xs text-slate-500">
                        {log.user.employeeCode} • {log.user.department}
                      </p>
                    </td>
                    <td className="py-3 pr-4 text-slate-600">{log.office.name}</td>
                    <td className="py-3 pr-4 font-mono text-xs">{formatTimeIndo(log.clockInAt)}</td>
                    <td className="py-3 pr-4 text-xs text-slate-600">
                      {log.clockInDistanceMeters != null ? `${Math.round(log.clockInDistanceMeters)}m` : "-"} •{" "}
                      {log.clockInFaceSimilarity != null ? `${log.clockInFaceSimilarity}%` : "-"}
                    </td>
                    <td className="py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <AttendanceStatusBadge status={log.status} />
                        {(log.clockInSuspicious || log.clockOutSuspicious) && (
                          <Badge variant="danger">
                            <AlertTriangle className="h-3 w-3" />
                            Anomali
                          </Badge>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
