"use client";

import { useEffect, useState } from "react";
import { Building2, Crosshair, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { LeafletMap } from "@/components/shared/LeafletMap";
import { Badge, Skeleton } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

interface Office {
  id: string;
  code: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  timezone: string;
  isActive: boolean;
  _count?: { users: number; attendanceLogs: number };
}

const DEFAULT_FORM = {
  code: "",
  name: "",
  address: "",
  latitude: -6.2246,
  longitude: 106.8096,
  radiusMeters: 100,
  timezone: "Asia/Jakarta",
  isActive: true,
};

export default function AdminOfficesPage() {
  const [offices, setOffices] = useState<Office[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(DEFAULT_FORM);
  const [deleteTarget, setDeleteTarget] = useState<Office | null>(null);

  async function fetchOffices() {
    try {
      const res = await fetch("/api/admin/offices");
      const json = await res.json();
      if (res.ok && json.success) {
        setOffices(json.data.offices);
      } else {
        toast.error(json.error?.message ?? "Gagal memuat data kantor.");
      }
    } catch {
      toast.error("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/admin/offices");
        const json = await res.json();
        if (!active) return;
        if (res.ok && json.success) {
          setOffices(json.data.offices);
        } else {
          toast.error(json.error?.message ?? "Gagal memuat data kantor.");
        }
      } catch {
        if (active) toast.error("Gagal terhubung ke server.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  function startEdit(office: Office) {
    setEditingId(office.id);
    setForm({
      code: office.code,
      name: office.name,
      address: office.address,
      latitude: office.latitude,
      longitude: office.longitude,
      radiusMeters: office.radiusMeters,
      timezone: office.timezone,
      isActive: office.isActive,
    });
  }

  function resetForm() {
    setEditingId(null);
    setForm(DEFAULT_FORM);
  }

  function useCurrentGps() {
    if (!navigator.geolocation) {
      toast.error("Browser tidak mendukung geolokasi.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
        }));
        toast.success("Koordinat perangkat saat ini diterapkan ke peta.");
      },
      (err) => {
        toast.error(`Gagal mengambil lokasi GPS: ${err.message}`);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingId ? `/api/admin/offices/${editingId}` : "/api/admin/offices";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          latitude: Number(form.latitude),
          longitude: Number(form.longitude),
          radiusMeters: Number(form.radiusMeters),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error?.message ?? "Gagal menyimpan lokasi kantor.");
        return;
      }

      toast.success(json.message ?? "Lokasi kantor disimpan.");
      resetForm();
      await fetchOffices();
    } catch {
      toast.error("Terjadi kesalahan saat menyimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/offices/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error?.message ?? "Gagal menghapus lokasi.");
        return;
      }
      toast.success(json.message ?? "Lokasi diproses.");
      if (editingId === deleteTarget.id) resetForm();
      setDeleteTarget(null);
      await fetchOffices();
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Manajemen Lokasi &amp; Geofencing</h1>
          <p className="text-sm text-slate-500">
            Klik langsung pada peta OpenStreetMap untuk menentukan titik pusat kantor dan atur radius toleransi absen.
          </p>
        </div>
        {editingId && (
          <Button type="button" variant="outline" onClick={resetForm}>
            <Plus className="h-4 w-4" />
            Tambah Cabang Baru
          </Button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Daftar Kantor */}
        <div className="space-y-3 lg:col-span-5">
          {loading ? (
            [1, 2].map((i) => <Skeleton key={i} className="h-32 rounded-2xl" />)
          ) : offices.length === 0 ? (
            <Card>
              <CardContent className="p-6 text-center text-sm text-slate-500">
                Belum ada lokasi kantor. Silakan tambah di formulir sebelah kanan.
              </CardContent>
            </Card>
          ) : (
            offices.map((office) => (
              <Card
                key={office.id}
                className={editingId === office.id ? "ring-2 ring-sky-600" : ""}
              >
                <CardContent className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-sky-700" />
                        <span className="font-semibold text-slate-900">{office.name}</span>
                        <Badge variant={office.isActive ? "success" : "default"}>
                          {office.isActive ? "Aktif" : "Nonaktif"}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">{office.address}</p>
                    </div>
                    <Badge variant="info">{office.code}</Badge>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    <span className="flex items-center gap-1 font-mono">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      {office.latitude.toFixed(5)}, {office.longitude.toFixed(5)}
                    </span>
                    <span>Radius: <strong>{office.radiusMeters}m</strong></span>
                    <span>{office.timezone}</span>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 pt-2.5">
                    <span className="text-xs text-slate-500">
                      {office._count?.users ?? 0} karyawan • {office._count?.attendanceLogs ?? 0} log
                    </span>
                    <div className="flex gap-1.5">
                      <Button size="sm" variant="outline" onClick={() => startEdit(office)}>
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-red-600 hover:bg-red-50 hover:text-red-700"
                        onClick={() => setDeleteTarget(office)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {/* Editor Peta + Form */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>{editingId ? "Edit Cabang Kantor" : "Tambah Cabang Baru"}</CardTitle>
                <CardDescription>
                  Klik peta di bawah untuk menggeser titik koordinat pusat geofence
                </CardDescription>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={useCurrentGps}>
                <Crosshair className="h-4 w-4 text-sky-700" />
                Lokasi Saya
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <LeafletMap
              officeLat={Number(form.latitude) || -6.2246}
              officeLng={Number(form.longitude) || 106.8096}
              officeName={form.name || "Titik Kantor"}
              radiusMeters={Number(form.radiusMeters) || 100}
              interactive
              onSelectLocation={(lat, lng) =>
                setForm((prev) => ({ ...prev, latitude: lat, longitude: lng }))
              }
              heightClassName="h-72"
            />

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="code">Kode Cabang</Label>
                  <Input
                    id="code"
                    placeholder="HQ-JKT"
                    value={form.code}
                    onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                    required
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="name">Nama Kantor</Label>
                  <Input
                    id="name"
                    placeholder="Kantor Pusat Jakarta"
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="address">Alamat Lengkap</Label>
                <Input
                  id="address"
                  placeholder="Jl. Jenderal Sudirman..."
                  value={form.address}
                  onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                  required
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="lat">Latitude</Label>
                  <Input
                    id="lat"
                    type="number"
                    step="0.000001"
                    value={form.latitude}
                    onChange={(e) => setForm((p) => ({ ...p, latitude: Number(e.target.value) }))}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="lng">Longitude</Label>
                  <Input
                    id="lng"
                    type="number"
                    step="0.000001"
                    value={form.longitude}
                    onChange={(e) => setForm((p) => ({ ...p, longitude: Number(e.target.value) }))}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tz">Zona Waktu</Label>
                  <select
                    id="tz"
                    value={form.timezone}
                    onChange={(e) => setForm((p) => ({ ...p, timezone: e.target.value }))}
                    className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="Asia/Jakarta">WIB (Asia/Jakarta)</option>
                    <option value="Asia/Makassar">WITA (Asia/Makassar)</option>
                    <option value="Asia/Jayapura">WIT (Asia/Jayapura)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="radius">Radius Geofencing: {form.radiusMeters} meter</Label>
                  <Input
                    type="number"
                    min={15}
                    max={5000}
                    value={form.radiusMeters}
                    onChange={(e) => setForm((p) => ({ ...p, radiusMeters: Number(e.target.value) }))}
                    className="h-8 w-24 text-right"
                  />
                </div>
                <input
                  id="radius"
                  type="range"
                  min={25}
                  max={1000}
                  step={5}
                  value={Math.min(1000, form.radiusMeters)}
                  onChange={(e) => setForm((p) => ({ ...p, radiusMeters: Number(e.target.value) }))}
                  className="w-full accent-sky-700"
                />
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-900">Status Cabang Aktif</p>
                  <p className="text-xs text-slate-500">Cabang nonaktif tidak bisa dipilih untuk absensi</p>
                </div>
                <Switch
                  checked={form.isActive}
                  onCheckedChange={(checked) => setForm((p) => ({ ...p, isActive: checked }))}
                />
              </div>

              <div className="flex justify-end gap-2">
                {editingId && (
                  <Button type="button" variant="outline" onClick={resetForm}>
                    Batal
                  </Button>
                )}
                <Button type="submit" disabled={saving}>
                  {saving ? "Menyimpan..." : editingId ? "Simpan Perubahan" : "Tambah Cabang"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Hapus / Nonaktifkan Cabang?"
        description={`Cabang "${deleteTarget?.name}" akan dihapus (atau dinonaktifkan jika sudah memiliki riwayat absensi).`}
        confirmLabel="Ya, Lanjutkan"
        loading={saving}
        onConfirm={handleDelete}
      />
    </div>
  );
}
