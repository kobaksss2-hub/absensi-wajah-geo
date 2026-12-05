import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { challengeRequestSchema } from "@/lib/validators";
import type { LivenessChallengeType } from "@/types";

const CHALLENGE_POOL: LivenessChallengeType[] = [
  "BLINK_TWICE",
  "TURN_LEFT",
  "TURN_RIGHT",
];

function pickChallenges(): LivenessChallengeType[] {
  // Selalu sertakan kedip mata atau toleh kepala secara acak (2 langkah)
  const turnOptions: LivenessChallengeType[] = ["TURN_LEFT", "TURN_RIGHT"];
  const randomTurn = turnOptions[crypto.randomInt(0, turnOptions.length)];
  const blinkFirst = crypto.randomInt(0, 2) === 0;
  return blinkFirst ? ["BLINK_TWICE", randomTurn] : [randomTurn, "BLINK_TWICE"];
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return fail("UNAUTHORIZED", "Silakan login terlebih dahulu.", 401);
    }

    const body = await req.json();
    const { actionType } = challengeRequestSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { id: session.sub },
      select: { id: true, isActive: true, faceStatus: true },
    });

    if (!user || !user.isActive) {
      return fail("UNAUTHORIZED", "Akun tidak aktif.", 401);
    }

    if (user.faceStatus !== "APPROVED") {
      return fail(
        "FACE_NOT_APPROVED",
        user.faceStatus === "PENDING"
          ? "Registrasi wajah Anda masih menunggu persetujuan Admin."
          : "Silakan lakukan registrasi wajah terlebih dahulu sebelum absen.",
        403
      );
    }

    const challenges = pickChallenges();
    const nonce = crypto.randomBytes(20).toString("hex");
    const expiresAt = new Date(Date.now() + 90_000); // Berlaku 90 detik

    // Bersihkan challenge kadaluarsa milik user ini
    await prisma.livenessChallenge.deleteMany({
      where: {
        userId: user.id,
        expiresAt: { lt: new Date() },
      },
    });

    await prisma.livenessChallenge.create({
      data: {
        userId: user.id,
        nonce,
        actionType,
        challengesJson: JSON.stringify(challenges),
        expiresAt,
      },
    });

    // Pastikan CHALLENGE_POOL direferensikan agar tipe tetap konsisten
    if (challenges.some((c) => !CHALLENGE_POOL.includes(c))) {
      return fail("CHALLENGE_ERROR", "Gagal membuat tantangan keaktifan.", 500);
    }

    return ok({
      nonce,
      challenges,
      expiresAt: expiresAt.toISOString(),
      ttlSeconds: 90,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
