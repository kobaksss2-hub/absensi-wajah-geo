import { prisma } from "@/lib/prisma";
import type { SystemSettingsMap } from "@/types";

export const DEFAULT_SYSTEM_SETTINGS: SystemSettingsMap = {
  autoApproveFaceEnrollment: false,
  faceDistanceThreshold: 0.48,
  maxGpsAccuracyMeters: 150,
  maxTravelSpeedKmh: 120,
  enforceTimezoneMatch: false,
};

export async function getSystemSettings(): Promise<SystemSettingsMap> {
  const rows = await prisma.systemSetting.findMany();
  const map = new Map(rows.map((r) => [r.key, r.value]));

  return {
    autoApproveFaceEnrollment:
      (map.get("autoApproveFaceEnrollment") ?? String(DEFAULT_SYSTEM_SETTINGS.autoApproveFaceEnrollment)) === "true",
    faceDistanceThreshold:
      Number(map.get("faceDistanceThreshold") ?? DEFAULT_SYSTEM_SETTINGS.faceDistanceThreshold) ||
      DEFAULT_SYSTEM_SETTINGS.faceDistanceThreshold,
    maxGpsAccuracyMeters:
      Number(map.get("maxGpsAccuracyMeters") ?? DEFAULT_SYSTEM_SETTINGS.maxGpsAccuracyMeters) ||
      DEFAULT_SYSTEM_SETTINGS.maxGpsAccuracyMeters,
    maxTravelSpeedKmh:
      Number(map.get("maxTravelSpeedKmh") ?? DEFAULT_SYSTEM_SETTINGS.maxTravelSpeedKmh) ||
      DEFAULT_SYSTEM_SETTINGS.maxTravelSpeedKmh,
    enforceTimezoneMatch:
      (map.get("enforceTimezoneMatch") ?? String(DEFAULT_SYSTEM_SETTINGS.enforceTimezoneMatch)) === "true",
  };
}
