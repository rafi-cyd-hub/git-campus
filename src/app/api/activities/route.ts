import { NextRequest } from "next/server";
import { ApiError, handleApiError, ok } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getStudentContributionCalendar } from "@/services/repository.service";

export async function GET(req: NextRequest) {
  try {
    const actor = await requireAuth();
    let studentProfileId = req.nextUrl.searchParams.get("studentId");

    if (!studentProfileId) {
      const own = await prisma.studentProfile.findUnique({
        where: { userId: actor.id },
        select: { id: true },
      });
      if (!own) {
        throw new ApiError(400, "studentId query parameter is required");
      }
      studentProfileId = own.id;
    }

    const calendar = await getStudentContributionCalendar(actor, studentProfileId);
    return ok(calendar);
  } catch (err) {
    return handleApiError(err);
  }
}
