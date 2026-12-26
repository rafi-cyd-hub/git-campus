import { z } from "zod";
import { NextRequest } from "next/server";
import { AcademicYear, ProjectStatus } from "@prisma/client";
import { created, handleApiError, ok } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { createProject, listProjects } from "@/services/project.service";

const createProjectSchema = z.object({
  title: z.string().min(2).max(160),
  code: z.string().min(2).max(32),
  description: z.string().max(1000).optional(),
  departmentId: z.string().optional(),
  academicYear: z.nativeEnum(AcademicYear).optional(),
  batch: z.string().max(32).optional(),
  section: z.string().max(16).optional(),
  readmeSummary: z.string().max(2000).optional(),
  techStackSummary: z.string().max(500).optional(),
  facultyIds: z.array(z.string()).optional(),
  studentIds: z.array(z.string()).optional(),
  repositoryIds: z.array(z.string()).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const actor = await requireAuth();
    const sp = req.nextUrl.searchParams;
    const data = await listProjects(actor, {
      search: sp.get("search") ?? undefined,
      departmentId: sp.get("departmentId") ?? undefined,
      status: (sp.get("status") as ProjectStatus) || undefined,
      academicYear: (sp.get("academicYear") as AcademicYear) || undefined,
      page: Number(sp.get("page") ?? 1),
      pageSize: Number(sp.get("pageSize") ?? 20),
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
    const input = createProjectSchema.parse(body);
    const project = await createProject(actor, input);
    return created(project);
  } catch (err) {
    return handleApiError(err);
  }
}
