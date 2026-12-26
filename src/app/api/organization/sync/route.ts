import { z } from "zod";
import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { requirePermission } from "@/lib/auth";
import { syncOrganizationFromGitHub } from "@/services/organization.service";

const schema = z.object({
  organizationId: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const actor = await requirePermission("organization:write");
    const body = await req.json();
    const { organizationId } = schema.parse(body);
    const updated = await syncOrganizationFromGitHub(actor, organizationId);
    return ok(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
