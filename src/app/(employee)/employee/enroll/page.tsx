"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Clock, ScanFace } from "lucide-react";
import { toast } from "sonner";
import { FaceEnrollmentFlow } from "@/components/face/FaceEnrollmentFlow";
import { FaceStatusBadge } from "@/components/shared/StatusBadge";
import { Skeleton } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function EmployeeEnrollPage() {
  const [faceStatus, setFaceStatus] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadMe() {
      try {
        const res = await fetch("/api/auth/me");
        const json = await res.json();
        if (res.ok && json.success) {
          setFaceStatus(json.data.user.faceStatus);
          setRejectionReason(json.data.user.faceRejectionReason);
        } else {
          toast.error(json.error?.message ?? "Gagal memuat profil.");
        }
      } catch {
        toast.error("Gagal terhubung ke server.");
      } finally {
        setLoading(false);
      }
    }
    void loadMe();
  }, []);

  if (loading) {
    return <Skeleton className="h-96 rounded-2xl" />;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Button asChild variant="ghost" size="sm">
          <Link href="/employee">
            <ArrowLeft className="h-4 w-4" />
            Kembali
          </Link>
        </Button>
        {faceStatus && <FaceStatusBadge status={faceStatus} />}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ScanFace className="h-5 w-5 text-sky-700" />
            Registrasi Wajah (Face Enrollment)
          </CardTitle>
          <CardDescription>
            Ambil 3 sampel sudut wajah (lurus, sedikit kiri, sedikit kanan) untuk akurasi pengenalan wajah terbaik.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {faceStatus === "APPROVED" ? (
            <div className="space-y-4 py-4 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
              <div>
                <p className="font-semibold text-slate-900">Wajah Anda Sudah Terverifikasi</p>
                <p className="mt-1 text-xs text-slate-500">
                  Anda dapat langsung melakukan absensi masuk dan pulang melalui portal absen.
                </p>
              </div>
              <Button asChild className="w-full">
                <Link href="/employee/attendance">Pergi ke Halaman Absensi</Link>
              </Button>
            </div>
          ) : faceStatus === "PENDING" ? (
            <div className="space-y-4 py-4 text-center">
              <Clock className="mx-auto h-12 w-12 text-amber-500" />
              <div>
                <p className="font-semibold text-slate-900">Menunggu Persetujuan Admin</p>
                <p className="mt-1 text-xs text-slate-500">
                  Sampel 3 sudut wajah Anda telah diterima dan sedang ditinjau oleh Admin HR.
                </p>
              </div>
              <Button asChild variant="outline" className="w-full">
                <Link href="/employee">Kembali ke Beranda</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {faceStatus === "REJECTED" && rejectionReason && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                  <strong>Registrasi sebelumnya ditolak:</strong> {rejectionReason}
                </div>
              )}
              <FaceEnrollmentFlow onSuccess={(nextStatus) => setFaceStatus(nextStatus)} />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
