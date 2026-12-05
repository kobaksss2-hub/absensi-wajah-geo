import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: "GeoFace Attend — Sistem Absensi Wajah & GPS Geofencing",
  description:
    "Sistem absensi karyawan modern dengan pengenalan wajah, liveness detection, dan GPS geofencing anti-fake GPS.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className="h-full antialiased">
      <body className="min-h-full bg-slate-50 text-slate-900">
        {children}
        <Toaster position="top-center" richColors closeButton duration={4000} />
      </body>
    </html>
  );
}
