import fs from "node:fs";
import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resolveSafeUploadPath } from "@/lib/storage";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { path: segments } = await context.params;
  const resolved = resolveSafeUploadPath(segments);
  if (!resolved) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Non-admin hanya boleh mengakses foto miliknya sendiri
  if (session.role !== "ADMIN") {
    const requestedUrl = `/api/files/${segments.join("/")}`;
    const [ownsAttendance, ownsEnrollment, ownsLeave] = await Promise.all([
      prisma.attendanceLog.findFirst({
        where: {
          userId: session.sub,
          OR: [{ clockInPhotoUrl: requestedUrl }, { clockOutPhotoUrl: requestedUrl }],
        },
        select: { id: true },
      }),
      prisma.faceProfile.findFirst({
        where: {
          userId: session.sub,
          OR: [
            { sampleFrontUrl: requestedUrl },
            { sampleLeftUrl: requestedUrl },
            { sampleRightUrl: requestedUrl },
          ],
        },
        select: { id: true },
      }),
      prisma.leaveRequest.findFirst({
        where: { userId: session.sub, attachmentUrl: requestedUrl },
        select: { id: true },
      }),
    ]);

    if (!ownsAttendance && !ownsEnrollment && !ownsLeave) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const fileBuffer = fs.readFileSync(resolved.fullPath);
  return new NextResponse(fileBuffer, {
    status: 200,
    headers: {
      "Content-Type": resolved.contentType,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
