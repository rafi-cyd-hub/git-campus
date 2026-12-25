import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { getDashboardPathForRole } from "@/lib/rbac";
import { FacultyDashboardClient } from "@/components/dashboards/FacultyDashboardClient";

export default async function FacultyDashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== Role.FACULTY) {
    redirect(getDashboardPathForRole(user.role));
  }
  return <FacultyDashboardClient />;
}
