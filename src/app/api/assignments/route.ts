import { z } from "zod";
import { NextRequest } from "next/server";
import { created, handleApiError, ok } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import {
  assignStudentToFaculty,
  listAssignments,
} from "@/services/assignment.service";

const assignSchema = z.object({
  facultyId: z.string().min(1),
  studentId: z.string().min(1),
  reassignReason: z.string().max(250).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const actor = await requireAuth();
    const sp = req.nextUrl.searchParams;
    const data = await listAssignments(actor, {
      facultyId: sp.get("facultyId") ?? undefined,
      studentId: sp.get("studentId") ?? undefined,
      departmentId: sp.get("departmentId") ?? undefined,
      activeOnly: sp.get("activeOnly") !== "false",
      page: Number(sp.get("page") ?? 1),
      pageSize: Number(sp.get("pageSize") ?? 25),
    });
    return ok(data);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth();
    const body = await req.json();
    const input = assignSchema.parse(body);
    const assignment = await assignStudentToFaculty(actor, input);
    return created(assignment);
  } catch (err) {
    return handleApiError(err);
  }
}
