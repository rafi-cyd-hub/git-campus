import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import {
  handleGitHubOAuthCallback,
  verifyGitHubOAuthState,
} from "@/services/github.service";
import { enqueueSyncJob, JOB_QUEUES } from "@/jobs/queue";
import { getEnv } from "@/lib/env";

export async function GET(req: NextRequest) {
  const appUrl = getEnv().APP_URL.replace(/\/$/, "");
  try {
    const actor = await requirePermission("github:connect_own");
    const code = req.nextUrl.searchParams.get("code");
    const state = req.nextUrl.searchParams.get("state");
    const cookieState = req.cookies.get("campusgit_gh_state")?.value;

    if (!code || !state || !cookieState || state !== cookieState) {
      return NextResponse.redirect(
        `${appUrl}/dashboard/student?github_error=invalid_state`
      );
    }

    if (!verifyGitHubOAuthState(state, actor.id)) {
      return NextResponse.redirect(
        `${appUrl}/dashboard/student?github_error=state_mismatch`
      );
    }

    const account = await handleGitHubOAuthCallback({
      studentUserId: actor.id,
      code,
    });

    await enqueueSyncJob({
      jobType: JOB_QUEUES.SYNC_GITHUB_ACCOUNT,
      targetId: account.id,
      payload: { githubAccountId: account.id },
    });

    const response = NextResponse.redirect(
      `${appUrl}/dashboard/student?github_connected=true`
    );
    response.cookies.delete("campusgit_gh_state");
    return response;
  } catch {
    return NextResponse.redirect(
      `${appUrl}/dashboard/student?github_error=oauth_failed`
    );
  }
}
