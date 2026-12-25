import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { getDashboardPathForRole } from "@/lib/rbac";
import { HodDashboardClient } from "@/components/dashboards/HodDashboardClient";

export default async function HodDashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== Role.HOD) {
    redirect(getDashboardPathForRole(user.role));
  }
  return <HodDashboardClient />;
}
