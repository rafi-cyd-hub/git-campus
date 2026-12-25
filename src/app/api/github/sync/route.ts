import { NextRequest } from "next/server";
import { Role } from "@prisma/client";
import { ApiError, handleApiError, ok } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { enqueueSyncJob, JOB_QUEUES } from "@/jobs/queue";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth();
    const body = (await req.json().catch(() => ({}))) as {
      githubAccountId?: string;
    };

    let accountId = body.githubAccountId;
    if (actor.role === Role.STUDENT) {
      const student = await prisma.studentProfile.findUnique({
        where: { userId: actor.id },
        include: { githubAccount: true },
      });
      if (!student?.githubAccount) {
        throw new ApiError(404, "No connected GitHub account found");
      }
      accountId = student.githubAccount.id;
    } else if (!accountId) {
      throw new ApiError(400, "githubAccountId is required");
    }

    const job = await enqueueSyncJob({
      jobType: JOB_QUEUES.SYNC_GITHUB_ACCOUNT,
      targetId: accountId,
      payload: { githubAccountId: accountId, triggeredBy: actor.id },
    });

    return ok({ queued: true, syncJob: job });
  } catch (err) {
    return handleApiError(err);
  }
}
