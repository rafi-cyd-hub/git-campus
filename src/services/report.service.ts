import ExcelJS from "exceljs";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { SessionUser } from "@/lib/auth";
import { ApiError } from "@/lib/api-response";

export type ReportType =
  | "college-overview"
  | "department"
  | "faculty-students"
  | "student-github"
  | "repositories"
  | "commits-prs"
  | "technology-stack"
  | "login-history";

const COLLEGE_TITLE =
  "Rajeev Gandhi Memorial College of Engineering and Technology (RGMCET)";

export async function generateReportData(
  actor: SessionUser,
  type: ReportType,
  filters: { departmentId?: string } = {}
) {
  const generatedAt = new Date().toISOString();

  if (type === "college-overview") {
    if (actor.role !== Role.SUPER_ADMIN && actor.role !== Role.PRINCIPAL) {
      throw new ApiError(403, "Unauthorized for college overview report");
    }
    const depts = await prisma.department.findMany({
      orderBy: { name: "asc" },
      include: {
        hod: { select: { name: true, email: true } },
        _count: { select: { faculty: true, students: true } },
      },
    });
    return {
      title: "College Overview Report",
      generatedAt,
      columns: ["Department", "Code", "HOD", "Faculty Count", "Student Count", "Status"],
      rows: depts.map((d) => [
        d.name,
        d.code,
        d.hod?.name ?? "Unassigned",
        d._count.faculty,
        d._count.students,
        d.status,
      ]),
    };
  }

  if (type === "department" || type === "student-github") {
    if (actor.role === Role.STUDENT) {
      const student = await prisma.studentProfile.findUnique({
        where: { userId: actor.id },
        include: {
          user: true,
          department: true,
          githubAccount: { include: { _count: { select: { repositories: true } } } },
        },
      });
      return {
        title: "Student GitHub Report",
        generatedAt,
        columns: ["Name", "Reg No", "Department", "Year", "GitHub Username", "Status", "Repositories"],
        rows: student
          ? [
              [
                student.user.name,
                student.registrationNumber,
                student.department.code,
                student.academicYear,
                student.githubAccount?.githubUsername ?? "Not Connected",
                student.githubAccount?.status ?? "DISCONNECTED",
                student.githubAccount?._count.repositories ?? 0,
              ],
            ]
          : [],
      };
    }

    const deptId =
      actor.role === Role.HOD
        ? actor.departmentId ?? undefined
        : filters.departmentId;

    const whereClause =
      actor.role === Role.FACULTY
        ? { assignments: { some: { isActive: true, faculty: { userId: actor.id } } } }
        : deptId
          ? { departmentId: deptId }
          : {};

    const students = await prisma.studentProfile.findMany({
      where: whereClause,
      include: {
        user: { select: { name: true, email: true, status: true } },
        department: { select: { name: true, code: true } },
        githubAccount: {
          select: {
            githubUsername: true,
            status: true,
            lastSyncAt: true,
            _count: { select: { repositories: true } },
          },
        },
      },
      orderBy: { registrationNumber: "asc" },
    });

    return {
      title: type === "department" ? "Department Student Report" : "Student GitHub Report",
      generatedAt,
      columns: [
        "Registration No",
        "Student Name",
        "Email",
        "Department",
        "Academic Year",
        "GitHub Username",
        "GitHub Status",
        "Repositories",
      ],
      rows: students.map((s) => [
        s.registrationNumber,
        s.user.name,
        s.user.email,
        s.department.code,
        s.academicYear,
        s.githubAccount?.githubUsername ?? "Not Connected",
        s.githubAccount?.status ?? "DISCONNECTED",
        s.githubAccount?._count.repositories ?? 0,
      ]),
    };
  }

  if (type === "faculty-students") {
    if (actor.role === Role.STUDENT) {
      throw new ApiError(403, "Students cannot export faculty-student reports");
    }
    const where =
      actor.role === Role.FACULTY
        ? { isActive: true, faculty: { userId: actor.id } }
        : actor.role === Role.HOD
          ? { isActive: true, student: { departmentId: actor.departmentId ?? "" } }
          : { isActive: true };

    const mappings = await prisma.facultyStudentAssignment.findMany({
      where,
      include: {
        faculty: { include: { user: { select: { name: true } }, department: { select: { code: true } } } },
        student: { include: { user: { select: { name: true } } } },
      },
    });

    return {
      title: "Faculty-Student Mapping Report",
      generatedAt,
      columns: ["Department", "Faculty Name", "Employee ID", "Student Name", "Reg No", "Assigned Date"],
      rows: mappings.map((m) => [
        m.faculty.department.code,
        m.faculty.user.name,
        m.faculty.employeeId,
        m.student.user.name,
        m.student.registrationNumber,
        m.assignedAt.toISOString().slice(0, 10),
      ]),
    };
  }

  if (type === "repositories") {
    const repos = await prisma.repository.findMany({
      where:
        actor.role === Role.STUDENT
          ? { githubAccount: { student: { userId: actor.id } } }
          : actor.role === Role.FACULTY
            ? { githubAccount: { student: { assignments: { some: { isActive: true, faculty: { userId: actor.id } } } } } }
            : actor.role === Role.HOD
              ? { githubAccount: { student: { departmentId: actor.departmentId ?? "" } } }
              : {},
      include: {
        githubAccount: {
          include: {
            student: { include: { user: { select: { name: true } }, department: { select: { code: true } } } },
          },
        },
        _count: { select: { commits: true, pullRequests: true } },
      },
      take: 500,
    });

    return {
      title: "Repository Report",
      generatedAt,
      columns: ["Repository", "Student", "Department", "Language", "Visibility", "Stars", "Commits", "PRs", "URL"],
      rows: repos.map((r) => [
        r.fullName,
        r.githubAccount.student.user.name,
        r.githubAccount.student.department.code,
        r.language ?? "N/A",
        r.isPrivate ? "Private" : "Public",
        r.starsCount,
        r._count.commits,
        r._count.pullRequests,
        r.htmlUrl,
      ]),
    };
  }

  if (type === "technology-stack") {
    const tags = await prisma.repositoryTechnology.findMany({
      where: {
        isActive: true,
        ...(actor.role === Role.STUDENT
          ? { repository: { githubAccount: { student: { userId: actor.id } } } }
          : actor.role === Role.HOD
            ? { repository: { githubAccount: { student: { departmentId: actor.departmentId ?? "" } } } }
            : {}),
      },
      include: {
        technologyTag: true,
        repository: { select: { fullName: true } },
      },
      take: 500,
    });

    return {
      title: "Technology Stack Evidence Report",
      generatedAt,
      columns: ["Repository", "Technology", "Category", "Evidence Source", "Detected At"],
      rows: tags.map((t) => [
        t.repository.fullName,
        t.technologyTag.name,
        t.technologyTag.category,
        t.evidenceSource,
        t.detectedAt.toISOString().slice(0, 10),
      ]),
    };
  }

  if (type === "login-history") {
    const where =
      actor.role === Role.SUPER_ADMIN || actor.role === Role.PRINCIPAL
        ? {}
        : actor.role === Role.HOD
          ? { user: { departmentId: actor.departmentId } }
          : { userId: actor.id };

    const logs = await prisma.appLoginHistory.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 500,
      include: { user: { select: { name: true, role: true } } },
    });

    return {
      title: "CAMPUSGIT Application Login History Report",
      generatedAt,
      columns: ["Timestamp", "Email", "User Name", "Role", "Result", "IP Address"],
      rows: logs.map((l) => [
        l.createdAt.toISOString(),
        l.emailAttempted,
        l.user?.name ?? "Unknown",
        l.user?.role ?? "N/A",
        l.result,
        l.ipAddress ?? "N/A",
      ]),
    };
  }

  // commits-prs
  const commits = await prisma.commit.findMany({
    where:
      actor.role === Role.STUDENT
        ? { repository: { githubAccount: { student: { userId: actor.id } } } }
        : actor.role === Role.HOD
          ? { repository: { githubAccount: { student: { departmentId: actor.departmentId ?? "" } } } }
          : {},
    orderBy: { committedAt: "desc" },
    take: 500,
    include: { repository: { select: { fullName: true } } },
  });

  return {
    title: "Commit Activity Report",
    generatedAt,
    columns: ["Repository", "Commit SHA", "Author", "Date", "Message", "URL"],
    rows: commits.map((c) => [
      c.repository.fullName,
      c.sha.slice(0, 7),
      c.authorName,
      c.committedAt.toISOString(),
      c.message.replace(/\s+/g, " ").slice(0, 120),
      c.htmlUrl,
    ]),
  };
}

export async function exportReportToExcel(report: {
  title: string;
  generatedAt: string;
  columns: string[];
  rows: (string | number)[][];
}): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "CAMPUSGIT - RGMCET";
  const sheet = workbook.addWorksheet("Report");

  sheet.addRow([COLLEGE_TITLE]);
  sheet.addRow([`CAMPUSGIT – ${report.title}`]);
  sheet.addRow([`Generated At: ${report.generatedAt}`]);
  sheet.addRow([]);

  const headerRow = sheet.addRow(report.columns);
  headerRow.font = { bold: true };

  for (const r of report.rows) {
    sheet.addRow(r);
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export function exportReportToCsv(report: {
  title: string;
  generatedAt: string;
  columns: string[];
  rows: (string | number)[][];
}): string {
  const escape = (val: string | number) => {
    const str = String(val ?? "");
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    `# ${COLLEGE_TITLE}`,
    `# CAMPUSGIT - ${report.title}`,
    `# Generated At: ${report.generatedAt}`,
    report.columns.map(escape).join(","),
    ...report.rows.map((row) => row.map(escape).join(",")),
  ];
  return lines.join("\n");
}
