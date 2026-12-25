import { Role } from "@prisma/client";

export type Permission =
  | "departments:read"
  | "departments:write"
  | "users:read_all"
  | "users:write_all"
  | "users:read_department"
  | "users:write_department"
  | "assignments:read_all"
  | "assignments:read_department"
  | "assignments:read_assigned"
  | "assignments:write_all"
  | "assignments:write_department"
  | "repositories:read_all"
  | "repositories:read_department"
  | "repositories:read_assigned"
  | "repositories:read_own"
  | "repositories:scan"
  | "github:connect_own"
  | "reports:college"
  | "reports:department"
  | "reports:faculty"
  | "reports:student"
  | "admin:system_health"
  | "admin:settings"
  | "admin:audit_logs";

const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  SUPER_ADMIN: [
    "departments:read",
    "departments:write",
    "users:read_all",
    "users:write_all",
    "assignments:read_all",
    "assignments:write_all",
    "repositories:read_all",
    "repositories:scan",
    "reports:college",
    "reports:department",
    "reports:faculty",
    "reports:student",
    "admin:system_health",
    "admin:settings",
    "admin:audit_logs",
  ],
  PRINCIPAL: [
    "departments:read",
    "users:read_all",
    "assignments:read_all",
    "repositories:read_all",
    "reports:college",
    "reports:department",
    "reports:faculty",
    "reports:student",
  ],
  HOD: [
    "departments:read",
    "users:read_department",
    "users:write_department",
    "assignments:read_department",
    "assignments:write_department",
    "repositories:read_department",
    "repositories:scan",
    "reports:department",
    "reports:faculty",
    "reports:student",
  ],
  FACULTY: [
    "assignments:read_assigned",
    "repositories:read_assigned",
    "repositories:scan",
    "reports:faculty",
    "reports:student",
  ],
  STUDENT: [
    "repositories:read_own",
    "repositories:scan",
    "github:connect_own",
    "reports:student",
  ],
};

export interface AuthActor {
  id: string;
  email: string;
  name: string;
  role: Role;
  departmentId: string | null;
}

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function canAccessDepartment(
  actor: AuthActor,
  targetDepartmentId: string | null | undefined
): boolean {
  if (actor.role === Role.SUPER_ADMIN || actor.role === Role.PRINCIPAL) {
    return true;
  }
  if (!targetDepartmentId || !actor.departmentId) {
    return false;
  }
  return actor.departmentId === targetDepartmentId;
}

export function canAccessStudentRecord(
  actor: AuthActor,
  student: {
    userId: string;
    departmentId: string;
    assignedFacultyUserIds?: string[];
  }
): boolean {
  if (actor.role === Role.SUPER_ADMIN || actor.role === Role.PRINCIPAL) {
    return true;
  }
  if (actor.role === Role.HOD) {
    return actor.departmentId === student.departmentId;
  }
  if (actor.role === Role.FACULTY) {
    return (
      actor.departmentId === student.departmentId &&
      Boolean(student.assignedFacultyUserIds?.includes(actor.id))
    );
  }
  if (actor.role === Role.STUDENT) {
    return actor.id === student.userId;
  }
  return false;
}

export function canHodManageTargetRole(targetRole: Role): boolean {
  return targetRole === Role.FACULTY || targetRole === Role.STUDENT;
}

export function getDashboardPathForRole(role: Role): string {
  switch (role) {
    case Role.SUPER_ADMIN:
      return "/dashboard/super-admin";
    case Role.PRINCIPAL:
      return "/dashboard/principal";
    case Role.HOD:
      return "/dashboard/hod";
    case Role.FACULTY:
      return "/dashboard/faculty";
    case Role.STUDENT:
      return "/dashboard/student";
  }
}

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: "Super Admin",
  PRINCIPAL: "Principal",
  HOD: "Head of Department",
  FACULTY: "Faculty",
  STUDENT: "Student",
};
