import { Role } from "@prisma/client";
import { handleApiError, ok } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import {
  getFacultyDashboard,
  getHodDashboard,
  getPrincipalDashboard,
  getStudentDashboard,
  getSuperAdminDashboard,
} from "@/services/dashboard.service";

export async function GET() {
  try {
    const actor = await requireAuth();
    switch (actor.role) {
      case Role.SUPER_ADMIN:
        return ok(await getSuperAdminDashboard(actor));
      case Role.PRINCIPAL:
        return ok(await getPrincipalDashboard(actor));
      case Role.HOD:
        return ok(await getHodDashboard(actor));
      case Role.FACULTY:
        return ok(await getFacultyDashboard(actor));
      case Role.STUDENT:
        return ok(await getStudentDashboard(actor));
    }
  } catch (err) {
    return handleApiError(err);
  }
}
