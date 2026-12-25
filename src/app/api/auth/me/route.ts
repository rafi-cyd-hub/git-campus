import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { getCurrentUser, requireAuth } from "@/lib/auth";
import { getLoginHistoryForUser } from "@/services/auth.service";

export async function GET(req: NextRequest) {
  try {
    const actor = await getCurrentUser();
    if (!actor) {
      return ok({ user: null });
    }
    const includeHistory = req.nextUrl.searchParams.get("history") === "true";
    if (!includeHistory) {
      return ok({ user: actor });
    }
    const authed = await requireAuth();
    const history = await getLoginHistoryForUser(authed, authed.id);
    return ok({ user: actor, loginHistory: history });
  } catch (err) {
    return handleApiError(err);
  }
}
