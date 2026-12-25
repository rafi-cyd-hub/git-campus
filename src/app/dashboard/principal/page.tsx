import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { getDashboardPathForRole } from "@/lib/rbac";
import { PrincipalDashboardClient } from "@/components/dashboards/PrincipalDashboardClient";

export default async function PrincipalDashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== Role.PRINCIPAL && user.role !== Role.SUPER_ADMIN) {
    redirect(getDashboardPathForRole(user.role));
  }
  return <PrincipalDashboardClient />;
}
