import { AccountStatus, Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { SessionUser } from "@/lib/auth";
import { ApiError } from "@/lib/api-response";
import { canAccessDepartment } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";

export async function listDepartments(
  actor: SessionUser,
  params: {
    search?: string;
    status?: AccountStatus;
    page?: number;
    pageSize?: number;
  } = {}
) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20));
  const where: Prisma.DepartmentWhereInput = {};

  if (
    actor.role !== Role.SUPER_ADMIN &&
    actor.role !== Role.PRINCIPAL &&
    actor.departmentId
  ) {
    where.id = actor.departmentId;
  }

  if (params.status) {
    where.status = params.status;
  }

  if (params.search?.trim()) {
    const q = params.search.trim();
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { code: { contains: q, mode: "insensitive" } },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.department.findMany({
      where,
      orderBy: { name: "asc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        hod: { select: { id: true, name: true, email: true, status: true } },
        _count: {
          select: {
            faculty: true,
            students: true,
          },
        },
      },
    }),
    prisma.department.count({ where }),
  ]);

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export async function getDepartmentById(actor: SessionUser, id: string) {
  if (!canAccessDepartment(actor, id)) {
    throw new ApiError(403, "Cannot access another department");
  }

  const department = await prisma.department.findUnique({
    where: { id },
    include: {
      hod: { select: { id: true, name: true, email: true, status: true } },
      _count: { select: { faculty: true, students: true } },
    },
  });

  if (!department) {
    throw new ApiError(404, "Department not found");
  }

  return department;
}

export async function createDepartment(
  actor: SessionUser,
  input: { name: string; code: string; hodId?: string | null }
) {
  if (actor.role !== Role.SUPER_ADMIN) {
    throw new ApiError(403, "Only Super Admin can create departments");
  }

  const code = input.code.trim().toUpperCase();
  const name = input.name.trim();

  const existing = await prisma.department.findFirst({
    where: { OR: [{ name }, { code }] },
  });
  if (existing) {
    throw new ApiError(409, "Department name or code already exists");
  }

  if (input.hodId) {
    const hod = await prisma.user.findUnique({
      where: { id: input.hodId },
      select: { id: true, role: true },
    });
    if (!hod || hod.role !== Role.HOD) {
      throw new ApiError(400, "Assigned HOD must have the HOD role");
    }
  }

  const created = await prisma.department.create({
    data: {
      name,
      code,
      hodId: input.hodId ?? null,
      status: AccountStatus.ACTIVE,
    },
    include: {
      hod: { select: { id: true, name: true, email: true } },
    },
  });

  if (input.hodId) {
    await prisma.user.update({
      where: { id: input.hodId },
      data: { departmentId: created.id },
    });
  }

  await recordAuditLog({
    actorId: actor.id,
    action: "DEPARTMENT_CREATED",
    entityType: "Department",
    entityId: created.id,
    metadata: { name, code },
  });

  return created;
}

export async function updateDepartment(
  actor: SessionUser,
  id: string,
  input: {
    name?: string;
    code?: string;
    hodId?: string | null;
    status?: AccountStatus;
  }
) {
  if (actor.role !== Role.SUPER_ADMIN) {
    throw new ApiError(403, "Only Super Admin can update departments");
  }

  const existing = await prisma.department.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, "Department not found");
  }

  if (input.hodId) {
    const hod = await prisma.user.findUnique({
      where: { id: input.hodId },
      select: { id: true, role: true },
    });
    if (!hod || hod.role !== Role.HOD) {
      throw new ApiError(400, "Assigned HOD must have the HOD role");
    }
  }

  const updated = await prisma.department.update({
    where: { id },
    data: {
      ...(input.name ? { name: input.name.trim() } : {}),
      ...(input.code ? { code: input.code.trim().toUpperCase() } : {}),
      ...(input.hodId !== undefined ? { hodId: input.hodId } : {}),
      ...(input.status ? { status: input.status } : {}),
    },
    include: {
      hod: { select: { id: true, name: true, email: true } },
    },
  });

  if (input.hodId) {
    await prisma.user.update({
      where: { id: input.hodId },
      data: { departmentId: updated.id },
    });
  }

  await recordAuditLog({
    actorId: actor.id,
    action: "DEPARTMENT_UPDATED",
    entityType: "Department",
    entityId: id,
    metadata: input,
  });

  return updated;
}
