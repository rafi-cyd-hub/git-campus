import { Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { SessionUser } from "@/lib/auth";
import { ApiError } from "@/lib/api-response";
import { canAccessStudentRecord } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import { enqueueSyncJob, JOB_QUEUES } from "@/jobs/queue";

function buildStudentScopeWhere(actor: SessionUser): Prisma.StudentProfileWhereInput {
  if (actor.role === Role.SUPER_ADMIN || actor.role === Role.PRINCIPAL) {
    return {};
  }
  if (actor.role === Role.HOD) {
    if (!actor.departmentId) {
      throw new ApiError(403, "HOD account has no assigned department");
    }
    return { departmentId: actor.departmentId };
  }
  if (actor.role === Role.FACULTY) {
    return {
      assignments: {
        some: {
          isActive: true,
          faculty: { userId: actor.id },
        },
      },
    };
  }
  return { userId: actor.id };
}

export async function listRepositories(
  actor: SessionUser,
  params: {
    search?: string;
    language?: string;
    visibility?: "public" | "private";
    archived?: "active" | "archived";
    studentId?: string;
    departmentId?: string;
    sortBy?: "updated" | "stars" | "name";
    page?: number;
    pageSize?: number;
  } = {}
) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 12));

  const studentWhere = buildStudentScopeWhere(actor);
  if (params.departmentId && (actor.role === Role.SUPER_ADMIN || actor.role === Role.PRINCIPAL)) {
    studentWhere.departmentId = params.departmentId;
  }
  if (params.studentId) {
    studentWhere.id = params.studentId;
  }

  const where: Prisma.RepositoryWhereInput = {
    githubAccount: {
      student: studentWhere,
    },
  };

  if (params.search?.trim()) {
    const q = params.search.trim();
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { fullName: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
    ];
  }

  if (params.language) {
    where.language = { equals: params.language, mode: "insensitive" };
  }

  if (params.visibility === "public") {
    where.isPrivate = false;
  } else if (params.visibility === "private") {
    where.isPrivate = true;
  }

  if (params.archived === "active") {
    where.isArchived = false;
  } else if (params.archived === "archived") {
    where.isArchived = true;
  }

  const orderBy: Prisma.RepositoryOrderByWithRelationInput =
    params.sortBy === "stars"
      ? { starsCount: "desc" }
      : params.sortBy === "name"
        ? { name: "asc" }
        : { pushedAt: "desc" };

  const [items, total] = await Promise.all([
    prisma.repository.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        githubAccount: {
          select: {
            githubUsername: true,
            status: true,
            lastSyncAt: true,
            student: {
              select: {
                id: true,
                registrationNumber: true,
                academicYear: true,
                user: { select: { id: true, name: true } },
                department: { select: { id: true, name: true, code: true } },
              },
            },
          },
        },
        technologies: {
          where: { isActive: true },
          include: {
            technologyTag: {
              select: { id: true, name: true, slug: true, category: true },
            },
          },
        },
        _count: {
          select: { commits: true, pullRequests: true, issues: true },
        },
      },
    }),
    prisma.repository.count({ where }),
  ]);

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export async function getRepositoryDetails(
  actor: SessionUser,
  repositoryId: string
) {
  const repo = await prisma.repository.findUnique({
    where: { id: repositoryId },
    include: {
      githubAccount: {
        include: {
          student: {
            include: {
              user: { select: { id: true, name: true, email: true } },
              department: { select: { id: true, name: true, code: true } },
              assignments: {
                where: { isActive: true },
                include: { faculty: { select: { userId: true } } },
              },
            },
          },
        },
      },
      technologies: {
        where: { isActive: true },
        include: { technologyTag: true },
      },
      scans: {
        orderBy: { createdAt: "desc" },
        take: 10,
      },
      commits: {
        orderBy: { committedAt: "desc" },
        take: 30,
      },
      pullRequests: {
        orderBy: { createdAt: "desc" },
        take: 30,
        include: { reviews: { orderBy: { submittedAt: "desc" } } },
      },
      issues: {
        orderBy: { updatedAt: "desc" },
        take: 30,
        include: { milestone: { select: { title: true, number: true } } },
      },
      milestones: {
        orderBy: { number: "asc" },
      },
      branches: {
        orderBy: { name: "asc" },
      },
      collaborators: {
        orderBy: { githubUsername: "asc" },
      },
      projectLinks: {
        include: {
          project: {
            select: { id: true, code: true, title: true, status: true },
          },
        },
      },
    },
  });

  if (!repo) {
    throw new ApiError(404, "Repository not found");
  }

  const student = repo.githubAccount.student;
  const allowed = canAccessStudentRecord(actor, {
    userId: student.userId,
    departmentId: student.departmentId,
    assignedFacultyUserIds: student.assignments.map((a) => a.faculty.userId),
  });

  if (!allowed) {
    throw new ApiError(403, "You are not authorized to view this repository");
  }

  return repo;
}

export async function getStudentContributionCalendar(
  actor: SessionUser,
  studentProfileId: string
) {
  const student = await prisma.studentProfile.findUnique({
    where: { id: studentProfileId },
    include: {
      user: { select: { id: true, name: true } },
      assignments: {
        where: { isActive: true },
        include: { faculty: { select: { userId: true } } },
      },
      githubAccount: true,
    },
  });

  if (!student) {
    throw new ApiError(404, "Student profile not found");
  }

  const allowed = canAccessStudentRecord(actor, {
    userId: student.userId,
    departmentId: student.departmentId,
    assignedFacultyUserIds: student.assignments.map((a) => a.faculty.userId),
  });

  if (!allowed) {
    throw new ApiError(403, "Unauthorized access to student contribution calendar");
  }

  if (!student.githubAccount) {
    return {
      connected: false,
      status: "DISCONNECTED" as const,
      lastSyncAt: null,
      lastSyncError: null,
      historyCoverageStart: null,
      days: [],
    };
  }

  const oneYearAgo = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
  const activities = await prisma.gitHubActivity.findMany({
    where: {
      githubAccountId: student.githubAccount.id,
      activityDate: { gte: oneYearAgo },
    },
    include: {
      repository: { select: { id: true, name: true, fullName: true } },
    },
    orderBy: { activityDate: "asc" },
  });

  const byDate = new Map<
    string,
    {
      date: string;
      commits: number;
      prs: number;
      issues: number;
      reviews: number;
      total: number;
      repositories: Array<{
        id: string;
        name: string;
        commits: number;
        prs: number;
        issues: number;
        reviews: number;
      }>;
    }
  >();

  let weeklyTotal = 0;
  let monthlyTotal = 0;
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  for (const act of activities) {
    const dateStr = act.activityDate.toISOString().slice(0, 10);
    const entry = byDate.get(dateStr) ?? {
      date: dateStr,
      commits: 0,
      prs: 0,
      issues: 0,
      reviews: 0,
      total: 0,
      repositories: [],
    };
    const daySum =
      act.commitCount + act.prCount + act.issueCount + act.reviewCount;
    entry.commits += act.commitCount;
    entry.prs += act.prCount;
    entry.issues += act.issueCount;
    entry.reviews += act.reviewCount;
    entry.total += daySum;
    if (act.activityDate >= sevenDaysAgo) weeklyTotal += daySum;
    if (act.activityDate >= thirtyDaysAgo) monthlyTotal += daySum;
    if (act.repository) {
      entry.repositories.push({
        id: act.repository.id,
        name: act.repository.name,
        commits: act.commitCount,
        prs: act.prCount,
        issues: act.issueCount,
        reviews: act.reviewCount,
      });
    }
    byDate.set(dateStr, entry);
  }

  return {
    connected: student.githubAccount.status === "CONNECTED",
    status: student.githubAccount.status,
    githubUsername: student.githubAccount.githubUsername,
    lastSyncAt: student.githubAccount.lastSyncAt,
    lastSyncError: student.githubAccount.lastSyncError,
    historyCoverageStart: student.githubAccount.historyCoverageStart,
    summary: { weeklyTotal, monthlyTotal },
    days: Array.from(byDate.values()),
  };
}

export async function setRepositoryArchived(
  actor: SessionUser,
  repositoryId: string,
  isArchived: boolean
) {
  if (actor.role === Role.PRINCIPAL || actor.role === Role.STUDENT) {
    throw new ApiError(403, "Insufficient permissions to archive repository");
  }
  const repo = await getRepositoryDetails(actor, repositoryId);
  const updated = await prisma.repository.update({
    where: { id: repo.id },
    data: { isArchived },
  });

  await recordAuditLog({
    actorId: actor.id,
    action: "REPOSITORY_ARCHIVED",
    entityType: "Repository",
    entityId: repo.id,
    metadata: { isArchived, fullName: repo.fullName },
  });

  return updated;
}

export async function requestManualRepositoryScan(
  actor: SessionUser,
  repositoryId: string
) {
  const repo = await getRepositoryDetails(actor, repositoryId);
  return enqueueSyncJob({
    jobType: JOB_QUEUES.SCAN_REPOSITORY_TECH,
    targetId: repo.id,
    payload: { repositoryId: repo.id, requestedBy: actor.id },
  });
}
