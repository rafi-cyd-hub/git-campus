import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { getRepositoryDetails } from "@/services/repository.service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuth();
    const { id } = await context.params;
    const repo = await getRepositoryDetails(actor, id);
    return ok(repo);
  } catch (err) {
    return handleApiError(err);
  }
}
