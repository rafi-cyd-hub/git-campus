import { z } from "zod";
import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { setRepositoryArchived } from "@/services/repository.service";

const schema = z.object({
  isArchived: z.boolean(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuth();
    const { id } = await context.params;
    const body = await req.json();
    const { isArchived } = schema.parse(body);
    const updated = await setRepositoryArchived(actor, id, isArchived);
    return ok(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
