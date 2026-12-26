import { AccountStatus, ProjectStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { SessionUser } from "@/lib/auth";
import { ApiError } from "@/lib/api-response";
import { isGitHubConfigured } from "@/lib/env";

const ACTIVE_REPO_WINDOW_DAYS = 30;

export async function getSuperAdminDashboard(actor: SessionUser) {
  if (actor.role !== Role.SUPER_ADMIN) {
    throw new ApiError(403, "Super Admin access required");
  }

  const thirtyDaysAgo = new Date(
    Date.now() - ACTIVE_REPO_WINDOW_DAYS * 24 * 60 * 60 * 1000
  );

  const [
    totalDepartments,
    activeDepartments,
    totalUsers,
    totalStudents,
    totalFaculty,
    connectedGitHub,
    orgMembersCount,
    totalRepositories,
    publicRepositories,
    privateRepositories,
    activeRepositories,
    archivedRepositories,
    totalProjects,
    activeProjects,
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
    prisma.gitHubOrgMember.count(),
    prisma.repository.count(),
    prisma.repository.count({ where: { isPrivate: false } }),
    prisma.repository.count({ where: { isPrivate: true } }),
    prisma.repository.count({
      where: { isArchived: false, pushedAt: { gte: thirtyDaysAgo } },
    }),
    prisma.repository.count({ where: { isArchived: true } }),
    prisma.project.count(),
    prisma.project.count({ where: { status: ProjectStatus.ACTIVE } }),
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
      orgMembersCount,
      totalRepositories,
      publicRepositories,
      privateRepositories,
      activeRepositories,
      archivedRepositories,
      totalProjects,
      activeProjects,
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

  const thirtyDaysAgo = new Date(
    Date.now() - ACTIVE_REPO_WINDOW_DAYS * 24 * 60 * 60 * 1000
  );

  const [
    totalDepartments,
    totalHods,
    totalFaculty,
    totalStudents,
    connectedGitHubStudents,
    totalRepositories,
    publicRepositories,
    privateRepositories,
    activeRepositories,
    totalCommits,
    totalPullRequests,
    totalIssues,
    totalProjects,
    activeProjects,
    departments,
    studentsByYear,
    projectsWithDepts,
  ] = await Promise.all([
    prisma.department.count({ where: { status: AccountStatus.ACTIVE } }),
    prisma.user.count({ where: { role: Role.HOD, status: AccountStatus.ACTIVE } }),
    prisma.facultyProfile.count(),
    prisma.studentProfile.count(),
    prisma.gitHubAccount.count({ where: { status: "CONNECTED" } }),
    prisma.repository.count(),
    prisma.repository.count({ where: { isPrivate: false } }),
    prisma.repository.count({ where: { isPrivate: true } }),
    prisma.repository.count({
      where: { isArchived: false, pushedAt: { gte: thirtyDaysAgo } },
    }),
    prisma.commit.count(),
    prisma.pullRequest.count(),
    prisma.gitHubIssue.count(),
    prisma.project.count(),
    prisma.project.count({ where: { status: ProjectStatus.ACTIVE } }),
    prisma.department.findMany({
      orderBy: { name: "asc" },
      include: {
        hod: { select: { id: true, name: true, email: true } },
        _count: { select: { faculty: true, students: true, projects: true } },
        students: {
          select: {
            academicYear: true,
            githubAccount: {
              select: {
                status: true,
                repositories: {
                  select: {
                    id: true,
                    isArchived: true,
                    pushedAt: true,
                  },
                },
              },
            },
          },
        },
      },
    }),
    prisma.studentProfile.findMany({
      select: {
        academicYear: true,
        githubAccount: {
          select: {
            status: true,
            _count: { select: { repositories: true } },
          },
        },
      },
    }),
    prisma.project.findMany({
      select: {
        id: true,
        departmentId: true,
        studentAssignments: {
          select: { student: { select: { departmentId: true } } },
        },
        facultyAssignments: {
          select: { faculty: { select: { departmentId: true } } },
        },
      },
    }),
  ]);

  const departmentSummaries = departments.map((dept) => {
    const connectedCount = dept.students.filter(
      (s) => s.githubAccount?.status === "CONNECTED"
    ).length;
    const repos = dept.students.flatMap(
      (s) => s.githubAccount?.repositories ?? []
    );
    const activeRepos = repos.filter(
      (r) => !r.isArchived && r.pushedAt && r.pushedAt >= thirtyDaysAgo
    ).length;
    return {
      id: dept.id,
      name: dept.name,
      code: dept.code,
      status: dept.status,
      hod: dept.hod,
      facultyCount: dept._count.faculty,
      studentCount: dept._count.students,
      projectCount: dept._count.projects,
      connectedGitHubCount: connectedCount,
      repositoryCount: repos.length,
      activeRepositoryCount: activeRepos,
    };
  });

  const yearTrendsMap = {
    FIRST_YEAR: { year: "First Year", students: 0, connected: 0, repositories: 0 },
    SECOND_YEAR: { year: "Second Year", students: 0, connected: 0, repositories: 0 },
    THIRD_YEAR: { year: "Third Year", students: 0, connected: 0, repositories: 0 },
    FINAL_YEAR: { year: "Final Year", students: 0, connected: 0, repositories: 0 },
  };
  for (const s of studentsByYear) {
    const bucket = yearTrendsMap[s.academicYear];
    bucket.students += 1;
    if (s.githubAccount?.status === "CONNECTED") bucket.connected += 1;
    bucket.repositories += s.githubAccount?._count.repositories ?? 0;
  }

  // Count projects involving members across more than one department
  const interdepartmentalProjects = projectsWithDepts.filter((p) => {
    const deptIds = new Set<string>([p.departmentId]);
    for (const s of p.studentAssignments) deptIds.add(s.student.departmentId);
    for (const f of p.facultyAssignments) deptIds.add(f.faculty.departmentId);
    return deptIds.size > 1;
  }).length;

  return {
    stats: {
      totalDepartments,
      totalHods,
      totalFaculty,
      totalStudents,
      connectedGitHubStudents,
      totalRepositories,
      publicRepositories,
      privateRepositories,
      activeRepositories,
      totalCommits,
      totalPullRequests,
      totalIssues,
      totalProjects,
      activeProjects,
      interdepartmentalProjects,
    },
    yearTrends: Object.values(yearTrendsMap),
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

  const thirtyDaysAgo = new Date(
    Date.now() - ACTIVE_REPO_WINDOW_DAYS * 24 * 60 * 60 * 1000
  );

  const department = await prisma.department.findUnique({
    where: { id: actor.departmentId },
    include: {
      _count: { select: { faculty: true, students: true, projects: true } },
    },
  });

  if (!department) {
    throw new ApiError(404, "Assigned department not found");
  }

  const [students, faculty, activeMappings, activeProjects] = await Promise.all([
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
            repositories: {
              select: { id: true, isArchived: true, pushedAt: true },
            },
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
        _count: {
          select: {
            assignments: { where: { isActive: true } },
            projectAssignments: true,
          },
        },
      },
    }),
    prisma.facultyStudentAssignment.count({
      where: { isActive: true, student: { departmentId: actor.departmentId } },
    }),
    prisma.project.count({
      where: { departmentId: actor.departmentId, status: ProjectStatus.ACTIVE },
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
  let activeRepos = 0;

  for (const s of students) {
    yearBreakdown[s.academicYear] += 1;
    if (s.githubAccount?.status === "CONNECTED") connectedStudents += 1;
    const repos = s.githubAccount?.repositories ?? [];
    totalRepos += repos.length;
    activeRepos += repos.filter(
      (r) => !r.isArchived && r.pushedAt && r.pushedAt >= thirtyDaysAgo
    ).length;
  }

  return {
    department,
    stats: {
      facultyCount: faculty.length,
      studentCount: students.length,
      connectedStudents,
      totalRepositories: totalRepos,
      activeRepositories: activeRepos,
      activeMappings,
      totalProjects: department._count.projects,
      activeProjects,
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
      projectAssignments: {
        include: {
          project: {
            include: {
              _count: { select: { studentAssignments: true, repositories: true } },
            },
          },
        },
      },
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
                      _count: {
                        select: {
                          commits: true,
                          pullRequests: true,
                          issues: true,
                        },
                      },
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
  const allRepos = assignedStudents.flatMap(
    (s) => s.githubAccount?.repositories ?? []
  );
  const totalCommits = allRepos.reduce((acc, r) => acc + r._count.commits, 0);
  const totalPRs = allRepos.reduce((acc, r) => acc + r._count.pullRequests, 0);
  const totalIssues = allRepos.reduce((acc, r) => acc + r._count.issues, 0);

  return {
    profile: {
      id: profile.id,
      employeeId: profile.employeeId,
      designation: profile.designation,
      githubUsername: profile.githubUsername,
      maxCapacity: profile.maxCapacity,
      assignedCount: assignedStudents.length,
      remainingCapacity: Math.max(0, profile.maxCapacity - assignedStudents.length),
      department: profile.department,
    },
    stats: {
      assignedStudents: assignedStudents.length,
      connectedStudents: connectedCount,
      totalRepositories: allRepos.length,
      assignedProjects: profile.projectAssignments.length,
      totalCommits,
      totalPRs,
      totalIssues,
    },
    assignedProjects: profile.projectAssignments.map((pa) => pa.project),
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
      projectAssignments: {
        include: {
          project: {
            select: { id: true, code: true, title: true, status: true },
          },
        },
      },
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
              _count: {
                select: { commits: true, pullRequests: true, issues: true },
              },
            },
          },
        },
      },
    },
  });

  if (!profile) {
    throw new ApiError(404, "Student profile not found");
  }

  const repos = profile.githubAccount?.repositories ?? [];
  const totalRepos = repos.length;
  const totalCommits = repos.reduce((acc, r) => acc + r._count.commits, 0);
  const totalPRs = repos.reduce((acc, r) => acc + r._count.pullRequests, 0);
  const totalIssues = repos.reduce((acc, r) => acc + r._count.issues, 0);

  return {
    profile,
    githubConfigured: isGitHubConfigured(),
    stats: {
      totalRepos,
      totalCommits,
      totalPRs,
      totalIssues,
      assignedProjects: profile.projectAssignments.length,
      githubConnected: profile.githubAccount?.status === "CONNECTED",
    },
  };
}
