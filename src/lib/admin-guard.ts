import { NextRequest } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { fail } from "@/lib/api-response";

export async function requireAdmin(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return {
      session: null,
      errorResponse: fail("UNAUTHORIZED", "Silakan login terlebih dahulu.", 401),
    };
  }
  if (session.role !== "ADMIN") {
    return {
      session: null,
      errorResponse: fail("FORBIDDEN", "Akses ditolak. Khusus Administrator.", 403),
    };
  }
  return { session, errorResponse: null };
}
