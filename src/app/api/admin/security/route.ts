import { handleApiError, ok } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { getSecurityOverview } from "@/services/organization.service";

export async function GET() {
  try {
    const actor = await requireAuth();
    const data = await getSecurityOverview(actor);
    return ok(data);
  } catch (err) {
    return handleApiError(err);
  }
}
