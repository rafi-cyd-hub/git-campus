import { NextRequest } from "next/server";
import { AcademicYear, Role } from "@prisma/client";
import { handleApiError, ok } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { listUsers } from "@/services/user.service";

export async function GET(req: NextRequest) {
  try {
    const actor = await requireAuth();
    const sp = req.nextUrl.searchParams;
    const data = await listUsers(actor, {
      role: Role.STUDENT,
      search: sp.get("search") ?? undefined,
      departmentId: sp.get("departmentId") ?? undefined,
      academicYear: (sp.get("academicYear") as AcademicYear) || undefined,
      page: Number(sp.get("page") ?? 1),
      pageSize: Number(sp.get("pageSize") ?? 25),
    });
    return ok(data);
  } catch (err) {
    return handleApiError(err);
  }
}
