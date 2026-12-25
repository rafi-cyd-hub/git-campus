import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { endAssignment } from "@/services/assignment.service";

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuth();
    const { id } = await context.params;
    const reason = req.nextUrl.searchParams.get("reason") ?? undefined;
    const updated = await endAssignment(actor, id, reason);
    return ok(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
