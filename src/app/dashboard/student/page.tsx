import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { getDashboardPathForRole } from "@/lib/rbac";
import { StudentDashboardClient } from "@/components/dashboards/StudentDashboardClient";

export default async function StudentDashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== Role.STUDENT) {
    redirect(getDashboardPathForRole(user.role));
  }
  return <StudentDashboardClient />;
}
