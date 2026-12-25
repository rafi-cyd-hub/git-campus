import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getRequestClientInfo, SESSION_COOKIE_NAME } from "@/lib/auth";
import { loginWithPassword } from "@/services/auth.service";
import { getDashboardPathForRole } from "@/lib/rbac";

const loginSchema = z.object({
  email: z.string().trim().min(3, "Enter a valid username or college email"),
  password: z.string().min(1, "Password is required"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.parse(body);
    const clientInfo = await getRequestClientInfo();

    const result = await loginWithPassword({
      email: parsed.email,
      password: parsed.password,
      ipAddress: clientInfo.ipAddress,
      userAgent: clientInfo.userAgent,
    });

    const response = NextResponse.json({
      success: true,
      data: {
        user: result.user,
        redirectTo: getDashboardPathForRole(result.user.role),
      },
    });

    response.cookies.set(SESSION_COOKIE_NAME, result.sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      expires: result.expires,
    });

    return response;
  } catch (err) {
    return handleApiError(err);
  }
}
