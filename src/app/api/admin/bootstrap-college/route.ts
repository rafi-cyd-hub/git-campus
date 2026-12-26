import { z } from "zod";
import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { requirePermission } from "@/lib/auth";
import { provisionCollegeAccounts } from "@/services/bootstrap.service";

const schema = z.object({
  defaultPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
});

export async function POST(req: NextRequest) {
  try {
    const actor = await requirePermission("users:write_all");
    const body = await req.json();
    const { defaultPassword } = schema.parse(body);
    const result = await provisionCollegeAccounts(actor, defaultPassword);
    return ok(result);
  } catch (err) {
    return handleApiError(err);
  }
}
