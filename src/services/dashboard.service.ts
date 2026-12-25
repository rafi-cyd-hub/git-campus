import { AccountStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { SessionUser } from "@/lib/auth";
import { ApiError } from "@/lib/api-response";
import { isGitHubConfigured } from "@/lib/env";

export async function getSuperAdminDashboard(actor: SessionUser) {
  if (actor.role !== Role.SUPER_ADMIN) {
    throw new ApiError(403, "Super Admin access required");
  }

  const [
    totalDepartments,
    activeDepartments,
    totalUsers,
    totalStudents,
    totalFaculty,
    connectedGitHub,
    totalRepositories,
    failedJobs,
    recentAuditLogs,
    recentSyncJobs,
  ] = await Promise.all([
    prisma.department.count(),
    prisma.department.count({ where: { status: AccountStatus.ACTIVE } }),
    prisma.user.count(),
    prisma.studentProfile.count(),
    prisma.facultyProfile.count(),
    prisma.gitHubAccount.count({ where: { status: "CONNECTED" } }),
    prisma.repository.count(),
    prisma.syncJob.count({ where: { status: "FAILED" } }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { actor: { select: { name: true, email: true, role: true } } },
    }),
    prisma.syncJob.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  return {
    stats: {
      totalDepartments,
      activeDepartments,
      totalUsers,
      totalStudents,
      totalFaculty,
      connectedGitHub,
      totalRepositories,
      failedJobs,
    },
    githubConfigured: isGitHubConfigured(),
    recentAuditLogs,
    recentSyncJobs,
  };
}

export async function getPrincipalDashboard(actor: SessionUser) {
  if (actor.role !== Role.PRINCIPAL && actor.role !== Role.SUPER_ADMIN) {
    throw new ApiError(403, "Principal access required");
  }

  const [
    totalDepartments,
    totalHods,
    totalFaculty,
    totalStudents,
    connectedGitHubStudents,
    totalRepositories,
    totalCommits,
    totalPullRequests,
    departments,
  ] = await Promise.all([
    prisma.department.count({ where: { status: AccountStatus.ACTIVE } }),
    prisma.user.count({ where: { role: Role.HOD, status: AccountStatus.ACTIVE } }),
    prisma.facultyProfile.count(),
    prisma.studentProfile.count(),
    prisma.gitHubAccount.count({ where: { status: "CONNECTED" } }),
    prisma.repository.count(),
    prisma.commit.count(),
    prisma.pullRequest.count(),
    prisma.department.findMany({
      orderBy: { name: "asc" },
      include: {
        hod: { select: { id: true, name: true, email: true } },
        _count: { select: { faculty: true, students: true } },
        students: {
          select: {
            academicYear: true,
            githubAccount: {
              select: {
                status: true,
                _count: { select: { repositories: true } },
              },
            },
          },
        },
      },
    }),
  ]);

  const departmentSummaries = departments.map((dept) => {
    const connectedCount = dept.students.filter(
      (s) => s.githubAccount?.status === "CONNECTED"
    ).length;
    const repoCount = dept.students.reduce(
      (acc, s) => acc + (s.githubAccount?._count.repositories ?? 0),
      0
    );
    return {
      id: dept.id,
      name: dept.name,
      code: dept.code,
      status: dept.status,
      hod: dept.hod,
      facultyCount: dept._count.faculty,
      studentCount: dept._count.students,
      connectedGitHubCount: connectedCount,
      repositoryCount: repoCount,
    };
  });

  return {
    stats: {
      totalDepartments,
      totalHods,
      totalFaculty,
      totalStudents,
      connectedGitHubStudents,
      totalRepositories,
      totalCommits,
      totalPullRequests,
    },
    departments: departmentSummaries,
  };
}

export async function getHodDashboard(actor: SessionUser) {
  if (actor.role !== Role.HOD) {
    throw new ApiError(403, "HOD access required");
  }
  if (!actor.departmentId) {
    throw new ApiError(403, "HOD account is not assigned to a department");
  }

  const department = await prisma.department.findUnique({
    where: { id: actor.departmentId },
    include: {
      _count: { select: { faculty: true, students: true } },
    },
  });

  if (!department) {
    throw new ApiError(404, "Assigned department not found");
  }

  const [students, faculty, activeMappings] = await Promise.all([
    prisma.studentProfile.findMany({
      where: { departmentId: actor.departmentId },
      include: {
        user: { select: { id: true, name: true, email: true, status: true } },
        githubAccount: {
          select: {
            id: true,
            githubUsername: true,
            status: true,
            lastSyncAt: true,
            _count: { select: { repositories: true } },
          },
        },
        assignments: {
          where: { isActive: true },
          include: {
            faculty: {
              include: { user: { select: { id: true, name: true } } },
            },
          },
        },
      },
    }),
    prisma.facultyProfile.findMany({
      where: { departmentId: actor.departmentId },
      include: {
        user: { select: { id: true, name: true, email: true, status: true } },
        _count: { select: { assignments: { where: { isActive: true } } } },
      },
    }),
    prisma.facultyStudentAssignment.count({
      where: { isActive: true, student: { departmentId: actor.departmentId } },
    }),
  ]);

  const yearBreakdown = {
    FIRST_YEAR: 0,
    SECOND_YEAR: 0,
    THIRD_YEAR: 0,
    FINAL_YEAR: 0,
  };
  let connectedStudents = 0;
  let totalRepos = 0;

  for (const s of students) {
    yearBreakdown[s.academicYear] += 1;
    if (s.githubAccount?.status === "CONNECTED") connectedStudents += 1;
    totalRepos += s.githubAccount?._count.repositories ?? 0;
  }

  return {
    department,
    stats: {
      facultyCount: faculty.length,
      studentCount: students.length,
      connectedStudents,
      totalRepositories: totalRepos,
      activeMappings,
      yearBreakdown,
    },
    faculty,
    students,
  };
}

export async function getFacultyDashboard(actor: SessionUser) {
  if (actor.role !== Role.FACULTY) {
    throw new ApiError(403, "Faculty access required");
  }

  const profile = await prisma.facultyProfile.findUnique({
    where: { userId: actor.id },
    include: {
      department: { select: { id: true, name: true, code: true } },
      assignments: {
        where: { isActive: true },
        include: {
          student: {
            include: {
              user: { select: { id: true, name: true, email: true, status: true } },
              githubAccount: {
                include: {
                  repositories: {
                    include: {
                      technologies: {
                        where: { isActive: true },
                        include: { technologyTag: true },
                      },
                      _count: { select: { commits: true, pullRequests: true } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!profile) {
    throw new ApiError(404, "Faculty profile not found");
  }

  const assignedStudents = profile.assignments.map((a) => a.student);
  const connectedCount = assignedStudents.filter(
    (s) => s.githubAccount?.status === "CONNECTED"
  ).length;
  const totalRepos = assignedStudents.reduce(
    (acc, s) => acc + (s.githubAccount?.repositories.length ?? 0),
    0
  );

  return {
    profile: {
      id: profile.id,
      employeeId: profile.employeeId,
      designation: profile.designation,
      maxCapacity: profile.maxCapacity,
      assignedCount: assignedStudents.length,
      remainingCapacity: Math.max(0, profile.maxCapacity - assignedStudents.length),
      department: profile.department,
    },
    stats: {
      assignedStudents: assignedStudents.length,
      connectedStudents: connectedCount,
      totalRepositories: totalRepos,
    },
    assignedStudents,
  };
}

export async function getStudentDashboard(actor: SessionUser) {
  if (actor.role !== Role.STUDENT) {
    throw new ApiError(403, "Student access required");
  }

  const profile = await prisma.studentProfile.findUnique({
    where: { userId: actor.id },
    include: {
      user: { select: { id: true, name: true, email: true, lastLoginAt: true } },
      department: { select: { id: true, name: true, code: true } },
      assignments: {
        where: { isActive: true },
        include: {
          faculty: {
            include: {
              user: { select: { id: true, name: true, email: true } },
            },
          },
        },
      },
      githubAccount: {
        include: {
          repositories: {
            orderBy: { pushedAt: "desc" },
            include: {
              technologies: {
                where: { isActive: true },
                include: { technologyTag: true },
              },
              _count: { select: { commits: true, pullRequests: true } },
            },
          },
        },
      },
    },
  });

  if (!profile) {
    throw new ApiError(404, "Student profile not found");
  }

  const totalRepos = profile.githubAccount?.repositories.length ?? 0;
  const totalCommits =
    profile.githubAccount?.repositories.reduce(
      (acc, r) => acc + r._count.commits,
      0
    ) ?? 0;
  const totalPRs =
    profile.githubAccount?.repositories.reduce(
      (acc, r) => acc + r._count.pullRequests,
      0
    ) ?? 0;

  return {
    profile,
    githubConfigured: isGitHubConfigured(),
    stats: {
      totalRepos,
      totalCommits,
      totalPRs,
      githubConnected: profile.githubAccount?.status === "CONNECTED",
    },
  };
}
