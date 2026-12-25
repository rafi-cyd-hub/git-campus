import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { getLoginHistoryForUser } from "@/services/auth.service";

export async function GET(req: NextRequest) {
  try {
    const actor = await requireAuth();
    const targetUserId =
      req.nextUrl.searchParams.get("userId") ?? actor.id;
    const data = await getLoginHistoryForUser(actor, targetUserId);
    return ok(data);
  } catch (err) {
    return handleApiError(err);
  }
}
