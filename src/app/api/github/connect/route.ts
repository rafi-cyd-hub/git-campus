import { NextResponse } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { requirePermission } from "@/lib/auth";
import { buildGitHubOAuthUrl } from "@/services/github.service";

export async function GET() {
  try {
    const actor = await requirePermission("github:connect_own");
    const { url, state } = buildGitHubOAuthUrl(actor.id);
    const response = ok({ url });
    response.cookies.set("campusgit_gh_state", state, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 600,
    });
    return response;
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST() {
  try {
    const actor = await requirePermission("github:connect_own");
    const { url, state } = buildGitHubOAuthUrl(actor.id);
    const response = NextResponse.json({ success: true, data: { url } });
    response.cookies.set("campusgit_gh_state", state, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 600,
    });
    return response;
  } catch (err) {
    return handleApiError(err);
  }
}
