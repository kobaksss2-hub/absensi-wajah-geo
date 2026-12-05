import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const UPLOADS_ROOT = path.resolve(process.cwd(), "storage", "uploads");
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export type UploadFolder = "enrollments" | "attendance" | "leaves";

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function saveBase64Image(
  folder: UploadFolder,
  prefix: string,
  dataUrl: string
): string {
  const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\r\n]+)$/);
  if (!match) {
    throw new Error("Format gambar tidak valid. Gunakan JPEG, PNG, atau WebP.");
  }

  const mime = match[1];
  const base64Data = match[2].replace(/[\r\n\s]/g, "");
  const buffer = Buffer.from(base64Data, "base64");

  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
    throw new Error("Ukuran gambar harus antara 1 byte hingga 5 MB.");
  }

  const ext = MIME_TO_EXT[mime] ?? "jpg";
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24) || "img";
  const filename = `${safePrefix}-${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;

  const targetDir = path.join(UPLOADS_ROOT, folder);
  fs.mkdirSync(targetDir, { recursive: true });
  const targetPath = path.join(targetDir, filename);
  fs.writeFileSync(targetPath, buffer);

  return `/api/files/${folder}/${filename}`;
}

export function resolveSafeUploadPath(segments: string[]): {
  fullPath: string;
  contentType: string;
} | null {
  if (segments.length === 0 || segments.some((s) => !s || s === "." || s === ".." || s.includes("\\"))) {
    return null;
  }

  const candidate = path.resolve(UPLOADS_ROOT, ...segments);
  if (!candidate.startsWith(UPLOADS_ROOT + path.sep)) {
    return null;
  }

  if (!fs.existsSync(candidate) || !fs.statSync(candidate).isFile()) {
    return null;
  }

  const ext = path.extname(candidate).toLowerCase();
  const contentType =
    ext === ".png"
      ? "image/png"
      : ext === ".webp"
        ? "image/webp"
        : ext === ".svg"
          ? "image/svg+xml"
          : "image/jpeg";

  return { fullPath: candidate, contentType };
}
