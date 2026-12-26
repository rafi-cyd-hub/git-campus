import { z } from "zod";
import { NextRequest } from "next/server";
import { ProjectStatus } from "@prisma/client";
import { handleApiError, ok } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { getProjectById, updateProject } from "@/services/project.service";

const updateSchema = z.object({
  title: z.string().min(2).max(160).optional(),
  description: z.string().max(1000).optional(),
  status: z.nativeEnum(ProjectStatus).optional(),
  readmeSummary: z.string().max(2000).optional(),
  techStackSummary: z.string().max(500).optional(),
  facultyIds: z.array(z.string()).optional(),
  studentIds: z.array(z.string()).optional(),
  repositoryIds: z.array(z.string()).optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuth();
    const { id } = await context.params;
    const project = await getProjectById(actor, id);
    return ok(project);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuth();
    const { id } = await context.params;
    const body = await req.json();
    const input = updateSchema.parse(body);
    const updated = await updateProject(actor, id, input);
    return ok(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
