export const USER_ROLES = ["ADMIN", "EMPLOYEE"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const FACE_STATUSES = ["UNREGISTERED", "PENDING", "APPROVED", "REJECTED"] as const;
export type FaceStatus = (typeof FACE_STATUSES)[number];

export const ATTENDANCE_STATUSES = [
  "PRESENT",
  "LATE",
  "LEAVE",
  "PERMIT",
  "SICK",
  "ABSENT",
] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const LEAVE_TYPES = ["LEAVE", "PERMIT", "SICK"] as const;
export type LeaveType = (typeof LEAVE_TYPES)[number];

export const LEAVE_STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;
export type LeaveStatus = (typeof LEAVE_STATUSES)[number];

export const LIVENESS_CHALLENGE_TYPES = [
  "BLINK_TWICE",
  "TURN_LEFT",
  "TURN_RIGHT",
] as const;
export type LivenessChallengeType = (typeof LIVENESS_CHALLENGE_TYPES)[number];

export interface SessionPayload {
  sub: string;
  email: string;
  role: UserRole;
  name: string;
  employeeCode: string;
}

export interface SystemSettingsMap {
  autoApproveFaceEnrollment: boolean;
  faceDistanceThreshold: number;
  maxGpsAccuracyMeters: number;
  maxTravelSpeedKmh: number;
  enforceTimezoneMatch: boolean;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
  message?: string;
}

export interface ApiError {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;
