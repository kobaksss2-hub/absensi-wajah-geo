"use client";

import { useEffect, useState } from "react";
import { CalendarOff, Plus, Upload } from "lucide-react";
import { toast } from "sonner";
import { LeaveStatusBadge, LeaveTypeLabel } from "@/components/shared/StatusBadge";
import { Skeleton } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDateIndo } from "@/lib/utils";

interface LeaveRecord {
  id: string;
  type: "LEAVE" | "PERMIT" | "SICK";
  startDate: string;
  endDate: string;
  reason: string;
  status: string;
  reviewNote: string | null;
  createdAt: string;
}

export default function EmployeeLeavePage() {
  const [leaves, setLeaves] = useState<LeaveRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const todayStr = new Date().toISOString().slice(0, 10);
  const [type, setType] = useState<"LEAVE" | "PERMIT" | "SICK">("PERMIT");
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(todayStr);
  const [reason, setReason] = useState("");
  const [attachmentBase64, setAttachmentBase64] = useState<string | undefined>(undefined);
  const [attachmentName, setAttachmentName] = useState<string>("");

  async function fetchLeaves() {
    try {
      const res = await fetch("/api/employee/leaves");
      const json = await res.json();
      if (res.ok && json.success) {
        setLeaves(json.data.leaves);
      } else {
        toast.error(json.error?.message ?? "Gagal memuat daftar pengajuan.");
      }
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/employee/leaves");
        const json = await res.json();
        if (!active) return;
        if (res.ok && json.success) {
          setLeaves(json.data.leaves);
        } else {
          toast.error(json.error?.message ?? "Gagal memuat daftar pengajuan.");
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
  }, []);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) {
      setAttachmentBase64(undefined);
      setAttachmentName("");
      return;
    }
    if (!file.type.startsWith("image/")) {
      toast.error("Lampiran harus berupa file gambar (JPG/PNG/WebP).");
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      toast.error("Ukuran lampiran maksimal 4 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setAttachmentBase64(reader.result);
        setAttachmentName(file.name);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/employee/leaves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          startDate,
          endDate,
          reason,
          ...(attachmentBase64 ? { attachmentBase64 } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error?.message ?? "Gagal mengirim pengajuan.");
        return;
      }

      toast.success(json.message ?? "Pengajuan berhasil dikirim.");
      setReason("");
      setAttachmentBase64(undefined);
      setAttachmentName("");
      await fetchLeaves();
    } catch {
      toast.error("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarOff className="h-5 w-5 text-sky-700" />
            Pengajuan Izin, Cuti &amp; Sakit
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="leaveType">Jenis Pengajuan</Label>
              <select
                id="leaveType"
                value={type}
                onChange={(e) => setType(e.target.value as "LEAVE" | "PERMIT" | "SICK")}
                className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="PERMIT">Izin</option>
                <option value="LEAVE">Cuti</option>
                <option value="SICK">Sakit</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="startDate">Tanggal Mulai</Label>
                <Input
                  id="startDate"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="endDate">Tanggal Selesai</Label>
                <Input
                  id="endDate"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reason">Keterangan / Alasan</Label>
              <Textarea
                id="reason"
                placeholder="Jelaskan alasan pengajuan izin/cuti/sakit..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>Lampiran Foto/Surat Dokter (Opsional)</Label>
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 hover:bg-slate-100">
                <span className="flex items-center gap-2 truncate">
                  <Upload className="h-4 w-4 text-slate-400" />
                  {attachmentName || "Pilih file gambar (JPG/PNG)..."}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            <Button type="submit" className="w-full" disabled={submitting}>
              <Plus className="h-4 w-4" />
              {submitting ? "Mengirim..." : "Kirim Pengajuan"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-2.5">
        <h2 className="text-sm font-semibold text-slate-900">Riwayat Pengajuan Saya</h2>
        {loading ? (
          <Skeleton className="h-32 rounded-2xl" />
        ) : leaves.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center text-xs text-slate-500">
              Belum ada pengajuan izin atau cuti.
            </CardContent>
          </Card>
        ) : (
          leaves.map((item) => (
            <Card key={item.id}>
              <CardContent className="p-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900">
                    <LeaveTypeLabel type={item.type} />
                  </span>
                  <LeaveStatusBadge status={item.status} />
                </div>
                <p className="text-xs font-medium text-sky-700">
                  {formatDateIndo(item.startDate)} s/d {formatDateIndo(item.endDate)}
                </p>
                <p className="text-xs text-slate-600">{item.reason}</p>
                {item.reviewNote && (
                  <p className="rounded-lg bg-slate-50 p-2 text-[11px] text-slate-600">
                    Catatan Admin: {item.reviewNote}
                  </p>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
