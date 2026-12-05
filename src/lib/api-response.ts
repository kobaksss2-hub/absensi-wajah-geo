import { NextResponse } from "next/server";
import { ZodError } from "zod";
import type { ApiError, ApiSuccess } from "@/types";

export function ok<T>(data: T, message?: string, status = 200) {
  const body: ApiSuccess<T> = { success: true, data, ...(message ? { message } : {}) };
  return NextResponse.json(body, { status });
}

export function fail(code: string, message: string, status = 400, details?: unknown) {
  const body: ApiError = {
    success: false,
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
    },
  };
  return NextResponse.json(body, { status });
}

export function handleApiError(err: unknown) {
  if (err instanceof ZodError) {
    const firstIssue = err.issues[0];
    return fail(
      "VALIDATION_ERROR",
      firstIssue?.message ?? "Data yang dikirim tidak valid.",
      400,
      err.issues.map((i) => ({ path: i.path.join("."), message: i.message }))
    );
  }

  if (err instanceof Error) {
    console.error("[API_ERROR]", err);
    return fail("INTERNAL_ERROR", err.message || "Terjadi kesalahan pada server.", 500);
  }

  console.error("[API_ERROR_UNKNOWN]", err);
  return fail("INTERNAL_ERROR", "Terjadi kesalahan tak terduga pada server.", 500);
}
