import assert from "node:assert/strict";
import test from "node:test";
import {
  computeCentroid,
  distanceToSimilarity,
  euclideanDistance,
  matchFaceDescriptor,
} from "../src/lib/face-server";
import {
  calculateHaversineDistance,
  evaluateLocationSecurity,
} from "../src/lib/geo";
import { computeClockInStatus, enumerateDateKeys } from "../src/lib/time";

test("Haversine menghitung jarak koordinat secara akurat", () => {
  const officeLat = -6.2246;
  const officeLng = 106.8096;

  // Titik sama -> 0 meter
  assert.equal(Math.round(calculateHaversineDistance(officeLat, officeLng, officeLat, officeLng)), 0);

  // Pergeseran ~0.002 derajat lintang (~222 meter)
  const dist = calculateHaversineDistance(officeLat, officeLng, officeLat + 0.002, officeLng);
  assert.ok(dist > 210 && dist < 235, `Expected ~222m, got ${dist}`);
});

test("evaluateLocationSecurity menolak luar radius & impossible travel", () => {
  const baseParams = {
    officeName: "Kantor Pusat",
    officeLat: -6.2246,
    officeLng: 106.8096,
    officeRadiusMeters: 100,
    officeTimezone: "Asia/Jakarta",
    maxGpsAccuracyMeters: 150,
    maxTravelSpeedKmh: 120,
    enforceTimezoneMatch: false,
    deviceTimezone: "Asia/Jakarta",
  };

  // Dalam radius (jarak ~24m) -> diizinkan
  const inside = evaluateLocationSecurity({
    ...baseParams,
    userLat: -6.2244,
    userLng: 106.8097,
    accuracy: 12,
  });
  assert.equal(inside.allowed, true);
  assert.ok(inside.distanceMeters <= 100);

  // Luar radius (~240m) -> ditolak
  const outside = evaluateLocationSecurity({
    ...baseParams,
    userLat: -6.2268,
    userLng: 106.8096,
    accuracy: 15,
  });
  assert.equal(outside.allowed, false);
  assert.equal(outside.rejectionCode, "OUTSIDE_GEOFENCE");

  // Akurasi GPS terlalu rendah -> ditolak
  const lowAcc = evaluateLocationSecurity({
    ...baseParams,
    userLat: -6.2246,
    userLng: 106.8096,
    accuracy: 320,
  });
  assert.equal(lowAcc.allowed, false);
  assert.equal(lowAcc.rejectionCode, "GPS_LOW_ACCURACY");

  // Impossible travel: 5 menit lalu ada di Bandung (-6.9218, 107.6069), sekarang di Jakarta
  const now = new Date();
  const fiveMinAgo = new Date(now.getTime() - 5 * 60_000);
  const impossible = evaluateLocationSecurity({
    ...baseParams,
    userLat: -6.2246,
    userLng: 106.8096,
    accuracy: 12,
    now,
    previousEvent: {
      latitude: -6.9218,
      longitude: 107.6069,
      timestamp: fiveMinAgo,
    },
  });
  assert.equal(impossible.allowed, false);
  assert.equal(impossible.rejectionCode, "IMPOSSIBLE_TRAVEL");
});

test("Face matching Euclidean distance & similarity bekerja dengan akurat", () => {
  const sample1 = Array.from({ length: 128 }, (_, i) => Math.sin(i * 0.2) * 0.15);
  const sample2 = sample1.map((v) => v + 0.005);
  const sample3 = sample1.map((v) => v - 0.005);
  const centroid = computeCentroid([sample1, sample2, sample3]);

  const stored = JSON.stringify({ samples: [sample1, sample2, sample3], centroid });

  // Wajah cocok (sedikit noise)
  const matchingIncoming = sample1.map((v) => v + 0.01);
  const matchRes = matchFaceDescriptor(matchingIncoming, stored, 0.48);
  assert.equal(matchRes.matched, true);
  assert.ok(matchRes.similarity > 80);
  assert.ok(euclideanDistance(sample1, matchingIncoming) < 0.2);

  // Wajah orang lain -> ditolak
  const differentIncoming = Array.from({ length: 128 }, (_, i) => Math.cos(i * 0.9) * 0.25);
  const mismatchRes = matchFaceDescriptor(differentIncoming, stored, 0.48);
  assert.equal(mismatchRes.matched, false);
  assert.ok(distanceToSimilarity(0) === 100);
});

test("computeClockInStatus & enumerateDateKeys menghitung keterlambatan & rentang tanggal", () => {
  // Jam 08:10 WIB untuk shift 08:00 toleransi 15m -> PRESENT
  const onTime = new Date("2026-12-01T08:10:00+07:00");
  assert.deepEqual(computeClockInStatus(onTime, "08:00", 15, "Asia/Jakarta"), {
    status: "PRESENT",
    lateMinutes: 0,
  });

  // Jam 08:25 WIB untuk shift 08:00 toleransi 15m -> LATE 25m
  const late = new Date("2026-12-01T08:25:00+07:00");
  assert.deepEqual(computeClockInStatus(late, "08:00", 15, "Asia/Jakarta"), {
    status: "LATE",
    lateMinutes: 25,
  });

  assert.deepEqual(enumerateDateKeys("2026-12-01", "2026-12-03"), [
    "2026-12-01",
    "2026-12-02",
    "2026-12-03",
  ]);
});
