import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import {
  getRequestClientInfo,
  requireAuth,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { changeUserPassword } from "@/services/auth.service";

const schema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth();
    const body = await req.json();
    const parsed = schema.parse(body);
    const { ipAddress } = await getRequestClientInfo();

    const newSession = await changeUserPassword({
      userId: actor.id,
      currentPassword: parsed.currentPassword,
      newPassword: parsed.newPassword,
      ipAddress,
    });

    const response = NextResponse.json({
      success: true,
      data: { message: "Password changed successfully." },
    });

    response.cookies.set(SESSION_COOKIE_NAME, newSession.sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      expires: newSession.expires,
    });

    return response;
  } catch (err) {
    return handleApiError(err);
  }
}
