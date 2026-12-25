import { handleApiError, ok } from "@/lib/api-response";
import { requirePermission } from "@/lib/auth";
import { disconnectGitHubAccount } from "@/services/github.service";

export async function POST() {
  try {
    const actor = await requirePermission("github:connect_own");
    const updated = await disconnectGitHubAccount(actor);
    return ok({ status: updated.status });
  } catch (err) {
    return handleApiError(err);
  }
}
