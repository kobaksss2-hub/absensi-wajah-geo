import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      success: true,
      data: { status: "ok", timestamp: new Date().toISOString() },
    });
  } catch (err) {
    console.error("Healthcheck failed:", err);
    return NextResponse.json(
      { success: false, error: { code: "DB_ERROR", message: "Database unreachable" } },
      { status: 500 }
    );
  }
}
