"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, Eye, MoveHorizontal, RefreshCw, Timer } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  captureVideoFrameBase64,
  checkOvalFraming,
  computeEyeAspectRatio,
  computeHeadYawRatio,
  estimateVideoBrightness,
  loadFaceApiModels,
} from "@/lib/face-client";
import type { LivenessChallengeType } from "@/types";

export interface LivenessVerificationPayload {
  challengeNonce: string;
  completedChallenges: LivenessChallengeType[];
  descriptor: number[];
  photoBase64: string;
}

const CHALLENGE_LABELS: Record<LivenessChallengeType, string> = {
  BLINK_TWICE: "Kedipkan mata 2 kali",
  TURN_LEFT: "Tolehkan kepala sedikit ke KIRI",
  TURN_RIGHT: "Tolehkan kepala sedikit ke KANAN",
};

export function LivenessScanner({
  actionType,
  disabled,
  submitting,
  onVerified,
}: {
  actionType: "CLOCK_IN" | "CLOCK_OUT";
  disabled?: boolean;
  submitting?: boolean;
  onVerified: (payload: LivenessVerificationPayload) => Promise<void>;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scratchCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [modelsReady, setModelsReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [nonce, setNonce] = useState<string | null>(null);
  const [challenges, setChallenges] = useState<LivenessChallengeType[]>([]);
  const [completed, setCompleted] = useState<LivenessChallengeType[]>([]);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [blinkCount, setBlinkCount] = useState(0);
  const [statusMessage, setStatusMessage] = useState("Tekan tombol di bawah untuk memulai verifikasi wajah.");
  const [capturingFinal, setCapturingFinal] = useState(false);

  // Refs untuk state machine real-time
  const eyesWereClosedRef = useRef(false);
  const blinkCountRef = useRef(0);
  const completedRef = useRef<LivenessChallengeType[]>([]);
  const finalCapturedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    scratchCanvasRef.current = document.createElement("canvas");

    async function setup() {
      try {
        await loadFaceApiModels();
        if (cancelled) return;
        setModelsReady(true);

        if (!navigator.mediaDevices?.getUserMedia) {
          setCameraError("Browser ini tidak mendukung akses kamera.");
          return;
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
      } catch (err) {
        if (!cancelled) {
          setCameraError(
            err instanceof Error
              ? `Kamera gagal dibuka: ${err.message}`
              : "Izin kamera ditolak."
          );
        }
      }
    }

    void setup();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  const startChallenge = useCallback(async () => {
    try {
      setStatusMessage("Meminta tantangan liveness dari server...");
      const res = await fetch("/api/employee/attendance/challenge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actionType }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error?.message ?? "Gagal memulai tantangan liveness.");
        setStatusMessage(json.error?.message ?? "Gagal memulai tantangan.");
        return;
      }

      eyesWereClosedRef.current = false;
      blinkCountRef.current = 0;
      completedRef.current = [];
      finalCapturedRef.current = false;

      setBlinkCount(0);
      setCompleted([]);
      setNonce(json.data.nonce);
      setChallenges(json.data.challenges);
      setSecondsLeft(json.data.ttlSeconds ?? 90);
      setStatusMessage("Posisikan wajah di dalam bingkai oval dan ikuti instruksi.");
    } catch {
      toast.error("Gagal terhubung ke server.");
    }
  }, [actionType]);

  // Timer mundur 90 detik
  useEffect(() => {
    if (!nonce || secondsLeft <= 0 || finalCapturedRef.current) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setNonce(null);
          setStatusMessage("Waktu tantangan habis (90 detik). Silakan mulai ulang.");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [nonce, secondsLeft]);

  // Loop deteksi wajah & liveness
  useEffect(() => {
    if (!modelsReady || cameraError || !nonce || challenges.length === 0) return;

    let active = true;
    let timer: number | null = null;

    async function detectLoop() {
      if (!active || finalCapturedRef.current) return;
      const video = videoRef.current;
      const scratch = scratchCanvasRef.current;

      if (video && scratch && video.readyState >= 2) {
        try {
          const faceapi = await loadFaceApiModels();
          const brightness = estimateVideoBrightness(video, scratch);

          if (brightness < 42) {
            setStatusMessage("Pencahayaan terlalu gelap, arahkan wajah ke sumber cahaya.");
          } else {
            const currentChallengeIdx = completedRef.current.length;
            const allDone = currentChallengeIdx >= challenges.length;

            if (!allDone) {
              const detection = await faceapi
                .detectSingleFace(
                  video,
                  new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.45 })
                )
                .withFaceLandmarks();

              if (!detection) {
                setStatusMessage("Wajah tidak terdeteksi. Posisikan wajah di tengah bingkai.");
              } else {
                const framing = checkOvalFraming(
                  detection.detection.box,
                  video.videoWidth,
                  video.videoHeight
                );
                if (!framing.ok) {
                  setStatusMessage(framing.message);
                } else {
                  const target = challenges[currentChallengeIdx];
                  const positions = detection.landmarks.positions;

                  if (target === "BLINK_TWICE") {
                    const ear = computeEyeAspectRatio(positions);
                    if (ear < 0.225 && !eyesWereClosedRef.current) {
                      eyesWereClosedRef.current = true;
                    } else if (ear > 0.245 && eyesWereClosedRef.current) {
                      eyesWereClosedRef.current = false;
                      blinkCountRef.current += 1;
                      setBlinkCount(blinkCountRef.current);

                      if (blinkCountRef.current >= 2) {
                        completedRef.current = [...completedRef.current, "BLINK_TWICE"];
                        setCompleted([...completedRef.current]);
                        toast.success("Kedip mata terverifikasi!");
                      }
                    }
                    setStatusMessage(`Kedipkan mata 2 kali (${blinkCountRef.current}/2)`);
                  } else if (target === "TURN_LEFT") {
                    const yaw = computeHeadYawRatio(positions);
                    setStatusMessage("Tolehkan kepala sedikit ke KIRI...");
                    if (yaw >= 0.58) {
                      completedRef.current = [...completedRef.current, "TURN_LEFT"];
                      setCompleted([...completedRef.current]);
                      toast.success("Toleh kiri terverifikasi!");
                    }
                  } else if (target === "TURN_RIGHT") {
                    const yaw = computeHeadYawRatio(positions);
                    setStatusMessage("Tolehkan kepala sedikit ke KANAN...");
                    if (yaw <= 0.42) {
                      completedRef.current = [...completedRef.current, "TURN_RIGHT"];
                      setCompleted([...completedRef.current]);
                      toast.success("Toleh kanan terverifikasi!");
                    }
                  }
                }
              }
            } else {
              // Semua tantangan selesai -> tunggu posisi hadap lurus lalu extract descriptor
              setStatusMessage("Liveness lolos! Hadap lurus sebentar untuk mencocokkan wajah...");
              const fullDetect = await faceapi
                .detectSingleFace(
                  video,
                  new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.48 })
                )
                .withFaceLandmarks()
                .withFaceDescriptor();

              if (fullDetect) {
                const yaw = computeHeadYawRatio(fullDetect.landmarks.positions);
                if (yaw >= 0.37 && yaw <= 0.63) {
                  finalCapturedRef.current = true;
                  setCapturingFinal(true);
                  const photoBase64 = captureVideoFrameBase64(video, 640);
                  const descriptor = Array.from(fullDetect.descriptor);

                  await onVerified({
                    challengeNonce: nonce!,
                    completedChallenges: [...completedRef.current],
                    descriptor,
                    photoBase64,
                  });
                  return;
                }
              }
            }
          }
        } catch {
          // Lanjut ke frame berikutnya
        }
      }

      if (active && !finalCapturedRef.current) {
        timer = window.setTimeout(() => void detectLoop(), 140);
      }
    }

    void detectLoop();
    return () => {
      active = false;
      if (timer) window.clearTimeout(timer);
    };
  }, [modelsReady, cameraError, nonce, challenges, onVerified]);

  const activeChallenge = challenges[completed.length];

  return (
    <div className="space-y-3">
      {/* Camera Viewport */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 aspect-[3/4] sm:aspect-[4/3]">
        {cameraError ? (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center text-white">
            <Camera className="mb-2 h-8 w-8 text-red-400" />
            <p className="text-sm">{cameraError}</p>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              className="h-full w-full object-cover"
              style={{ transform: "scaleX(-1)" }}
            />

            <svg
              viewBox="0 0 300 400"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <defs>
                <mask id="oval-mask-liveness">
                  <rect width="300" height="400" fill="white" />
                  <ellipse cx="150" cy="185" rx="92" ry="125" fill="black" />
                </mask>
              </defs>
              <rect
                width="300"
                height="400"
                fill="rgba(2, 6, 23, 0.52)"
                mask="url(#oval-mask-liveness)"
              />
              <ellipse
                cx="150"
                cy="185"
                rx="92"
                ry="125"
                fill="none"
                stroke={completed.length === challenges.length && nonce ? "#10b981" : "#38bdf8"}
                strokeWidth="4"
              />
            </svg>

            {nonce && (
              <div className="absolute left-3 right-3 top-3 flex items-center justify-between">
                <Badge variant="info">
                  <Timer className="h-3 w-3" />
                  {secondsLeft}d
                </Badge>
                <Badge variant="success">
                  Langkah {Math.min(completed.length + 1, challenges.length)}/{challenges.length}
                </Badge>
              </div>
            )}

            <div className="absolute bottom-3 left-3 right-3 rounded-xl bg-slate-950/85 px-3.5 py-2.5 text-center text-white backdrop-blur-xs">
              {activeChallenge && (
                <div className="mb-1 flex items-center justify-center gap-1.5 text-xs font-bold text-amber-300">
                  {activeChallenge === "BLINK_TWICE" ? (
                    <Eye className="h-4 w-4" />
                  ) : (
                    <MoveHorizontal className="h-4 w-4" />
                  )}
                  <span>
                    {CHALLENGE_LABELS[activeChallenge]}
                    {activeChallenge === "BLINK_TWICE" ? ` (${blinkCount}/2)` : ""}
                  </span>
                </div>
              )}
              <p className="text-xs text-slate-100">
                {capturingFinal || submitting
                  ? "Memverifikasi wajah & lokasi di server..."
                  : statusMessage}
              </p>
            </div>
          </>
        )}
      </div>

      {/* Checklist Tantangan */}
      {challenges.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {challenges.map((c) => {
            const isDone = completed.includes(c);
            return (
              <div
                key={c}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
                  isDone
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-slate-200 bg-white text-slate-600"
                }`}
              >
                <CheckCircle2
                  className={`h-4 w-4 shrink-0 ${isDone ? "text-emerald-600" : "text-slate-300"}`}
                />
                <span className="font-medium">{CHALLENGE_LABELS[c]}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Action Button */}
      {!nonce ? (
        <Button
          type="button"
          size="lg"
          className="w-full"
          disabled={!modelsReady || Boolean(cameraError) || disabled || submitting}
          onClick={() => void startChallenge()}
        >
          <Camera className="h-4 w-4" />
          {!modelsReady
            ? "Memuat AI Pengenalan Wajah..."
            : actionType === "CLOCK_IN"
              ? "Mulai Verifikasi Wajah & Absen Masuk"
              : "Mulai Verifikasi Wajah & Absen Pulang"}
        </Button>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full"
          disabled={capturingFinal || submitting}
          onClick={() => void startChallenge()}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Minta Tantangan Baru
        </Button>
      )}
    </div>
  );
}
