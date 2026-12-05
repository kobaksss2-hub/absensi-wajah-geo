"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CalendarCheck2,
  Clock,
  MapPin,
  ScanFace,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { AttendanceStatusBadge, FaceStatusBadge } from "@/components/shared/StatusBadge";
import { Skeleton } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatDurationMinutes, formatTimeIndo } from "@/lib/utils";

interface DashboardData {
  user: {
    id: string;
    name: string;
    employeeCode: string;
    department: string;
    position: string;
    faceStatus: string;
    faceRejectionReason: string | null;
  };
  office: {
    id: string;
    name: string;
    address: string;
    radiusMeters: number;
    timezone: string;
  } | null;
  shift: {
    id: string;
    name: string;
    startTime: string;
    endTime: string;
    lateToleranceMinutes: number;
  } | null;
  todayKey: string;
  todayAttendance: {
    id: string;
    status: string;
    clockInAt: string | null;
    clockOutAt: string | null;
    clockInDistanceMeters: number | null;
    clockInFaceSimilarity: number | null;
    workDurationMinutes: number;
  } | null;
  monthSummary: {
    present: number;
    late: number;
    leave: number;
    absent: number;
  };
  pendingLeaves: number;
}

export default function EmployeeHomePage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [nowStr, setNowStr] = useState("");

  useEffect(() => {
    const updateClock = () => {
      setNowStr(
        new Intl.DateTimeFormat("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        }).format(new Date())
      );
    };
    updateClock();
    const id = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/employee/dashboard");
        const json = await res.json();
        if (res.ok && json.success) {
          setData(json.data);
        } else {
          toast.error(json.error?.message ?? "Gagal memuat beranda.");
        }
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
      <div className="space-y-4">
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="h-44 rounded-2xl" />
        <Skeleton className="h-28 rounded-2xl" />
      </div>
    );
  }

  if (!data) return null;

  const { user, office, shift, todayAttendance, monthSummary } = data;
  const tz = office?.timezone ?? "Asia/Jakarta";
  const hasClockedIn = Boolean(todayAttendance?.clockInAt);
  const hasClockedOut = Boolean(todayAttendance?.clockOutAt);
  const onLeaveToday =
    todayAttendance && ["LEAVE", "PERMIT", "SICK"].includes(todayAttendance.status);

  return (
    <div className="space-y-4">
      {/* Hero Clock Card */}
      <Card className="overflow-hidden border-0 bg-gradient-to-br from-sky-800 via-sky-900 to-slate-900 text-white shadow-md">
        <CardContent className="p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs text-sky-200">Halo, {user.name}</p>
              <p className="text-sm font-medium text-sky-100">
                {user.position} • {user.department}
              </p>
            </div>
            <FaceStatusBadge status={user.faceStatus} />
          </div>

          <div className="flex items-end justify-between">
            <div>
              <p className="text-3xl font-bold tracking-tight font-mono">{nowStr || "--:--:--"}</p>
              <p className="mt-0.5 text-xs text-sky-200/90">Tanggal Kerja: {data.todayKey}</p>
            </div>
            {shift && (
              <div className="rounded-xl bg-white/10 px-3 py-1.5 text-right text-xs backdrop-blur-xs">
                <p className="text-sky-200">{shift.name}</p>
                <p className="font-mono font-semibold">
                  {shift.startTime} – {shift.endTime}
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Banner Status Biometrik Wajah */}
      {user.faceStatus !== "APPROVED" && (
        <Card
          className={
            user.faceStatus === "PENDING"
              ? "border-amber-200 bg-amber-50"
              : "border-red-200 bg-red-50"
          }
        >
          <CardContent className="p-4 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle
                className={`mt-0.5 h-5 w-5 shrink-0 ${
                  user.faceStatus === "PENDING" ? "text-amber-600" : "text-red-600"
                }`}
              />
              <div className="text-xs space-y-1">
                <p className="font-semibold text-slate-900">
                  {user.faceStatus === "PENDING"
                    ? "Wajah Menunggu Verifikasi Admin"
                    : user.faceStatus === "REJECTED"
                      ? "Registrasi Wajah Ditolak"
                      : "Wajah Belum Terdaftar"}
                </p>
                <p className="text-slate-700">
                  {user.faceStatus === "PENDING"
                    ? "Admin sedang meninjau 3 sampel sudut wajah Anda sebelum fitur absensi aktif."
                    : user.faceStatus === "REJECTED"
                      ? `Alasan: ${user.faceRejectionReason ?? "Foto kurang jelas"}. Silakan daftar ulang.`
                      : "Daftarkan 3 sudut wajah Anda terlebih dahulu untuk mengaktifkan absensi."}
                </p>
              </div>
            </div>
            {user.faceStatus !== "PENDING" && (
              <Button asChild size="sm" className="shrink-0">
                <Link href="/employee/enroll">Daftar Wajah</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* Status Kehadiran Hari Ini */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Status Absensi Hari Ini</h2>
            {todayAttendance ? (
              <AttendanceStatusBadge status={todayAttendance.status} />
            ) : (
              <span className="text-xs font-medium text-slate-500">Belum Absen</span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500 flex items-center gap-1">
                <Clock className="h-3 w-3" /> Jam Masuk
              </p>
              <p className="mt-1 font-mono text-lg font-bold text-slate-900">
                {formatTimeIndo(todayAttendance?.clockInAt, tz)}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500 flex items-center gap-1">
                <Clock className="h-3 w-3" /> Jam Pulang
              </p>
              <p className="mt-1 font-mono text-lg font-bold text-slate-900">
                {formatTimeIndo(todayAttendance?.clockOutAt, tz)}
              </p>
            </div>
          </div>

          {hasClockedOut && todayAttendance?.workDurationMinutes ? (
            <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
              <span className="flex items-center gap-1.5 font-medium">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Absensi hari ini lengkap
              </span>
              <span className="font-semibold">
                Durasi: {formatDurationMinutes(todayAttendance.workDurationMinutes)}
              </span>
            </div>
          ) : onLeaveToday ? (
            <div className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-sky-800">
              Anda tercatat sedang izin/cuti/sakit hari ini.
            </div>
          ) : (
            <Button
              asChild
              size="lg"
              className="w-full"
              variant={hasClockedIn ? "outline" : "default"}
              disabled={user.faceStatus !== "APPROVED"}
            >
              <Link href="/employee/attendance">
                <ScanFace className="h-4 w-4" />
                {hasClockedIn ? "Lakukan Absensi Pulang (Clock-Out)" : "Absen Masuk Sekarang (Clock-In)"}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Info Lokasi Geofencing */}
      {office && (
        <Card>
          <CardContent className="p-4 flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
              <Building2 className="h-5 w-5" />
            </div>
            <div className="space-y-1 text-xs">
              <p className="font-semibold text-slate-900">{office.name}</p>
              <p className="text-slate-500">{office.address}</p>
              <p className="flex items-center gap-1 font-medium text-sky-700">
                <MapPin className="h-3.5 w-3.5" />
                Radius toleransi geofence: {office.radiusMeters} meter
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Ringkasan Bulan Ini */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <CalendarCheck2 className="h-3.5 w-3.5" />
              Ringkasan Bulan Ini
            </p>
            <Link href="/employee/history" className="text-xs font-medium text-sky-700 hover:underline">
              Lihat Riwayat
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-emerald-50 p-2.5">
              <p className="text-lg font-bold text-emerald-700">{monthSummary.present}</p>
              <p className="text-[11px] text-emerald-800">Hadir</p>
            </div>
            <div className="rounded-xl bg-amber-50 p-2.5">
              <p className="text-lg font-bold text-amber-700">{monthSummary.late}</p>
              <p className="text-[11px] text-amber-800">Terlambat</p>
            </div>
            <div className="rounded-xl bg-sky-50 p-2.5">
              <p className="text-lg font-bold text-sky-700">{monthSummary.leave}</p>
              <p className="text-[11px] text-sky-800">Izin / Cuti</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
