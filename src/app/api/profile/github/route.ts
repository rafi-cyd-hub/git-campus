import { z } from "zod";
import { NextRequest } from "next/server";
import { Role } from "@prisma/client";
import { ApiError, handleApiError, ok } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";

const schema = z.object({
  githubUsername: z.string().trim().min(1).max(100),
});

export async function PATCH(req: NextRequest) {
  try {
    const actor = await requireAuth();
    if (actor.role !== Role.FACULTY) {
      throw new ApiError(403, "Only Faculty profiles can link faculty GitHub username");
    }
    const body = await req.json();
    const { githubUsername } = schema.parse(body);
    const updated = await prisma.facultyProfile.update({
      where: { userId: actor.id },
      data: {
        githubUsername,
        githubProfileUrl: `https://github.com/${githubUsername}`,
      },
    });
    await recordAuditLog({
      actorId: actor.id,
      action: "FACULTY_GITHUB_LINKED",
      entityType: "FacultyProfile",
      entityId: updated.id,
      metadata: { githubUsername },
    });
    return ok(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
