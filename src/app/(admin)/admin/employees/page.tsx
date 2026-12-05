"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Pencil,
  Plus,
  RotateCcw,
  ScanFace,
  Search,
  UserCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { FaceStatusBadge } from "@/components/shared/StatusBadge";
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
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface Employee {
  id: string;
  employeeCode: string;
  name: string;
  email: string;
  role: "ADMIN" | "EMPLOYEE";
  department: string;
  position: string;
  phone: string | null;
  isActive: boolean;
  faceStatus: string;
  faceRejectionReason: string | null;
  officeId: string | null;
  shiftId: string | null;
  office: { id: string; name: string; code: string } | null;
  shift: { id: string; name: string; startTime: string; endTime: string } | null;
  faceProfile: {
    id: string;
    sampleFrontUrl: string;
    sampleLeftUrl: string;
    sampleRightUrl: string;
    createdAt: string;
  } | null;
}

interface OfficeOption {
  id: string;
  name: string;
  code: string;
}

interface ShiftOption {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
}

const DEFAULT_EMP_FORM = {
  employeeCode: "",
  name: "",
  email: "",
  password: "",
  role: "EMPLOYEE" as "ADMIN" | "EMPLOYEE",
  department: "Engineering",
  position: "Staff",
  phone: "",
  officeId: "",
  shiftId: "",
  isActive: true,
};

export default function AdminEmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [offices, setOffices] = useState<OfficeOption[]>([]);
  const [shifts, setShifts] = useState<ShiftOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("all");

  // Modal Create/Edit Employee
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [form, setForm] = useState(DEFAULT_EMP_FORM);
  const [saving, setSaving] = useState(false);

  // Modal Face Approval
  const [reviewTarget, setReviewTarget] = useState<Employee | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [approving, setApproving] = useState(false);

  // Confirm Reset Biometric
  const [resetTarget, setResetTarget] = useState<Employee | null>(null);

  async function loadAll() {
    try {
      const [empRes, offRes, shiftRes] = await Promise.all([
        fetch("/api/admin/employees"),
        fetch("/api/admin/offices"),
        fetch("/api/admin/shifts"),
      ]);
      const [empJson, offJson, shiftJson] = await Promise.all([
        empRes.json(),
        offRes.json(),
        shiftRes.json(),
      ]);

      if (empJson.success) setEmployees(empJson.data.employees);
      if (offJson.success) setOffices(offJson.data.offices);
      if (shiftJson.success) setShifts(shiftJson.data.shifts);
    } catch {
      toast.error("Gagal memuat data karyawan.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [empRes, offRes, shiftRes] = await Promise.all([
          fetch("/api/admin/employees"),
          fetch("/api/admin/offices"),
          fetch("/api/admin/shifts"),
        ]);
        const [empJson, offJson, shiftJson] = await Promise.all([
          empRes.json(),
          offRes.json(),
          shiftRes.json(),
        ]);

        if (!active) return;
        if (empJson.success) setEmployees(empJson.data.employees);
        if (offJson.success) setOffices(offJson.data.offices);
        if (shiftJson.success) setShifts(shiftJson.data.shifts);
      } catch {
        if (active) toast.error("Gagal memuat data karyawan.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  const pendingApprovals = useMemo(
    () => employees.filter((e) => e.faceStatus === "PENDING"),
    [employees]
  );

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      if (activeTab === "pending" && e.faceStatus !== "PENDING") return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q) ||
        e.employeeCode.toLowerCase().includes(q) ||
        e.department.toLowerCase().includes(q)
      );
    });
  }, [employees, search, activeTab]);

  function openCreateModal() {
    setEditingEmployee(null);
    setForm({
      ...DEFAULT_EMP_FORM,
      officeId: offices[0]?.id ?? "",
      shiftId: shifts[0]?.id ?? "",
    });
    setFormModalOpen(true);
  }

  function openEditModal(emp: Employee) {
    setEditingEmployee(emp);
    setForm({
      employeeCode: emp.employeeCode,
      name: emp.name,
      email: emp.email,
      password: "",
      role: emp.role,
      department: emp.department,
      position: emp.position,
      phone: emp.phone ?? "",
      officeId: emp.officeId ?? "",
      shiftId: emp.shiftId ?? "",
      isActive: emp.isActive,
    });
    setFormModalOpen(true);
  }

  async function handleSaveEmployee(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const isEdit = Boolean(editingEmployee);
      const url = isEdit
        ? `/api/admin/employees/${editingEmployee!.id}`
        : "/api/admin/employees";
      const method = isEdit ? "PATCH" : "POST";

      const payload: Record<string, unknown> = {
        employeeCode: form.employeeCode,
        name: form.name,
        email: form.email,
        role: form.role,
        department: form.department,
        position: form.position,
        phone: form.phone || null,
        officeId: form.officeId || null,
        shiftId: form.shiftId || null,
        isActive: form.isActive,
      };
      if (!isEdit || form.password.trim().length > 0) {
        payload.password = form.password;
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error?.message ?? "Gagal menyimpan data karyawan.");
        return;
      }
      toast.success(json.message ?? "Data karyawan berhasil disimpan.");
      setFormModalOpen(false);
      await loadAll();
    } catch {
      toast.error("Gagal terhubung ke server.");
    } finally {
      setSaving(false);
    }
  }

  async function handleFaceDecision(decision: "APPROVE" | "REJECT") {
    if (!reviewTarget) return;
    if (decision === "REJECT" && rejectReason.trim().length < 3) {
      toast.error("Masukkan alasan penolakan minimal 3 karakter.");
      return;
    }

    setApproving(true);
    try {
      const res = await fetch(`/api/admin/employees/${reviewTarget.id}/face-approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          reason: decision === "REJECT" ? rejectReason.trim() : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error?.message ?? "Gagal memproses verifikasi wajah.");
        return;
      }
      toast.success(json.message ?? "Status wajah diperbarui.");
      setReviewTarget(null);
      setRejectReason("");
      await loadAll();
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setApproving(false);
    }
  }

  async function handleFaceReset() {
    if (!resetTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/employees/${resetTarget.id}/face-reset`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error?.message ?? "Gagal mereset data wajah.");
        return;
      }
      toast.success(json.message ?? "Biometrik wajah berhasil direset.");
      setResetTarget(null);
      await loadAll();
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Manajemen Karyawan &amp; Biometrik Wajah</h1>
          <p className="text-sm text-slate-500">
            Kelola akun karyawan, penempatan cabang/shift, persetujuan wajah baru, dan reset biometrik.
          </p>
        </div>
        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          Tambah Karyawan
        </Button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="all">Semua ({employees.length})</TabsTrigger>
            <TabsTrigger value="pending" className="gap-1.5">
              Approval Wajah
              {pendingApprovals.length > 0 && (
                <Badge variant="warning">{pendingApprovals.length}</Badge>
              )}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="all" className="hidden" />
          <TabsContent value="pending" className="hidden" />
        </Tabs>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Cari nama, NIP, email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {loading ? (
        <Skeleton className="h-80 rounded-2xl" />
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3.5">Karyawan</th>
                    <th className="px-4 py-3.5">Cabang &amp; Shift</th>
                    <th className="px-4 py-3.5">Role</th>
                    <th className="px-4 py-3.5">Status Wajah</th>
                    <th className="px-4 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredEmployees.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                        Tidak ada data karyawan yang sesuai filter.
                      </td>
                    </tr>
                  ) : (
                    filteredEmployees.map((emp) => (
                      <tr key={emp.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-slate-900">{emp.name}</span>
                            {!emp.isActive && <Badge variant="danger">Nonaktif</Badge>}
                          </div>
                          <p className="text-xs text-slate-500">
                            {emp.employeeCode} • {emp.email}
                          </p>
                          <p className="text-xs text-slate-400">
                            {emp.department} — {emp.position}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600">
                          <p className="font-medium text-slate-800">{emp.office?.name ?? "-"}</p>
                          <p>{emp.shift ? `${emp.shift.name} (${emp.shift.startTime}-${emp.shift.endTime})` : "-"}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant={emp.role === "ADMIN" ? "info" : "default"}>
                            {emp.role}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5">
                          <FaceStatusBadge status={emp.faceStatus} />
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex justify-end gap-1.5">
                            {emp.faceProfile && (
                              <Button
                                size="sm"
                                variant={emp.faceStatus === "PENDING" ? "default" : "outline"}
                                onClick={() => {
                                  setReviewTarget(emp);
                                  setRejectReason("");
                                }}
                              >
                                <UserCheck className="h-3.5 w-3.5" />
                                {emp.faceStatus === "PENDING" ? "Tinjau Wajah" : "Sampel"}
                              </Button>
                            )}
                            {emp.faceStatus !== "UNREGISTERED" && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-amber-700 hover:bg-amber-50"
                                onClick={() => setResetTarget(emp)}
                                title="Reset data biometrik wajah"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                Reset
                              </Button>
                            )}
                            <Button size="sm" variant="ghost" onClick={() => openEditModal(emp)}>
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Modal Tambah / Edit Karyawan */}
      <Dialog open={formModalOpen} onOpenChange={setFormModalOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {editingEmployee ? `Edit ${editingEmployee.name}` : "Tambah Karyawan Baru"}
            </DialogTitle>
            <DialogDescription>
              Lengkapi identitas karyawan, penempatan cabang geofencing, dan jadwal shift.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveEmployee} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>NIP / Kode Karyawan</Label>
                <Input
                  value={form.employeeCode}
                  onChange={(e) => setForm((p) => ({ ...p, employeeCode: e.target.value.toUpperCase() }))}
                  placeholder="EMP-010"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Nama Lengkap</Label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Nama Lengkap"
                  required
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="nama@kantor.id"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>{editingEmployee ? "Password Baru (opsional)" : "Password"}</Label>
                <Input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                  placeholder={editingEmployee ? "Kosongkan jika tidak diubah" : "Min. 6 karakter"}
                  required={!editingEmployee}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Departemen</Label>
                <Input
                  value={form.department}
                  onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Jabatan</Label>
                <Input
                  value={form.position}
                  onChange={(e) => setForm((p) => ({ ...p, position: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Role Akses</Label>
                <select
                  value={form.role}
                  onChange={(e) => setForm((p) => ({ ...p, role: e.target.value as "ADMIN" | "EMPLOYEE" }))}
                  className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="EMPLOYEE">EMPLOYEE</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Cabang Kantor (Geofence)</Label>
                <select
                  value={form.officeId}
                  onChange={(e) => setForm((p) => ({ ...p, officeId: e.target.value }))}
                  className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="">-- Pilih Kantor --</option>
                  {offices.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name} ({o.code})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Jadwal Shift</Label>
                <select
                  value={form.shiftId}
                  onChange={(e) => setForm((p) => ({ ...p, shiftId: e.target.value }))}
                  className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="">-- Pilih Shift --</option>
                  {shifts.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.startTime} - {s.endTime})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
              <div>
                <p className="text-sm font-medium">Status Akun Aktif</p>
                <p className="text-xs text-slate-500">Karyawan nonaktif tidak dapat login atau absen</p>
              </div>
              <Switch
                checked={form.isActive}
                onCheckedChange={(v) => setForm((p) => ({ ...p, isActive: v }))}
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setFormModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Menyimpan..." : "Simpan Karyawan"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Review & Approval Wajah */}
      <Dialog open={Boolean(reviewTarget)} onOpenChange={(o) => !o && setReviewTarget(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ScanFace className="h-5 w-5 text-sky-700" />
              Verifikasi Biometrik: {reviewTarget?.name}
            </DialogTitle>
            <DialogDescription>
              Periksa kejelasan 3 sampel sudut wajah (lurus, menoleh kiri, menoleh kanan) sebelum menyetujui.
            </DialogDescription>
          </DialogHeader>

          {reviewTarget?.faceProfile && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: "1. Hadap Lurus", url: reviewTarget.faceProfile.sampleFrontUrl },
                  { label: "2. Toleh Kiri", url: reviewTarget.faceProfile.sampleLeftUrl },
                  { label: "3. Toleh Kanan", url: reviewTarget.faceProfile.sampleRightUrl },
                ].map((sample) => (
                  <div key={sample.label} className="space-y-1.5 text-center">
                    <div className="aspect-square overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={sample.url}
                        alt={sample.label}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <p className="text-xs font-medium text-slate-700">{sample.label}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="rejectReason">Catatan Penolakan (isi jika menolak)</Label>
                <Textarea
                  id="rejectReason"
                  placeholder="Contoh: Foto terlalu gelap atau memakai masker..."
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                />
              </div>

              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="destructive"
                  disabled={approving}
                  onClick={() => void handleFaceDecision("REJECT")}
                >
                  <XCircle className="h-4 w-4" />
                  Tolak Sampel
                </Button>
                <Button
                  type="button"
                  variant="success"
                  disabled={approving}
                  onClick={() => void handleFaceDecision("APPROVE")}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Setujui Wajah
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(resetTarget)}
        onOpenChange={(o) => !o && setResetTarget(null)}
        title="Reset Data Biometrik Wajah?"
        description={`Data face embedding milik "${resetTarget?.name}" akan dihapus sehingga karyawan harus melakukan registrasi ulang 3 sudut wajah.`}
        confirmLabel="Ya, Reset Biometrik"
        loading={saving}
        onConfirm={handleFaceReset}
      />
    </div>
  );
}
