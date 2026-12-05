"use client";

import { useEffect, useState } from "react";
import { CalendarClock, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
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
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

interface Shift {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  lateToleranceMinutes: number;
  earlyLeaveToleranceMinutes: number;
  isDefault: boolean;
  isActive: boolean;
  _count?: { users: number };
}

const DEFAULT_SHIFT_FORM = {
  name: "",
  startTime: "08:00",
  endTime: "17:00",
  lateToleranceMinutes: 15,
  earlyLeaveToleranceMinutes: 0,
  isDefault: false,
  isActive: true,
};

export default function AdminShiftsPage() {
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(DEFAULT_SHIFT_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Shift | null>(null);

  async function fetchShifts() {
    try {
      const res = await fetch("/api/admin/shifts");
      const json = await res.json();
      if (res.ok && json.success) {
        setShifts(json.data.shifts);
      } else {
        toast.error(json.error?.message ?? "Gagal memuat data shift.");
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
        const res = await fetch("/api/admin/shifts");
        const json = await res.json();
        if (!active) return;
        if (res.ok && json.success) {
          setShifts(json.data.shifts);
        } else {
          toast.error(json.error?.message ?? "Gagal memuat data shift.");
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

  function openCreate() {
    setEditingId(null);
    setForm(DEFAULT_SHIFT_FORM);
    setModalOpen(true);
  }

  function openEdit(shift: Shift) {
    setEditingId(shift.id);
    setForm({
      name: shift.name,
      startTime: shift.startTime,
      endTime: shift.endTime,
      lateToleranceMinutes: shift.lateToleranceMinutes,
      earlyLeaveToleranceMinutes: shift.earlyLeaveToleranceMinutes,
      isDefault: shift.isDefault,
      isActive: shift.isActive,
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingId ? `/api/admin/shifts/${editingId}` : "/api/admin/shifts";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          lateToleranceMinutes: Number(form.lateToleranceMinutes),
          earlyLeaveToleranceMinutes: Number(form.earlyLeaveToleranceMinutes),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error?.message ?? "Gagal menyimpan jadwal shift.");
        return;
      }
      toast.success(json.message ?? "Jadwal shift disimpan.");
      setModalOpen(false);
      await fetchShifts();
    } catch {
      toast.error("Gagal terhubung ke server.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/shifts/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error?.message ?? "Gagal menghapus shift.");
        return;
      }
      toast.success(json.message ?? "Shift diproses.");
      setDeleteTarget(null);
      await fetchShifts();
    } catch {
      toast.error("Gagal terhubung ke server.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Manajemen Shift &amp; Jam Kerja</h1>
          <p className="text-sm text-slate-500">
            Atur jadwal masuk, pulang, dan batas toleransi keterlambatan dalam menit.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Tambah Shift
        </Button>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2].map((i) => <Skeleton key={i} className="h-40 rounded-2xl" />)}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {shifts.map((shift) => (
            <Card key={shift.id}>
              <CardContent className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                      <CalendarClock className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">{shift.name}</p>
                      <p className="text-xs text-slate-500">
                        {shift._count?.users ?? 0} karyawan terdaftar
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    {shift.isDefault && <Badge variant="info">Default</Badge>}
                    <Badge variant={shift.isActive ? "success" : "default"}>
                      {shift.isActive ? "Aktif" : "Nonaktif"}
                    </Badge>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center text-xs">
                  <div>
                    <p className="text-slate-500">Jam Masuk</p>
                    <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900">
                      {shift.startTime}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Jam Pulang</p>
                    <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900">
                      {shift.endTime}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Toleransi Telat</p>
                    <p className="mt-0.5 font-mono text-sm font-semibold text-amber-700">
                      +{shift.lateToleranceMinutes}m
                    </p>
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="outline" onClick={() => openEdit(shift)}>
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  {!shift.isDefault && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-red-600 hover:bg-red-50 hover:text-red-700"
                      onClick={() => setDeleteTarget(shift)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Jadwal Shift" : "Tambah Jadwal Shift"}</DialogTitle>
            <DialogDescription>
              Tentukan jam kerja dan toleransi keterlambatan sebelum status berubah menjadi Terlambat.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="shift-name">Nama Shift</Label>
              <Input
                id="shift-name"
                placeholder="Shift Reguler Pagi"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="startTime">Jam Masuk</Label>
                <Input
                  id="startTime"
                  type="time"
                  value={form.startTime}
                  onChange={(e) => setForm((p) => ({ ...p, startTime: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="endTime">Jam Pulang</Label>
                <Input
                  id="endTime"
                  type="time"
                  value={form.endTime}
                  onChange={(e) => setForm((p) => ({ ...p, endTime: e.target.value }))}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lateTol">Batas Toleransi Keterlambatan (Menit)</Label>
              <Input
                id="lateTol"
                type="number"
                min={0}
                max={180}
                value={form.lateToleranceMinutes}
                onChange={(e) =>
                  setForm((p) => ({ ...p, lateToleranceMinutes: Number(e.target.value) }))
                }
                required
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
              <div>
                <p className="text-sm font-medium">Jadikan Shift Default</p>
                <p className="text-xs text-slate-500">Digunakan otomatis untuk karyawan tanpa shift khusus</p>
              </div>
              <Switch
                checked={form.isDefault}
                onCheckedChange={(v) => setForm((p) => ({ ...p, isDefault: v }))}
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
              <div>
                <p className="text-sm font-medium">Shift Aktif</p>
                <p className="text-xs text-slate-500">Nonaktifkan jika shift tidak lagi berlaku</p>
              </div>
              <Switch
                checked={form.isActive}
                onCheckedChange={(v) => setForm((p) => ({ ...p, isActive: v }))}
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Menyimpan..." : "Simpan"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Hapus Jadwal Shift?"
        description={`Shift "${deleteTarget?.name}" akan dihapus atau dinonaktifkan jika masih terkait data absensi.`}
        loading={saving}
        onConfirm={handleDelete}
      />
    </div>
  );
}
