import { z } from "zod";
import { NextRequest } from "next/server";
import { created, handleApiError, ok, forbidden } from "@/lib/api-response";
import { createInitialSuperAdmin, hasAnySuperAdmin } from "@/lib/seed-admin";

const setupSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().trim().min(3).max(120),
  password: z.string().min(8).max(128),
});

export async function GET() {
  try {
    const initialized = await hasAnySuperAdmin();
    return ok({ initialized });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const initialized = await hasAnySuperAdmin();
    if (initialized) {
      return forbidden("Initial Super Admin setup has already been completed.");
    }
    const body = await req.json();
    const input = setupSchema.parse(body);
    const admin = await createInitialSuperAdmin(input);
    return created({ admin });
  } catch (err) {
    return handleApiError(err);
  }
}
