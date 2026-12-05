export interface StoredFaceDescriptors {
  samples: number[][];
  centroid: number[];
}

export function isValidDescriptor(vec: unknown): vec is number[] {
  return (
    Array.isArray(vec) &&
    vec.length === 128 &&
    vec.every((n) => typeof n === "number" && Number.isFinite(n))
  );
}

export function computeCentroid(samples: number[][]): number[] {
  if (samples.length === 0) {
    throw new Error("Minimal satu sampel descriptor diperlukan");
  }
  const centroid = new Array<number>(128).fill(0);
  for (const sample of samples) {
    if (!isValidDescriptor(sample)) {
      throw new Error("Descriptor wajah harus berupa array 128 angka valid");
    }
    for (let i = 0; i < 128; i++) {
      centroid[i] += sample[i];
    }
  }
  for (let i = 0; i < 128; i++) {
    centroid[i] = Number((centroid[i] / samples.length).toFixed(6));
  }
  return centroid;
}

export function euclideanDistance(a: number[], b: number[]): number {
  if (a.length !== 128 || b.length !== 128) {
    throw new Error("Panjang vektor descriptor harus 128");
  }
  let sum = 0;
  for (let i = 0; i < 128; i++) {
    const diff = a[i] - b[i];
    sum += diff * diff;
  }
  return Math.sqrt(sum);
}

/**
 * Mengonversi Euclidean distance (umumnya 0.15 - 0.85) ke persentase kemiripan (0 - 100%).
 */
export function distanceToSimilarity(distance: number): number {
  const score = (1 - distance / 0.85) * 100;
  return Math.max(0, Math.min(100, Number(score.toFixed(1))));
}

export interface FaceMatchResult {
  matched: boolean;
  minDistance: number;
  similarity: number;
}

export function matchFaceDescriptor(
  incoming: number[],
  descriptorsJson: string,
  threshold = 0.48
): FaceMatchResult {
  if (!isValidDescriptor(incoming)) {
    throw new Error("Descriptor wajah masuk tidak valid");
  }

  const parsed = JSON.parse(descriptorsJson) as StoredFaceDescriptors;
  const candidates: number[][] = [];
  if (Array.isArray(parsed.samples)) {
    candidates.push(...parsed.samples.filter(isValidDescriptor));
  }
  if (isValidDescriptor(parsed.centroid)) {
    candidates.push(parsed.centroid);
  }

  if (candidates.length === 0) {
    throw new Error("Profil biometrik wajah tersimpan tidak valid");
  }

  let minDistance = Infinity;
  for (const candidate of candidates) {
    const d = euclideanDistance(incoming, candidate);
    if (d < minDistance) {
      minDistance = d;
    }
  }

  const roundedDistance = Number(minDistance.toFixed(4));
  return {
    matched: minDistance <= threshold,
    minDistance: roundedDistance,
    similarity: distanceToSimilarity(minDistance),
  };
}
