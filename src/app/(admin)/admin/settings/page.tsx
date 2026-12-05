"use client";

import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { SystemSettingsMap } from "@/types";

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<SystemSettingsMap | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/admin/settings");
        const json = await res.json();
        if (res.ok && json.success) {
          setSettings(json.data.settings);
        } else {
          toast.error(json.error?.message ?? "Gagal memuat pengaturan.");
        }
      } catch {
        toast.error("Gagal terhubung ke server.");
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error?.message ?? "Gagal menyimpan pengaturan.");
        return;
      }
      setSettings(json.data.settings);
      toast.success(json.message ?? "Pengaturan berhasil disimpan.");
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <Skeleton className="h-96 rounded-2xl" />;
  }
  if (!settings) return null;

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Pengaturan Keamanan &amp; Anti-Kecurangan</h1>
        <p className="text-sm text-slate-500">
          Konfigurasi ambang batas pencocokan wajah, validasi GPS, dan mode persetujuan demo.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-sky-700" />
            <CardTitle>Parameter Validasi Server-Side</CardTitle>
          </div>
          <CardDescription>
            Seluruh parameter di bawah dievaluasi mutlak di server setiap kali absensi dilakukan.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-5">
            <div className="flex items-center justify-between rounded-xl border border-sky-200 bg-sky-50/70 p-4">
              <div className="pr-4">
                <p className="text-sm font-semibold text-slate-900">
                  Auto-Approve Registrasi Wajah (Mode Demo)
                </p>
                <p className="text-xs text-slate-600">
                  Jika aktif, registrasi wajah 3 sudut oleh karyawan langsung disetujui otomatis tanpa perlu approval manual Admin.
                </p>
              </div>
              <Switch
                checked={settings.autoApproveFaceEnrollment}
                onCheckedChange={(v) =>
                  setSettings((s) => (s ? { ...s, autoApproveFaceEnrollment: v } : s))
                }
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="threshold">Ambang Jarak Euclidean Wajah (0.25 – 0.75)</Label>
                <Input
                  id="threshold"
                  type="number"
                  step="0.01"
                  min={0.25}
                  max={0.75}
                  value={settings.faceDistanceThreshold}
                  onChange={(e) =>
                    setSettings((s) =>
                      s ? { ...s, faceDistanceThreshold: Number(e.target.value) } : s
                    )
                  }
                />
                <p className="text-[11px] text-slate-500">
                  Semakin kecil semakin ketat. Rekomendasi produksi: 0.45 – 0.50.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="gpsAcc">Maksimal Akurasi GPS (Meter)</Label>
                <Input
                  id="gpsAcc"
                  type="number"
                  min={20}
                  max={1000}
                  value={settings.maxGpsAccuracyMeters}
                  onChange={(e) =>
                    setSettings((s) =>
                      s ? { ...s, maxGpsAccuracyMeters: Number(e.target.value) } : s
                    )
                  }
                />
                <p className="text-[11px] text-slate-500">
                  Tolak absensi jika akurasi sinyal GPS lebih buruk dari nilai ini (default 150m).
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="speed">Batas Kecepatan Perpindahan / Impossible Travel (km/jam)</Label>
              <Input
                id="speed"
                type="number"
                min={20}
                max={500}
                value={settings.maxTravelSpeedKmh}
                onChange={(e) =>
                  setSettings((s) =>
                    s ? { ...s, maxTravelSpeedKmh: Number(e.target.value) } : s
                  )
                }
              />
              <p className="text-[11px] text-slate-500">
                Memblokir perpindahan koordinat yang mustahil dalam rentang waktu singkat (indikasi Fake GPS).
              </p>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 p-4">
              <div className="pr-4">
                <p className="text-sm font-medium text-slate-900">
                  Tolak Otomatis Jika Zona Waktu Perangkat Berbeda
                </p>
                <p className="text-xs text-slate-500">
                  Jika nonaktif, ketidakcocokan zona waktu tetap dicatat sebagai peringatan anomali pada log audit.
                </p>
              </div>
              <Switch
                checked={settings.enforceTimezoneMatch}
                onCheckedChange={(v) =>
                  setSettings((s) => (s ? { ...s, enforceTimezoneMatch: v } : s))
                }
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={saving}>
                {saving ? "Menyimpan..." : "Simpan Pengaturan"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
