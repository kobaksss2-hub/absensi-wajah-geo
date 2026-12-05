"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  LocateFixed,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  LivenessScanner,
  type LivenessVerificationPayload,
} from "@/components/face/LivenessScanner";
import { LeafletMap } from "@/components/shared/LeafletMap";
import { Badge, Skeleton } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { calculateHaversineDistance } from "@/lib/geo";
import { formatTimeIndo } from "@/lib/utils";

interface AttendanceContextData {
  user: {
    id: string;
    name: string;
    faceStatus: string;
  };
  office: {
    id: string;
    name: string;
    latitude: number;
    longitude: number;
    radiusMeters: number;
    timezone: string;
  } | null;
  todayAttendance: {
    clockInAt: string | null;
    clockOutAt: string | null;
  } | null;
}

interface GpsState {
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  error: string | null;
  loading: boolean;
}

export default function EmployeeAttendancePage() {
  const [ctx, setCtx] = useState<AttendanceContextData | null>(null);
  const [loading, setLoading] = useState(true);
  const [gps, setGps] = useState<GpsState>({
    latitude: null,
    longitude: null,
    accuracy: null,
    error: null,
    loading: true,
  });
  const [showMap, setShowMap] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resultCard, setResultCard] = useState<{
    action: "CLOCK_IN" | "CLOCK_OUT";
    message: string;
    similarity: number;
    distance: number;
    recordedAt: string;
  } | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/employee/dashboard");
        const json = await res.json();
        if (res.ok && json.success) {
          setCtx(json.data);
        } else {
          toast.error(json.error?.message ?? "Gagal memuat data absensi.");
        }
      } catch {
        toast.error("Gagal menghubungi server.");
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, []);

  const refreshGps = useCallback(() => {
    if (!navigator.geolocation) {
      setGps({
        latitude: null,
        longitude: null,
        accuracy: null,
        error: "Perangkat/browser ini tidak mendukung GPS.",
        loading: false,
      });
      return;
    }

    setGps((prev) => ({ ...prev, loading: true, error: null }));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGps({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
          error: null,
          loading: false,
        });
      },
      (err) => {
        setGps({
          latitude: null,
          longitude: null,
          accuracy: null,
          error:
            err.code === 1
              ? "Izin lokasi GPS ditolak. Aktifkan izin lokasi di browser Anda."
              : `Gagal membaca posisi GPS: ${err.message}`,
          loading: false,
        });
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  }, []);

  useEffect(() => {
    if (!navigator.geolocation) {
      const id = window.setTimeout(() => {
        setGps({
          latitude: null,
          longitude: null,
          accuracy: null,
          error: "Perangkat/browser ini tidak mendukung GPS.",
          loading: false,
        });
      }, 0);
      return () => window.clearTimeout(id);
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setGps({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
          error: null,
          loading: false,
        });
      },
      (err) => {
        setGps({
          latitude: null,
          longitude: null,
          accuracy: null,
          error:
            err.code === 1
              ? "Izin lokasi GPS ditolak. Aktifkan izin lokasi di browser Anda."
              : `Gagal membaca posisi GPS: ${err.message}`,
          loading: false,
        });
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  }

  if (!ctx) return null;

  const office = ctx.office;
  const isClockOut = Boolean(ctx.todayAttendance?.clockInAt && !ctx.todayAttendance?.clockOutAt);
  const alreadyCompleted = Boolean(ctx.todayAttendance?.clockInAt && ctx.todayAttendance?.clockOutAt);
  const actionType: "CLOCK_IN" | "CLOCK_OUT" = isClockOut ? "CLOCK_OUT" : "CLOCK_IN";

  const previewDistance =
    office && gps.latitude != null && gps.longitude != null
      ? Math.round(
          calculateHaversineDistance(
            gps.latitude,
            gps.longitude,
            office.latitude,
            office.longitude
          )
        )
      : null;

  const withinRadius =
    office && previewDistance != null ? previewDistance <= office.radiusMeters : false;

  async function handleVerified(payload: LivenessVerificationPayload) {
    if (gps.latitude == null || gps.longitude == null || gps.accuracy == null) {
      toast.error("Koordinat GPS belum tersedia.");
      return;
    }

    setSubmitting(true);
    try {
      const endpoint =
        actionType === "CLOCK_IN"
          ? "/api/employee/attendance/clock-in"
          : "/api/employee/attendance/clock-out";

      const deviceTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          latitude: gps.latitude,
          longitude: gps.longitude,
          accuracy: gps.accuracy,
          deviceTimezone,
        }),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        toast.error(json.error?.message ?? "Absensi ditolak oleh server.");
        return;
      }

      toast.success(json.message ?? "Absensi berhasil!");
      const record = json.data.attendance;
      setResultCard({
        action: actionType,
        message: json.message,
        similarity: json.data.faceSimilarity,
        distance: json.data.distanceMeters,
        recordedAt: actionType === "CLOCK_IN" ? record.clockInAt : record.clockOutAt,
      });
    } catch {
      toast.error("Gagal mengirim data absensi ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Button asChild variant="ghost" size="sm">
          <Link href="/employee">
            <ArrowLeft className="h-4 w-4" />
            Beranda
          </Link>
        </Button>
        <Badge variant={isClockOut ? "warning" : "info"}>
          {isClockOut ? "Absensi Pulang (Clock-Out)" : "Absensi Masuk (Clock-In)"}
        </Badge>
      </div>

      {resultCard ? (
        <Card className="border-emerald-200 bg-emerald-50">
          <CardContent className="p-6 text-center space-y-4">
            <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-600" />
            <div>
              <h2 className="text-lg font-bold text-emerald-950">
                {resultCard.action === "CLOCK_IN"
                  ? "Absensi Masuk Tercatat!"
                  : "Absensi Pulang Tercatat!"}
              </h2>
              <p className="mt-1 text-xs text-emerald-800">{resultCard.message}</p>
            </div>
            <div className="grid grid-cols-3 gap-2 rounded-xl bg-white p-3 text-xs">
              <div>
                <p className="text-slate-500">Jam Server</p>
                <p className="font-mono font-bold text-slate-900">
                  {formatTimeIndo(resultCard.recordedAt, office?.timezone ?? "Asia/Jakarta")}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Kemiripan</p>
                <p className="font-bold text-emerald-700">{resultCard.similarity}%</p>
              </div>
              <div>
                <p className="text-slate-500">Jarak</p>
                <p className="font-bold text-sky-700">{resultCard.distance}m</p>
              </div>
            </div>
            <Button asChild className="w-full">
              <Link href="/employee">Kembali ke Beranda</Link>
            </Button>
          </CardContent>
        </Card>
      ) : ctx.user.faceStatus !== "APPROVED" ? (
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="p-6 text-center space-y-3">
            <AlertTriangle className="mx-auto h-10 w-10 text-amber-600" />
            <p className="font-semibold text-slate-900">Wajah Belum Disetujui</p>
            <p className="text-xs text-slate-600">
              Anda harus menyelesaikan registrasi wajah dan disetujui Admin sebelum dapat absen.
            </p>
            <Button asChild>
              <Link href="/employee/enroll">Buka Halaman Registrasi Wajah</Link>
            </Button>
          </CardContent>
        </Card>
      ) : alreadyCompleted ? (
        <Card className="border-emerald-200 bg-emerald-50">
          <CardContent className="p-6 text-center space-y-3">
            <ShieldCheck className="mx-auto h-10 w-10 text-emerald-600" />
            <p className="font-semibold text-emerald-950">Absensi Hari Ini Sudah Selesai</p>
            <p className="text-xs text-emerald-800">
              Anda telah melakukan absensi masuk dan pulang untuk hari ini.
            </p>
            <Button asChild variant="outline">
              <Link href="/employee/history">Lihat Riwayat Absensi</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Kartu Status Geofencing GPS */}
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-sky-700" />
                    Validasi Lokasi ({office?.name ?? "Kantor"})
                  </p>
                  {gps.loading ? (
                    <p className="text-xs text-slate-500">Mencari sinyal GPS presisi tinggi...</p>
                  ) : gps.error ? (
                    <p className="text-xs text-red-600">{gps.error}</p>
                  ) : previewDistance != null && office ? (
                    <p
                      className={`text-xs font-medium ${
                        withinRadius ? "text-emerald-700" : "text-red-600"
                      }`}
                    >
                      {withinRadius
                        ? `Di dalam radius (${previewDistance}m dari kantor, maks ${office.radiusMeters}m)`
                        : `Anda berada ${previewDistance}m dari kantor, maksimal radius ${office.radiusMeters}m`}
                    </p>
                  ) : null}
                  {gps.accuracy != null && (
                    <p className="text-[11px] text-slate-400">
                      Akurasi GPS: ±{gps.accuracy}m • Zona waktu:{" "}
                      {Intl.DateTimeFormat().resolvedOptions().timeZone}
                    </p>
                  )}
                </div>

                <div className="flex gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={refreshGps}
                    title="Perbarui GPS"
                  >
                    <LocateFixed className="h-3.5 w-3.5" />
                  </Button>
                  {office && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setShowMap((p) => !p)}
                    >
                      {showMap ? "Tutup Peta" : "Peta"}
                    </Button>
                  )}
                </div>
              </div>

              {showMap && office && (
                <LeafletMap
                  officeLat={office.latitude}
                  officeLng={office.longitude}
                  officeName={office.name}
                  radiusMeters={office.radiusMeters}
                  employeeLat={gps.latitude}
                  employeeLng={gps.longitude}
                  employeeLabel="Posisi Anda"
                  heightClassName="h-52"
                />
              )}
            </CardContent>
          </Card>

          {/* Kamera Liveness & Face Matching */}
          <Card>
            <CardContent className="p-4">
              <LivenessScanner
                actionType={actionType}
                disabled={gps.loading || Boolean(gps.error) || !withinRadius}
                submitting={submitting}
                onVerified={handleVerified}
              />
              {!gps.loading && !withinRadius && !gps.error && office && (
                <p className="mt-2.5 text-center text-xs text-red-600">
                  Tombol absensi aktif setelah Anda berada dalam radius {office.radiusMeters}m dari kantor.
                </p>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
