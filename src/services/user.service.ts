import { AcademicYear, AccountStatus, Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { SessionUser } from "@/lib/auth";
import { ApiError } from "@/lib/api-response";
import { hashPassword } from "@/lib/crypto";
import { recordAuditLog } from "@/lib/audit";
import { canAccessDepartment, canHodManageTargetRole } from "@/lib/rbac";

export async function listUsers(
  actor: SessionUser,
  params: {
    search?: string;
    role?: Role;
    departmentId?: string;
    status?: AccountStatus;
    academicYear?: AcademicYear;
    page?: number;
    pageSize?: number;
  } = {}
) {
  if (actor.role === Role.STUDENT || actor.role === Role.FACULTY) {
    throw new ApiError(403, "Insufficient permissions to list users");
  }

  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20));
  const where: Prisma.UserWhereInput = {};

  if (actor.role === Role.HOD) {
    if (!actor.departmentId) {
      throw new ApiError(403, "HOD account has no assigned department");
    }
    where.departmentId = actor.departmentId;
    where.role = { in: [Role.FACULTY, Role.STUDENT] };
  } else if (params.departmentId) {
    where.departmentId = params.departmentId;
  }

  if (params.role) {
    if (actor.role === Role.HOD && !canHodManageTargetRole(params.role)) {
      throw new ApiError(403, "HOD can only view Faculty and Students");
    }
    where.role = params.role;
  }

  if (params.status) {
    where.status = params.status;
  }

  if (params.academicYear) {
    where.studentProfile = { academicYear: params.academicYear };
  }

  if (params.search?.trim()) {
    const q = params.search.trim();
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      {
        studentProfile: {
          registrationNumber: { contains: q, mode: "insensitive" },
        },
      },
      {
        facultyProfile: {
          employeeId: { contains: q, mode: "insensitive" },
        },
      },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        departmentId: true,
        lastLoginAt: true,
        createdAt: true,
        department: { select: { id: true, name: true, code: true } },
        facultyProfile: {
          select: {
            id: true,
            employeeId: true,
            designation: true,
            maxCapacity: true,
            githubUsername: true,
            githubProfileUrl: true,
            _count: {
              select: {
                assignments: { where: { isActive: true } },
                projectAssignments: true,
              },
            },
          },
        },
        studentProfile: {
          select: {
            id: true,
            registrationNumber: true,
            academicYear: true,
            batch: true,
            section: true,
            githubAccount: {
              select: {
                id: true,
                githubUsername: true,
                status: true,
                lastSyncAt: true,
              },
            },
          },
        },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export interface CreateUserInput {
  name: string;
  email: string;
  password: string;
  role: Role;
  departmentId?: string | null;
  employeeId?: string;
  designation?: string;
  maxCapacity?: number;
  githubUsername?: string;
  registrationNumber?: string;
  academicYear?: AcademicYear;
  batch?: string;
  section?: string;
}

export async function createUserAccount(
  actor: SessionUser,
  input: CreateUserInput
) {
  if (actor.role !== Role.SUPER_ADMIN && actor.role !== Role.HOD) {
    throw new ApiError(403, "Insufficient permissions to create accounts");
  }

  if (actor.role === Role.HOD) {
    if (!canHodManageTargetRole(input.role)) {
      throw new ApiError(403, "HOD can only create Faculty and Student accounts");
    }
    if (!actor.departmentId) {
      throw new ApiError(403, "HOD has no assigned department");
    }
    if (input.departmentId && input.departmentId !== actor.departmentId) {
      throw new ApiError(403, "HOD can only create accounts in their own department");
    }
  }

  const effectiveDepartmentId =
    actor.role === Role.HOD ? actor.departmentId : input.departmentId ?? null;

  if (
    (input.role === Role.HOD ||
      input.role === Role.FACULTY ||
      input.role === Role.STUDENT) &&
    !effectiveDepartmentId
  ) {
    throw new ApiError(400, "Department is required for this role");
  }

  const email = input.email.trim().toLowerCase();
  const existingEmail = await prisma.user.findUnique({ where: { email } });
  if (existingEmail) {
    throw new ApiError(409, "An account with this email already exists");
  }

  if (input.role === Role.FACULTY) {
    if (!input.employeeId?.trim() || !input.designation?.trim()) {
      throw new ApiError(400, "Employee ID and designation are required for Faculty");
    }
    const existingEmp = await prisma.facultyProfile.findUnique({
      where: { employeeId: input.employeeId.trim() },
    });
    if (existingEmp) {
      throw new ApiError(409, "Employee ID already exists");
    }
  }

  if (input.role === Role.STUDENT) {
    if (!input.registrationNumber?.trim() || !input.academicYear) {
      throw new ApiError(
        400,
        "Registration number and academic year are required for Student"
      );
    }
    const existingReg = await prisma.studentProfile.findUnique({
      where: { registrationNumber: input.registrationNumber.trim().toUpperCase() },
    });
    if (existingReg) {
      throw new ApiError(409, "Registration number already exists");
    }
  }

  const passwordHash = await hashPassword(input.password);

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: input.name.trim(),
        email,
        passwordHash,
        role: input.role,
        status: AccountStatus.ACTIVE,
        departmentId: effectiveDepartmentId,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        departmentId: true,
        createdAt: true,
      },
    });

    if (input.role === Role.HOD && effectiveDepartmentId) {
      await tx.department.update({
        where: { id: effectiveDepartmentId },
        data: { hodId: user.id },
      });
    }

    if (input.role === Role.FACULTY && effectiveDepartmentId) {
      const ghUser = input.githubUsername?.trim();
      await tx.facultyProfile.create({
        data: {
          userId: user.id,
          employeeId: input.employeeId!.trim(),
          designation: input.designation!.trim(),
          maxCapacity: input.maxCapacity ?? 20,
          githubUsername: ghUser || null,
          githubProfileUrl: ghUser ? `https://github.com/${ghUser}` : null,
          departmentId: effectiveDepartmentId,
        },
      });
    }

    if (input.role === Role.STUDENT && effectiveDepartmentId) {
      await tx.studentProfile.create({
        data: {
          userId: user.id,
          registrationNumber: input.registrationNumber!.trim().toUpperCase(),
          academicYear: input.academicYear!,
          batch: input.batch?.trim() || null,
          section: input.section?.trim().toUpperCase() || null,
          departmentId: effectiveDepartmentId,
        },
      });
    }

    return user;
  });

  await recordAuditLog({
    actorId: actor.id,
    action: "USER_CREATED",
    entityType: "User",
    entityId: created.id,
    metadata: { role: created.role, departmentId: created.departmentId },
  });

  return created;
}

export async function updateUserStatus(
  actor: SessionUser,
  targetUserId: string,
  status: AccountStatus
) {
  if (actor.id === targetUserId) {
    throw new ApiError(400, "Cannot change your own account status");
  }

  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, role: true, departmentId: true },
  });
  if (!target) {
    throw new ApiError(404, "User not found");
  }

  if (actor.role === Role.HOD) {
    if (
      !canHodManageTargetRole(target.role) ||
      !canAccessDepartment(actor, target.departmentId)
    ) {
      throw new ApiError(
        403,
        "HOD can only manage Faculty and Students in their own department"
      );
    }
  } else if (actor.role !== Role.SUPER_ADMIN) {
    throw new ApiError(403, "Insufficient permissions to update account status");
  }

  const updated = await prisma.user.update({
    where: { id: targetUserId },
    data: { status },
    select: { id: true, name: true, email: true, role: true, status: true },
  });

  if (status !== AccountStatus.ACTIVE) {
    await prisma.session.deleteMany({ where: { userId: targetUserId } });
  }

  await recordAuditLog({
    actorId: actor.id,
    action: "USER_STATUS_UPDATED",
    entityType: "User",
    entityId: targetUserId,
    metadata: { status },
  });

  return updated;
}

export async function promoteStudents(
  actor: SessionUser,
  params: {
    studentProfileIds: string[];
    toYear: AcademicYear;
    notes?: string;
  }
) {
  if (actor.role !== Role.SUPER_ADMIN && actor.role !== Role.HOD) {
    throw new ApiError(403, "Insufficient permissions to promote students");
  }

  const students = await prisma.studentProfile.findMany({
    where: { id: { in: params.studentProfileIds } },
    select: { id: true, departmentId: true, academicYear: true },
  });

  if (students.length === 0) {
    throw new ApiError(404, "No matching student profiles found");
  }

  if (actor.role === Role.HOD) {
    const unauthorized = students.some(
      (s) => s.departmentId !== actor.departmentId
    );
    if (unauthorized) {
      throw new ApiError(403, "Cannot promote students from another department");
    }
  }

  const promoted = await prisma.$transaction(async (tx) => {
    const results = [];
    for (const student of students) {
      if (student.academicYear === params.toYear) continue;
      await tx.academicHistory.create({
        data: {
          studentId: student.id,
          fromYear: student.academicYear,
          toYear: params.toYear,
          promotedById: actor.id,
          notes: params.notes,
        },
      });
      const updated = await tx.studentProfile.update({
        where: { id: student.id },
        data: { academicYear: params.toYear },
      });
      results.push(updated);
    }
    return results;
  });

  await recordAuditLog({
    actorId: actor.id,
    action: "STUDENTS_PROMOTED",
    entityType: "StudentProfile",
    metadata: {
      count: promoted.length,
      toYear: params.toYear,
    },
  });

  return promoted;
}

export async function bulkImportUsers(
  actor: SessionUser,
  rows: CreateUserInput[]
) {
  const results: Array<{
    email: string;
    success: boolean;
    error?: string;
    id?: string;
  }> = [];

  for (const row of rows) {
    try {
      const created = await createUserAccount(actor, row);
      results.push({ email: row.email, success: true, id: created.id });
    } catch (err) {
      results.push({
        email: row.email,
        success: false,
        error: err instanceof Error ? err.message : "Failed to import user",
      });
    }
  }

  return {
    total: rows.length,
    succeeded: results.filter((r) => r.success).length,
    failed: results.filter((r) => !r.success).length,
    results,
  };
}
