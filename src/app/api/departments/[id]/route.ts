import { z } from "zod";
import { NextRequest } from "next/server";
import { AccountStatus } from "@prisma/client";
import { handleApiError, ok } from "@/lib/api-response";
import { requirePermission } from "@/lib/auth";
import {
  getDepartmentById,
  updateDepartment,
} from "@/services/department.service";

const updateSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  code: z.string().min(2).max(16).optional(),
  hodId: z.string().nullable().optional(),
  status: z.nativeEnum(AccountStatus).optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission("departments:read");
    const { id } = await context.params;
    const dept = await getDepartmentById(actor, id);
    return ok(dept);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requirePermission("departments:write");
    const { id } = await context.params;
    const body = await req.json();
    const input = updateSchema.parse(body);
    const updated = await updateDepartment(actor, id, input);
    return ok(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
