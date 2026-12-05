import bcrypt from "bcryptjs";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getClientIp,
  getSessionCookieOptions,
  signSessionToken,
} from "@/lib/auth";
import { fail, handleApiError, ok } from "@/lib/api-response";
import { checkRateLimit } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validators";
import type { UserRole } from "@/types";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rate = checkRateLimit(`login:${ip}`, 15, 60_000);
    if (!rate.allowed) {
      return fail(
        "RATE_LIMITED",
        `Terlalu banyak percobaan login. Coba lagi dalam ${rate.retryAfterSeconds} detik.`,
        429
      );
    }

    const body = await req.json();
    const { email, password } = loginSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      include: { office: true, shift: true },
    });

    if (!user) {
      return fail("INVALID_CREDENTIALS", "Email atau password salah.", 401);
    }

    if (!user.isActive) {
      return fail(
        "ACCOUNT_DISABLED",
        "Akun Anda dinonaktifkan. Hubungi Administrator HR.",
        403
      );
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      return fail("INVALID_CREDENTIALS", "Email atau password salah.", 401);
    }

    const token = await signSessionToken({
      sub: user.id,
      email: user.email,
      role: user.role as UserRole,
      name: user.name,
      employeeCode: user.employeeCode,
    });

    const response = ok(
      {
        user: {
          id: user.id,
          employeeCode: user.employeeCode,
          name: user.name,
          email: user.email,
          role: user.role,
          department: user.department,
          position: user.position,
          faceStatus: user.faceStatus,
          office: user.office,
          shift: user.shift,
        },
      },
      "Login berhasil"
    );

    response.cookies.set({
      ...getSessionCookieOptions(req),
      value: token,
    });

    return response;
  } catch (err) {
    return handleApiError(err);
  }
}
