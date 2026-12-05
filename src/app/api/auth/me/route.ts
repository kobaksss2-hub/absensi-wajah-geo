import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { fail, handleApiError, ok } from "@/lib/api-response";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return fail("UNAUTHORIZED", "Sesi tidak ditemukan. Silakan login kembali.", 401);
    }

    const user = await prisma.user.findUnique({
      where: { id: session.sub },
      select: {
        id: true,
        employeeCode: true,
        name: true,
        email: true,
        role: true,
        department: true,
        position: true,
        phone: true,
        isActive: true,
        faceStatus: true,
        faceRejectionReason: true,
        faceEnrolledAt: true,
        faceApprovedAt: true,
        office: true,
        shift: true,
      },
    });

    if (!user || !user.isActive) {
      return fail("UNAUTHORIZED", "Akun tidak aktif atau tidak ditemukan.", 401);
    }

    return ok({ user });
  } catch (err) {
    return handleApiError(err);
  }
}
