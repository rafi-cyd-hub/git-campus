import { Role } from "@prisma/client";
import { hasPermission, Permission } from "@/lib/rbac";

export function RoleGuard({
  userRole,
  allowedRoles,
  children,
  fallback = null,
}: {
  userRole: Role;
  allowedRoles: Role[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  if (!allowedRoles.includes(userRole)) {
    return <>{fallback}</>;
  }
  return <>{children}</>;
}

export function PermissionGuard({
  userRole,
  permission,
  children,
  fallback = null,
}: {
  userRole: Role;
  permission: Permission;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  if (!hasPermission(userRole, permission)) {
    return <>{fallback}</>;
  }
  return <>{children}</>;
}
