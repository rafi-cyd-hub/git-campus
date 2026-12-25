import { NextResponse } from "next/server";
import { ZodError } from "zod";

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ success: true, data }, { status });
}

export function created<T>(data: T) {
  return NextResponse.json({ success: true, data }, { status: 201 });
}

export function badRequest(message: string, details?: unknown) {
  return NextResponse.json(
    { success: false, error: message, details },
    { status: 400 }
  );
}

export function unauthorized(message = "Authentication required") {
  return NextResponse.json({ success: false, error: message }, { status: 401 });
}

export function forbidden(message = "Insufficient permissions") {
  return NextResponse.json({ success: false, error: message }, { status: 403 });
}

export function notFound(message = "Resource not found") {
  return NextResponse.json({ success: false, error: message }, { status: 404 });
}

export function conflict(message: string) {
  return NextResponse.json({ success: false, error: message }, { status: 409 });
}

export function tooManyRequests(message = "Too many requests") {
  return NextResponse.json({ success: false, error: message }, { status: 429 });
}

export function serverError(message = "Internal server error") {
  return NextResponse.json({ success: false, error: message }, { status: 500 });
}

export function handleApiError(err: unknown) {
  if (err instanceof ZodError) {
    return badRequest("Validation failed", err.flatten());
  }
  if (err instanceof ApiError) {
    return NextResponse.json(
      { success: false, error: err.message, details: err.details },
      { status: err.status }
    );
  }
  const errName = (err as { name?: string })?.name;
  const errMsg = err instanceof Error ? err.message : "";
  if (
    errName === "PrismaClientInitializationError" ||
    errMsg.includes("Environment variable not found: DATABASE_URL") ||
    errMsg.includes("Can't reach database server")
  ) {
    return NextResponse.json(
      {
        success: false,
        error:
          "PostgreSQL database is not configured or unreachable. Create .env with DATABASE_URL, start PostgreSQL, and run `npx prisma migrate deploy`.",
      },
      { status: 503 }
    );
  }
  console.error("[CAMPUSGIT API Error]", err);
  return serverError();
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
}
