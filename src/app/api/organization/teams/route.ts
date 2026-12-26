import { z } from "zod";
import { NextRequest } from "next/server";
import { created, handleApiError } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { createDepartmentGitHubTeam } from "@/services/organization.service";

const schema = z.object({
  organizationId: z.string().min(1),
  departmentId: z.string().nullable().optional(),
  name: z.string().min(2).max(100),
  description: z.string().max(300).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth();
    const body = await req.json();
    const input = schema.parse(body);
    const team = await createDepartmentGitHubTeam(actor, input);
    return created(team);
  } catch (err) {
    return handleApiError(err);
  }
}
