import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-guard";
import { handleApiError, ok } from "@/lib/api-response";
import { getSystemSettings } from "@/lib/settings";
import { settingsUpdateSchema } from "@/lib/validators";

export async function GET(req: NextRequest) {
  try {
    const { errorResponse } = await requireAdmin(req);
    if (errorResponse) return errorResponse;

    const settings = await getSystemSettings();
    return ok({ settings });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { errorResponse } = await requireAdmin(req);
    if (errorResponse) return errorResponse;

    const body = await req.json();
    const parsed = settingsUpdateSchema.parse(body);

    const entries = Object.entries(parsed).filter(([, val]) => val !== undefined);
    await prisma.$transaction(
      entries.map(([key, val]) =>
        prisma.systemSetting.upsert({
          where: { key },
          update: { value: String(val) },
          create: { key, value: String(val) },
        })
      )
    );

    const settings = await getSystemSettings();
    return ok({ settings }, "Pengaturan sistem berhasil disimpan.");
  } catch (err) {
    return handleApiError(err);
  }
}
