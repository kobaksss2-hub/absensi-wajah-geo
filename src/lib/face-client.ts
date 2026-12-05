"use client";

import type * as FaceApiType from "@vladmandic/face-api";

let faceApiModule: typeof FaceApiType | null = null;
let modelsLoadedPromise: Promise<typeof FaceApiType> | null = null;

export async function loadFaceApiModels(): Promise<typeof FaceApiType> {
  if (modelsLoadedPromise) {
    return modelsLoadedPromise;
  }

  modelsLoadedPromise = (async () => {
    const faceapi = await import("@vladmandic/face-api");
    faceApiModule = faceapi;

    const modelUrl = "/models";
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(modelUrl),
      faceapi.nets.faceLandmark68Net.loadFromUri(modelUrl),
      faceapi.nets.faceRecognitionNet.loadFromUri(modelUrl),
    ]);

    return faceapi;
  })();

  try {
    return await modelsLoadedPromise;
  } catch (err) {
    modelsLoadedPromise = null;
    throw err;
  }
}

export function getLoadedFaceApi() {
  return faceApiModule;
}

interface Point2D {
  x: number;
  y: number;
}

function dist(a: Point2D, b: Point2D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Eye Aspect Ratio (EAR) rata-rata kedua mata menggunakan 68 facial landmarks.
 * Mata terbuka ~0.26 - 0.36; mata berkedip < 0.22.
 */
export function computeEyeAspectRatio(positions: Point2D[]): number {
  if (positions.length < 48) return 0.3;

  const leftEye = positions.slice(36, 42);
  const rightEye = positions.slice(42, 48);

  const ear = (eye: Point2D[]) => {
    const v1 = dist(eye[1], eye[5]);
    const v2 = dist(eye[2], eye[4]);
    const h = dist(eye[0], eye[3]);
    return h > 0 ? (v1 + v2) / (2 * h) : 0.3;
  };

  return (ear(leftEye) + ear(rightEye)) / 2;
}

/**
 * Estimasi rasio arah horizontal wajah (Yaw) dari titik hidung terhadap lebar kedua mata/pipi.
 * Pada kamera video non-mirrored:
 * - Hadap lurus: ~0.43 - 0.57
 * - Menoleh kanan (ke kanan layar mirror): < 0.38
 * - Menoleh kiri (ke kiri layar mirror): > 0.62
 */
export function computeHeadYawRatio(positions: Point2D[]): number {
  if (positions.length < 36) return 0.5;
  const leftJaw = positions[0];
  const rightJaw = positions[16];
  const noseTip = positions[30];
  const span = rightJaw.x - leftJaw.x;
  if (span <= 1) return 0.5;
  return (noseTip.x - leftJaw.x) / span;
}

export function estimateVideoBrightness(
  video: HTMLVideoElement,
  scratchCanvas: HTMLCanvasElement
): number {
  const w = 64;
  const h = 48;
  scratchCanvas.width = w;
  scratchCanvas.height = h;
  const ctx = scratchCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return 128;

  ctx.drawImage(video, 0, 0, w, h);
  const pixels = ctx.getImageData(0, 0, w, h).data;
  let total = 0;
  const count = pixels.length / 4;
  for (let i = 0; i < pixels.length; i += 4) {
    total += 0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2];
  }
  return total / Math.max(1, count);
}

export function checkOvalFraming(
  box: { x: number; y: number; width: number; height: number },
  videoWidth: number,
  videoHeight: number
): { ok: boolean; message: string } {
  if (videoWidth === 0 || videoHeight === 0) {
    return { ok: false, message: "Menunggu stream kamera..." };
  }

  const centerX = (box.x + box.width / 2) / videoWidth;
  const centerY = (box.y + box.height / 2) / videoHeight;
  const widthRatio = box.width / videoWidth;

  if (widthRatio < 0.2) {
    return { ok: false, message: "Dekatkan wajah ke kamera" };
  }
  if (widthRatio > 0.72) {
    return { ok: false, message: "Jauhkan sedikit wajah dari kamera" };
  }
  if (centerX < 0.28 || centerX > 0.72 || centerY < 0.2 || centerY > 0.78) {
    return { ok: false, message: "Posisikan wajah di tengah bingkai oval" };
  }

  return { ok: true, message: "Posisi wajah tepat" };
}

export function captureVideoFrameBase64(video: HTMLVideoElement, maxWidth = 640): string {
  const ratio = video.videoWidth > maxWidth ? maxWidth / video.videoWidth : 1;
  const w = Math.round(video.videoWidth * ratio);
  const h = Math.round(video.videoHeight * ratio);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas context tidak tersedia");
  }
  // Mirror horizontal agar foto bukti sesuai tampilan selfie pengguna
  ctx.translate(w, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, 0, 0, w, h);
  return canvas.toDataURL("image/jpeg", 0.85);
}
