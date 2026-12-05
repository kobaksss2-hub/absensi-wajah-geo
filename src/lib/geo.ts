const EARTH_RADIUS_METERS = 6_371_000;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Menghitung jarak antara dua koordinat GPS menggunakan rumus Haversine (dalam meter).
 */
export function calculateHaversineDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

export interface PreviousGeoEvent {
  latitude: number;
  longitude: number;
  timestamp: Date;
}

export interface GeoSecurityParams {
  userLat: number;
  userLng: number;
  accuracy: number;
  deviceTimezone?: string;
  officeName: string;
  officeLat: number;
  officeLng: number;
  officeRadiusMeters: number;
  officeTimezone: string;
  maxGpsAccuracyMeters: number;
  maxTravelSpeedKmh: number;
  enforceTimezoneMatch: boolean;
  previousEvent?: PreviousGeoEvent | null;
  now?: Date;
}

export interface GeoSecurityResult {
  allowed: boolean;
  distanceMeters: number;
  isSuspicious: boolean;
  anomalyNotes: string[];
  rejectionReason?: string;
  rejectionCode?: string;
}

export function evaluateLocationSecurity(params: GeoSecurityParams): GeoSecurityResult {
  const now = params.now ?? new Date();
  const distanceMeters = calculateHaversineDistance(
    params.userLat,
    params.userLng,
    params.officeLat,
    params.officeLng
  );
  const roundedDistance = Math.round(distanceMeters);
  const anomalyNotes: string[] = [];
  let isSuspicious = false;

  // 1. Validasi akurasi GPS
  if (params.accuracy <= 0 || params.accuracy === 1) {
    isSuspicious = true;
    anomalyNotes.push(`Akurasi GPS mencurigakan (${params.accuracy}m)`);
  }

  if (params.accuracy > params.maxGpsAccuracyMeters) {
    return {
      allowed: false,
      distanceMeters: roundedDistance,
      isSuspicious: true,
      anomalyNotes: [
        ...anomalyNotes,
        `Akurasi GPS terlalu rendah (±${Math.round(params.accuracy)}m, batas ${params.maxGpsAccuracyMeters}m)`,
      ],
      rejectionCode: "GPS_LOW_ACCURACY",
      rejectionReason: `Sinyal GPS kurang akurat (±${Math.round(params.accuracy)}m). Aktifkan mode akurasi tinggi dan coba di area terbuka.`,
    };
  }

  // 2. Cek Geofencing Radius Kantor (Haversine)
  if (distanceMeters > params.officeRadiusMeters) {
    return {
      allowed: false,
      distanceMeters: roundedDistance,
      isSuspicious,
      anomalyNotes,
      rejectionCode: "OUTSIDE_GEOFENCE",
      rejectionReason: `Anda berada ${roundedDistance}m dari ${params.officeName}, maksimal radius yang diizinkan adalah ${params.officeRadiusMeters}m.`,
    };
  }

  // 3. Cek Impossible Travel (kecepatan perpindahan tidak wajar dari event sebelumnya)
  if (params.previousEvent) {
    const elapsedMs = now.getTime() - params.previousEvent.timestamp.getTime();
    if (elapsedMs > 0 && elapsedMs <= 4 * 3600_000) {
      const travelMeters = calculateHaversineDistance(
        params.previousEvent.latitude,
        params.previousEvent.longitude,
        params.userLat,
        params.userLng
      );
      if (travelMeters > 500) {
        const hours = Math.max(elapsedMs / 3600_000, 1 / 3600);
        const speedKmh = travelMeters / 1000 / hours;
        if (speedKmh > params.maxTravelSpeedKmh) {
          isSuspicious = true;
          const note = `Kecepatan perpindahan tidak wajar (${Math.round(speedKmh)} km/jam untuk jarak ${Math.round(travelMeters)}m)`;
          anomalyNotes.push(note);
          return {
            allowed: false,
            distanceMeters: roundedDistance,
            isSuspicious: true,
            anomalyNotes,
            rejectionCode: "IMPOSSIBLE_TRAVEL",
            rejectionReason: `Deteksi anomali lokasi: perpindahan terlalu cepat (${Math.round(speedKmh)} km/jam) dari absensi sebelumnya. Pastikan tidak menggunakan Fake GPS.`,
          };
        }
      }
    }
  }

  // 4. Pencocokan Zona Waktu Perangkat vs Kantor
  if (params.deviceTimezone && params.deviceTimezone !== params.officeTimezone) {
    isSuspicious = true;
    const note = `Zona waktu perangkat (${params.deviceTimezone}) berbeda dengan kantor (${params.officeTimezone})`;
    anomalyNotes.push(note);
    if (params.enforceTimezoneMatch) {
      return {
        allowed: false,
        distanceMeters: roundedDistance,
        isSuspicious: true,
        anomalyNotes,
        rejectionCode: "TIMEZONE_MISMATCH",
        rejectionReason: `Zona waktu perangkat Anda (${params.deviceTimezone}) tidak sesuai dengan zona waktu kantor (${params.officeTimezone}).`,
      };
    }
  }

  return {
    allowed: true,
    distanceMeters: roundedDistance,
    isSuspicious,
    anomalyNotes,
  };
}
