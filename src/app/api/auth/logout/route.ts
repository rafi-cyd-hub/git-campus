import { NextResponse } from "next/server";
import { getSessionCookieToken, SESSION_COOKIE_NAME } from "@/lib/auth";
import { logoutSession } from "@/services/auth.service";
import { handleApiError } from "@/lib/api-response";

export async function POST() {
  try {
    const token = await getSessionCookieToken();
    await logoutSession(token);

    const response = NextResponse.json({ success: true });
    response.cookies.delete(SESSION_COOKIE_NAME);
    response.cookies.delete("authjs.session-token");
    response.cookies.delete("__Secure-authjs.session-token");
    return response;
  } catch (err) {
    return handleApiError(err);
  }
}
