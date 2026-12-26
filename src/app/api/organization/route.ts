import { z } from "zod";
import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { requirePermission } from "@/lib/auth";
import {
  getOrganizationOverview,
  upsertOrganization,
} from "@/services/organization.service";

const orgSchema = z.object({
  login: z.string().min(1).max(100),
  name: z.string().max(150).optional(),
  installationId: z.string().max(64).optional(),
  orgToken: z.string().max(500).optional(),
});

export async function GET() {
  try {
    const actor = await requirePermission("organization:read");
    const data = await getOrganizationOverview(actor);
    return ok(data);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requirePermission("organization:write");
    const body = await req.json();
    const input = orgSchema.parse(body);
    const org = await upsertOrganization(actor, input);
    return ok(org);
  } catch (err) {
    return handleApiError(err);
  }
}
