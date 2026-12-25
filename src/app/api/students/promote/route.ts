import { z } from "zod";
import { NextRequest } from "next/server";
import { AcademicYear } from "@prisma/client";
import { handleApiError, ok } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { promoteStudents } from "@/services/user.service";

const promoteSchema = z.object({
  studentProfileIds: z.array(z.string().min(1)).min(1).max(200),
  toYear: z.nativeEnum(AcademicYear),
  notes: z.string().max(300).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth();
    const body = await req.json();
    const parsed = promoteSchema.parse(body);
    const updated = await promoteStudents(actor, parsed);
    return ok({ promotedCount: updated.length, students: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
