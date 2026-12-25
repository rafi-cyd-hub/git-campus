import { z } from "zod";
import { NextRequest } from "next/server";
import { AccountStatus } from "@prisma/client";
import { created, handleApiError, ok } from "@/lib/api-response";
import { requirePermission } from "@/lib/auth";
import { createDepartment, listDepartments } from "@/services/department.service";

const createSchema = z.object({
  name: z.string().min(2).max(120),
  code: z.string().min(2).max(16),
  hodId: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
  try {
    const actor = await requirePermission("departments:read");
    const sp = req.nextUrl.searchParams;
    const statusParam = sp.get("status");
    const data = await listDepartments(actor, {
      search: sp.get("search") ?? undefined,
      status: statusParam ? (statusParam as AccountStatus) : undefined,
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
    const actor = await requirePermission("departments:write");
    const body = await req.json();
    const input = createSchema.parse(body);
    const dept = await createDepartment(actor, input);
    return created(dept);
  } catch (err) {
    return handleApiError(err);
  }
}
