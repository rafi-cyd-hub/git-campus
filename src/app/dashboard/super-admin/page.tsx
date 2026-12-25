import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { getDashboardPathForRole } from "@/lib/rbac";
import { SuperAdminDashboardClient } from "@/components/dashboards/SuperAdminDashboardClient";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";

export default async function SuperAdminDashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== Role.SUPER_ADMIN) {
    redirect(getDashboardPathForRole(user.role));
  }
  return (
    <Suspense fallback={<LoadingSkeleton rows={6} />}>
      <SuperAdminDashboardClient />
    </Suspense>
  );
}
