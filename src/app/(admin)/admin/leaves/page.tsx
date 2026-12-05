"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, FileText, XCircle } from "lucide-react";
import { toast } from "sonner";
import { LeaveStatusBadge, LeaveTypeLabel } from "@/components/shared/StatusBadge";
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
import { Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDateIndo } from "@/lib/utils";

interface LeaveItem {
  id: string;
  type: string;
  startDate: string;
  endDate: string;
  reason: string;
  attachmentUrl: string | null;
  status: string;
  reviewNote: string | null;
  createdAt: string;
  user: {
    id: string;
    employeeCode: string;
    name: string;
    department: string;
    position: string;
  };
  reviewedBy: { id: string; name: string } | null;
}

export default function AdminLeavesPage() {
  const [leaves, setLeaves] = useState<LeaveItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [reviewTarget, setReviewTarget] = useState<LeaveItem | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function fetchLeaves() {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/leaves?status=${statusFilter}`);
      const json = await res.json();
      if (res.ok && json.success) {
        setLeaves(json.data.leaves);
      } else {
        toast.error(json.error?.message ?? "Gagal memuat data pengajuan.");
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
        const res = await fetch(`/api/admin/leaves?status=${statusFilter}`);
        const json = await res.json();
        if (!active) return;
        if (res.ok && json.success) {
          setLeaves(json.data.leaves);
        } else {
          toast.error(json.error?.message ?? "Gagal memuat data pengajuan.");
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
  }, [statusFilter]);

  async function handleReview(decision: "APPROVED" | "REJECTED") {
    if (!reviewTarget) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/leaves/${reviewTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          reviewNote: reviewNote.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error?.message ?? "Gagal memproses pengajuan.");
        return;
      }
      toast.success(json.message ?? "Pengajuan diproses.");
      setReviewTarget(null);
      setReviewNote("");
      await fetchLeaves();
    } catch {
      toast.error("Gagal menghubungi server.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Persetujuan Izin, Cuti &amp; Sakit</h1>
          <p className="text-sm text-slate-500">
            Pengajuan yang disetujui otomatis mengisi status kehadiran karyawan pada rentang tanggal terkait.
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"
        >
          <option value="ALL">Semua Status</option>
          <option value="PENDING">Menunggu Persetujuan</option>
          <option value="APPROVED">Disetujui</option>
          <option value="REJECTED">Ditolak</option>
        </select>
      </div>

      {loading ? (
        <Skeleton className="h-72 rounded-2xl" />
      ) : leaves.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-slate-500">
            Tidak ada pengajuan izin/cuti pada filter ini.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {leaves.map((item) => (
            <Card key={item.id}>
              <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">{item.user.name}</span>
                    <span className="text-xs text-slate-500">({item.user.employeeCode})</span>
                    <LeaveStatusBadge status={item.status} />
                  </div>
                  <p className="text-sm font-medium text-sky-800">
                    <LeaveTypeLabel type={item.type} /> • {formatDateIndo(item.startDate)} s/d{" "}
                    {formatDateIndo(item.endDate)}
                  </p>
                  <p className="text-sm text-slate-600">{item.reason}</p>
                  {item.reviewNote && (
                    <p className="text-xs text-slate-500">Catatan Admin: {item.reviewNote}</p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {item.attachmentUrl && (
                    <Button asChild size="sm" variant="outline">
                      <a href={item.attachmentUrl} target="_blank" rel="noreferrer">
                        <FileText className="h-3.5 w-3.5" />
                        Lampiran
                      </a>
                    </Button>
                  )}
                  {item.status === "PENDING" && (
                    <Button
                      size="sm"
                      onClick={() => {
                        setReviewTarget(item);
                        setReviewNote("");
                      }}
                    >
                      Tinjau Pengajuan
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={Boolean(reviewTarget)} onOpenChange={(o) => !o && setReviewTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tinjau Pengajuan — {reviewTarget?.user.name}</DialogTitle>
            <DialogDescription>
              {reviewTarget && (
                <>
                  <LeaveTypeLabel type={reviewTarget.type} /> ({reviewTarget.startDate} s/d{" "}
                  {reviewTarget.endDate})
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          {reviewTarget && (
            <div className="space-y-4">
              <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
                {reviewTarget.reason}
              </div>

              {reviewTarget.attachmentUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={reviewTarget.attachmentUrl}
                  alt="Lampiran"
                  className="max-h-56 w-full rounded-xl border border-slate-200 object-contain bg-slate-50"
                />
              )}

              <div className="space-y-1.5">
                <Label htmlFor="reviewNote">Catatan Admin (Opsional)</Label>
                <Textarea
                  id="reviewNote"
                  placeholder="Tambahkan catatan persetujuan atau alasan penolakan..."
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  variant="destructive"
                  disabled={submitting}
                  onClick={() => void handleReview("REJECTED")}
                >
                  <XCircle className="h-4 w-4" />
                  Tolak
                </Button>
                <Button
                  variant="success"
                  disabled={submitting}
                  onClick={() => void handleReview("APPROVED")}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Setujui
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
