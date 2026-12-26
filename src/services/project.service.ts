import { AcademicYear, Prisma, ProjectStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { SessionUser } from "@/lib/auth";
import { ApiError } from "@/lib/api-response";
import { canAccessProjectRecord } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";

export async function listProjects(
  actor: SessionUser,
  params: {
    search?: string;
    departmentId?: string;
    status?: ProjectStatus;
    academicYear?: AcademicYear;
    page?: number;
    pageSize?: number;
  } = {}
) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20));
  const where: Prisma.ProjectWhereInput = {};

  if (actor.role === Role.HOD) {
    if (!actor.departmentId) {
      throw new ApiError(403, "HOD account has no assigned department");
    }
    where.departmentId = actor.departmentId;
  } else if (actor.role === Role.FACULTY) {
    where.facultyAssignments = {
      some: { faculty: { userId: actor.id } },
    };
  } else if (actor.role === Role.STUDENT) {
    where.studentAssignments = {
      some: { student: { userId: actor.id } },
    };
  } else if (params.departmentId) {
    where.departmentId = params.departmentId;
  }

  if (params.status) {
    where.status = params.status;
  }
  if (params.academicYear) {
    where.academicYear = params.academicYear;
  }
  if (params.search?.trim()) {
    const q = params.search.trim();
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { code: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.project.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        department: { select: { id: true, name: true, code: true } },
        facultyAssignments: {
          include: {
            faculty: {
              include: { user: { select: { id: true, name: true, email: true } } },
            },
          },
        },
        studentAssignments: {
          include: {
            student: {
              include: { user: { select: { id: true, name: true, email: true } } },
            },
          },
        },
        repositories: {
          include: {
            repository: {
              select: {
                id: true,
                name: true,
                fullName: true,
                htmlUrl: true,
                language: true,
                openIssuesCount: true,
                pushedAt: true,
                _count: { select: { commits: true, pullRequests: true, issues: true } },
              },
            },
          },
        },
      },
    }),
    prisma.project.count({ where }),
  ]);

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export async function getProjectById(actor: SessionUser, projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      department: { select: { id: true, name: true, code: true } },
      facultyAssignments: {
        include: {
          faculty: {
            include: { user: { select: { id: true, name: true, email: true } } },
          },
        },
      },
      studentAssignments: {
        include: {
          student: {
            include: { user: { select: { id: true, name: true, email: true } } },
          },
        },
      },
      repositories: {
        include: {
          repository: {
            include: {
              commits: { orderBy: { committedAt: "desc" }, take: 20 },
              pullRequests: {
                orderBy: { createdAt: "desc" },
                take: 20,
                include: { reviews: true },
              },
              issues: { orderBy: { updatedAt: "desc" }, take: 30 },
              milestones: { orderBy: { number: "asc" } },
              technologies: {
                where: { isActive: true },
                include: { technologyTag: true },
              },
            },
          },
        },
      },
    },
  });

  if (!project) {
    throw new ApiError(404, "Project not found");
  }

  const allowed = canAccessProjectRecord(actor, {
    departmentId: project.departmentId,
    facultyUserIds: project.facultyAssignments.map((f) => f.faculty.userId),
    studentUserIds: project.studentAssignments.map((s) => s.student.userId),
  });

  if (!allowed) {
    throw new ApiError(403, "Insufficient permissions to view this project");
  }

  return project;
}

export async function createProject(
  actor: SessionUser,
  input: {
    title: string;
    code: string;
    description?: string;
    departmentId?: string;
    academicYear?: AcademicYear;
    batch?: string;
    section?: string;
    readmeSummary?: string;
    techStackSummary?: string;
    facultyIds?: string[];
    studentIds?: string[];
    repositoryIds?: string[];
  }
) {
  if (actor.role === Role.PRINCIPAL || actor.role === Role.STUDENT) {
    throw new ApiError(403, "Insufficient permissions to register a project");
  }

  const departmentId =
    actor.role === Role.HOD || actor.role === Role.FACULTY
      ? actor.departmentId
      : input.departmentId;

  if (!departmentId) {
    throw new ApiError(400, "Department is required for project creation");
  }

  const code = input.code.trim().toUpperCase();
  const existing = await prisma.project.findUnique({ where: { code } });
  if (existing) {
    throw new ApiError(409, "Project code already exists");
  }

  let facultyIds = input.facultyIds ?? [];
  if (actor.role === Role.FACULTY) {
    const facProfile = await prisma.facultyProfile.findUnique({
      where: { userId: actor.id },
      select: { id: true },
    });
    if (facProfile && !facultyIds.includes(facProfile.id)) {
      facultyIds = [facProfile.id, ...facultyIds];
    }
  }

  const project = await prisma.$transaction(async (tx) => {
    const created = await tx.project.create({
      data: {
        title: input.title.trim(),
        code,
        description: input.description?.trim() || null,
        status: ProjectStatus.PROPOSED,
        departmentId,
        academicYear: input.academicYear ?? null,
        batch: input.batch?.trim() || null,
        section: input.section?.trim().toUpperCase() || null,
        readmeSummary: input.readmeSummary?.trim() || null,
        techStackSummary: input.techStackSummary?.trim() || null,
        createdById: actor.id,
      },
    });

    for (const [idx, facultyId] of facultyIds.entries()) {
      await tx.projectFaculty.create({
        data: { projectId: created.id, facultyId, isLead: idx === 0 },
      });
    }

    for (const studentId of input.studentIds ?? []) {
      await tx.projectStudent.create({
        data: { projectId: created.id, studentId },
      });
    }

    for (const repositoryId of input.repositoryIds ?? []) {
      await tx.projectRepository.create({
        data: { projectId: created.id, repositoryId },
      });
    }

    return created;
  });

  await recordAuditLog({
    actorId: actor.id,
    action: "PROJECT_CREATED",
    entityType: "Project",
    entityId: project.id,
    metadata: { code: project.code, departmentId },
  });

  return project;
}

export async function updateProject(
  actor: SessionUser,
  projectId: string,
  input: {
    title?: string;
    description?: string;
    status?: ProjectStatus;
    readmeSummary?: string;
    techStackSummary?: string;
    facultyIds?: string[];
    studentIds?: string[];
    repositoryIds?: string[];
  }
) {
  const existing = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      facultyAssignments: { include: { faculty: { select: { userId: true } } } },
    },
  });

  if (!existing) {
    throw new ApiError(404, "Project not found");
  }

  if (actor.role === Role.PRINCIPAL || actor.role === Role.STUDENT) {
    throw new ApiError(403, "Insufficient permissions to modify project");
  }
  if (actor.role === Role.HOD && existing.departmentId !== actor.departmentId) {
    throw new ApiError(403, "Cannot modify project from another department");
  }
  if (
    actor.role === Role.FACULTY &&
    !existing.facultyAssignments.some((f) => f.faculty.userId === actor.id)
  ) {
    throw new ApiError(403, "Faculty can only modify assigned projects");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const p = await tx.project.update({
      where: { id: projectId },
      data: {
        ...(input.title ? { title: input.title.trim() } : {}),
        ...(input.description !== undefined
          ? { description: input.description.trim() || null }
          : {}),
        ...(input.status ? { status: input.status } : {}),
        ...(input.status === ProjectStatus.ACTIVE && !existing.startDate
          ? { startDate: new Date() }
          : {}),
        ...(input.status === ProjectStatus.COMPLETED
          ? { completedDate: new Date() }
          : {}),
        ...(input.readmeSummary !== undefined
          ? { readmeSummary: input.readmeSummary.trim() || null }
          : {}),
        ...(input.techStackSummary !== undefined
          ? { techStackSummary: input.techStackSummary.trim() || null }
          : {}),
      },
    });

    if (input.facultyIds) {
      await tx.projectFaculty.deleteMany({ where: { projectId } });
      for (const [idx, facultyId] of input.facultyIds.entries()) {
        await tx.projectFaculty.create({
          data: { projectId, facultyId, isLead: idx === 0 },
        });
      }
    }

    if (input.studentIds) {
      await tx.projectStudent.deleteMany({ where: { projectId } });
      for (const studentId of input.studentIds) {
        await tx.projectStudent.create({
          data: { projectId, studentId },
        });
      }
    }

    if (input.repositoryIds) {
      await tx.projectRepository.deleteMany({ where: { projectId } });
      for (const repositoryId of input.repositoryIds) {
        await tx.projectRepository.create({
          data: { projectId, repositoryId },
        });
      }
    }

    return p;
  });

  await recordAuditLog({
    actorId: actor.id,
    action: "PROJECT_UPDATED",
    entityType: "Project",
    entityId: projectId,
    metadata: { status: input.status },
  });

  return updated;
}
