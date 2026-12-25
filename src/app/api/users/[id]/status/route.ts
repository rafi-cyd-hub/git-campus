import { z } from "zod";
import { NextRequest } from "next/server";
import { AccountStatus } from "@prisma/client";
import { handleApiError, ok } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { updateUserStatus } from "@/services/user.service";

const statusSchema = z.object({
  status: z.nativeEnum(AccountStatus),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuth();
    const { id } = await context.params;
    const body = await req.json();
    const { status } = statusSchema.parse(body);
    const updated = await updateUserStatus(actor, id, status);
    return ok(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
