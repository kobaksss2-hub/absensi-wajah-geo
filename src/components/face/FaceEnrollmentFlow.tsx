"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, RefreshCw, Sun, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  captureVideoFrameBase64,
  checkOvalFraming,
  computeHeadYawRatio,
  estimateVideoBrightness,
  loadFaceApiModels,
} from "@/lib/face-client";

type SampleAngle = "front" | "left" | "right";

interface CapturedSample {
  descriptor: number[];
  imageBase64: string;
}

const STEPS: Array<{
  key: SampleAngle;
  title: string;
  instruction: string;
}> = [
  {
    key: "front",
    title: "1. Hadap Lurus",
    instruction: "Tatap lurus ke kamera dengan wajah berada di dalam bingkai oval.",
  },
  {
    key: "left",
    title: "2. Toleh Kiri",
    instruction: "Tolehkan wajah sedikit ke kiri layar hingga indikator berubah hijau.",
  },
  {
    key: "right",
    title: "3. Toleh Kanan",
    instruction: "Tolehkan wajah sedikit ke kanan layar hingga indikator berubah hijau.",
  },
];

export function FaceEnrollmentFlow({ onSuccess }: { onSuccess: (status: string) => void }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scratchCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [modelsReady, setModelsReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [samples, setSamples] = useState<Partial<Record<SampleAngle, CapturedSample>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [capturing, setCapturing] = useState(false);

  const [statusGuide, setStatusGuide] = useState<{
    framingOk: boolean;
    lightingOk: boolean;
    angleOk: boolean;
    message: string;
    brightness: number;
  }>({
    framingOk: false,
    lightingOk: true,
    angleOk: false,
    message: "Memuat model deteksi wajah...",
    brightness: 128,
  });

  const currentStep = STEPS[activeStepIdx];
  const allCaptured = Boolean(samples.front && samples.left && samples.right);

  useEffect(() => {
    let cancelled = false;
    scratchCanvasRef.current = document.createElement("canvas");

    async function initCameraAndModels() {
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
              ? `Tidak dapat mengakses kamera: ${err.message}`
              : "Izin kamera ditolak."
          );
        }
      }
    }

    void initCameraAndModels();

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!modelsReady || cameraError || allCaptured) return;

    let timer: number | null = null;
    let active = true;

    async function tick() {
      if (!active) return;
      const video = videoRef.current;
      const scratch = scratchCanvasRef.current;

      if (video && scratch && video.readyState >= 2) {
        try {
          const faceapi = await loadFaceApiModels();
          const brightness = estimateVideoBrightness(video, scratch);
          const lightingOk = brightness >= 45 && brightness <= 235;

          const detection = await faceapi
            .detectSingleFace(
              video,
              new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.45 })
            )
            .withFaceLandmarks();

          if (!detection) {
            setStatusGuide({
              framingOk: false,
              lightingOk,
              angleOk: false,
              brightness: Math.round(brightness),
              message: !lightingOk
                ? brightness < 45
                  ? "Pencahayaan terlalu gelap, cari tempat lebih terang"
                  : "Cahaya terlalu silau dari belakang"
                : "Wajah tidak terdeteksi di dalam bingkai",
            });
          } else {
            const framing = checkOvalFraming(
              detection.detection.box,
              video.videoWidth,
              video.videoHeight
            );
            const yaw = computeHeadYawRatio(detection.landmarks.positions);
            const stepKey = STEPS[activeStepIdx].key;

            let angleOk = false;
            let angleMsg = "";
            if (stepKey === "front") {
              angleOk = yaw >= 0.39 && yaw <= 0.61;
              angleMsg = angleOk ? "Siap diambil! Tekan tombol Ambil Sampel" : "Hadapkan wajah lurus ke kamera";
            } else if (stepKey === "left") {
              angleOk = yaw >= 0.56;
              angleMsg = angleOk ? "Sudut kiri pas! Tekan Ambil Sampel" : "Tolehkan wajah sedikit ke kiri";
            } else {
              angleOk = yaw <= 0.44;
              angleMsg = angleOk ? "Sudut kanan pas! Tekan Ambil Sampel" : "Tolehkan wajah sedikit ke kanan";
            }

            const message = !lightingOk
              ? brightness < 45
                ? "Pencahayaan terlalu gelap"
                : "Pencahayaan terlalu terang"
              : !framing.ok
                ? framing.message
                : angleMsg;

            setStatusGuide({
              framingOk: framing.ok,
              lightingOk,
              angleOk,
              brightness: Math.round(brightness),
              message,
            });
          }
        } catch {
          // Abaikan error frame tunggal
        }
      }

      if (active) {
        timer = window.setTimeout(() => void tick(), 220);
      }
    }

    void tick();
    return () => {
      active = false;
      if (timer) window.clearTimeout(timer);
    };
  }, [modelsReady, cameraError, activeStepIdx, allCaptured]);

  async function handleCaptureSample() {
    const video = videoRef.current;
    if (!video || !modelsReady) return;

    setCapturing(true);
    try {
      const faceapi = await loadFaceApiModels();
      const detection = await faceapi
        .detectSingleFace(
          video,
          new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.45 })
        )
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection) {
        toast.error("Wajah tidak terdeteksi. Pastikan posisi wajah jelas di bingkai oval.");
        return;
      }

      const imageBase64 = captureVideoFrameBase64(video, 640);
      const descriptor = Array.from(detection.descriptor);
      const stepKey = currentStep.key;

      const updated = {
        ...samples,
        [stepKey]: { descriptor, imageBase64 },
      };
      setSamples(updated);
      toast.success(`Sampel "${currentStep.title}" berhasil diambil!`);

      const nextMissingIdx = STEPS.findIndex((s) => !updated[s.key]);
      if (nextMissingIdx !== -1) {
        setActiveStepIdx(nextMissingIdx);
      }
    } catch {
      toast.error("Gagal mengekstrak fitur wajah. Silakan ulangi.");
    } finally {
      setCapturing(false);
    }
  }

  async function handleSubmitEnrollment() {
    if (!samples.front || !samples.left || !samples.right) {
      toast.error("Lengkapi ketiga sampel sudut wajah terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/employee/enroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          front: samples.front,
          left: samples.left,
          right: samples.right,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.error?.message ?? "Gagal mengirim registrasi wajah.");
        return;
      }

      streamRef.current?.getTracks().forEach((t) => t.stop());
      toast.success(json.message ?? "Registrasi wajah berhasil!");
      onSuccess(json.data.faceStatus);
    } catch {
      toast.error("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  const readyToCapture =
    modelsReady && statusGuide.framingOk && statusGuide.lightingOk && statusGuide.angleOk;

  return (
    <div className="space-y-4">
      {/* Progress 3 Sudut */}
      <div className="grid grid-cols-3 gap-2">
        {STEPS.map((s, idx) => {
          const done = Boolean(samples[s.key]);
          const active = !allCaptured && idx === activeStepIdx;
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => setActiveStepIdx(idx)}
              className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                done
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                  : active
                    ? "border-sky-500 bg-sky-50 text-sky-900"
                    : "border-slate-200 bg-white text-slate-500"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold">{s.title}</span>
                {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
              </div>
            </button>
          );
        })}
      </div>

      {!allCaptured ? (
        <>
          <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 aspect-[3/4] sm:aspect-[4/3]">
            {cameraError ? (
              <div className="flex h-full flex-col items-center justify-center p-6 text-center text-white">
                <Camera className="mb-2 h-8 w-8 text-red-400" />
                <p className="text-sm font-medium">{cameraError}</p>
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

                {/* SVG Oval Guide */}
                <svg
                  viewBox="0 0 300 400"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                >
                  <defs>
                    <mask id="oval-mask-enroll">
                      <rect width="300" height="400" fill="white" />
                      <ellipse cx="150" cy="185" rx="92" ry="125" fill="black" />
                    </mask>
                  </defs>
                  <rect
                    width="300"
                    height="400"
                    fill="rgba(2, 6, 23, 0.55)"
                    mask="url(#oval-mask-enroll)"
                  />
                  <ellipse
                    cx="150"
                    cy="185"
                    rx="92"
                    ry="125"
                    fill="none"
                    stroke={readyToCapture ? "#10b981" : "#f59e0b"}
                    strokeWidth="4"
                    strokeDasharray={readyToCapture ? "none" : "8 6"}
                  />
                </svg>

                {/* Status Indicators Overlay */}
                <div className="absolute left-3 right-3 top-3 flex items-center justify-between gap-2">
                  <Badge variant={statusGuide.lightingOk ? "success" : "danger"}>
                    <Sun className="h-3 w-3" />
                    Cahaya {statusGuide.lightingOk ? "Cukup" : "Kurang"}
                  </Badge>
                  <Badge variant={statusGuide.framingOk ? "success" : "warning"}>
                    <UserCheck className="h-3 w-3" />
                    {statusGuide.framingOk ? "Posisi Pas" : "Sesuaikan"}
                  </Badge>
                </div>

                <div className="absolute bottom-3 left-3 right-3 rounded-xl bg-slate-950/80 px-3 py-2.5 text-center text-white backdrop-blur-xs">
                  <p className="text-xs font-semibold text-sky-300">{currentStep.title}</p>
                  <p className="mt-0.5 text-xs">{statusGuide.message}</p>
                </div>
              </>
            )}
          </div>

          <p className="text-center text-xs text-slate-500">{currentStep.instruction}</p>

          <Button
            type="button"
            size="lg"
            className="w-full"
            disabled={!modelsReady || Boolean(cameraError) || capturing}
            variant={readyToCapture ? "success" : "default"}
            onClick={() => void handleCaptureSample()}
          >
            <Camera className="h-4 w-4" />
            {capturing ? "Memproses Sampel..." : `Ambil Foto (${currentStep.title})`}
          </Button>
        </>
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-center">
            <p className="text-sm font-semibold text-emerald-900">
              3 Sampel Sudut Wajah Siap Dikirim!
            </p>
            <p className="mt-0.5 text-xs text-emerald-700">
              Periksa kejelasan foto di bawah sebelum menyimpan profil biometrik Anda.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {STEPS.map((s, idx) => {
              const sample = samples[s.key]!;
              return (
                <div key={s.key} className="space-y-1.5">
                  <div className="aspect-square overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={sample.imageBase64}
                      alt={s.title}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="w-full text-[11px]"
                    onClick={() => {
                      const next = { ...samples };
                      delete next[s.key];
                      setSamples(next);
                      setActiveStepIdx(idx);
                    }}
                  >
                    <RefreshCw className="h-3 w-3" />
                    Ulangi
                  </Button>
                </div>
              );
            })}
          </div>

          <Button
            type="button"
            size="lg"
            variant="success"
            className="w-full"
            disabled={submitting}
            onClick={() => void handleSubmitEnrollment()}
          >
            {submitting ? "Mengirim Data Biometrik..." : "Kirim Registrasi Wajah"}
          </Button>
        </div>
      )}
    </div>
  );
}
