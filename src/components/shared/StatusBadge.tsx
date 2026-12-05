import { Badge } from "@/components/ui/badge";

const ATTENDANCE_MAP: Record<string, { label: string; variant: "success" | "warning" | "info" | "purple" | "danger" | "default" }> = {
  PRESENT: { label: "Hadir", variant: "success" },
  LATE: { label: "Terlambat", variant: "warning" },
  LEAVE: { label: "Cuti", variant: "info" },
  PERMIT: { label: "Izin", variant: "purple" },
  SICK: { label: "Sakit", variant: "purple" },
  ABSENT: { label: "Alpa", variant: "danger" },
};

const FACE_MAP: Record<string, { label: string; variant: "success" | "warning" | "danger" | "default" }> = {
  UNREGISTERED: { label: "Belum Daftar Wajah", variant: "default" },
  PENDING: { label: "Menunggu Approval", variant: "warning" },
  APPROVED: { label: "Wajah Terverifikasi", variant: "success" },
  REJECTED: { label: "Wajah Ditolak", variant: "danger" },
};

const LEAVE_STATUS_MAP: Record<string, { label: string; variant: "success" | "warning" | "danger" }> = {
  PENDING: { label: "Menunggu", variant: "warning" },
  APPROVED: { label: "Disetujui", variant: "success" },
  REJECTED: { label: "Ditolak", variant: "danger" },
};

const LEAVE_TYPE_MAP: Record<string, string> = {
  LEAVE: "Cuti",
  PERMIT: "Izin",
  SICK: "Sakit",
};

export function AttendanceStatusBadge({ status }: { status: string }) {
  const cfg = ATTENDANCE_MAP[status] ?? { label: status, variant: "default" as const };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function FaceStatusBadge({ status }: { status: string }) {
  const cfg = FACE_MAP[status] ?? { label: status, variant: "default" as const };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function LeaveStatusBadge({ status }: { status: string }) {
  const cfg = LEAVE_STATUS_MAP[status] ?? { label: status, variant: "warning" as const };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function LeaveTypeLabel({ type }: { type: string }) {
  return <span>{LEAVE_TYPE_MAP[type] ?? type}</span>;
}
