import { AccountStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { SessionUser } from "@/lib/auth";
import { ApiError } from "@/lib/api-response";
import { hashPassword } from "@/lib/crypto";
import { recordAuditLog } from "@/lib/audit";

const RGMCET_DEPARTMENTS = [
  { name: "Computer Science and Engineering", code: "CSE" },
  { name: "Electronics and Communication Engineering", code: "ECE" },
  { name: "Electrical and Electronics Engineering", code: "EEE" },
  { name: "Mechanical Engineering", code: "MECH" },
  { name: "Civil Engineering", code: "CIVIL" },
  { name: "Artificial Intelligence and Data Science", code: "AIDS" },
] as const;

const DEMO_FACULTY_LIST = [
  {
    name: "Prof. Anitha Sharma",
    email: "faculty1.cse@rgmcet.edu.in",
    deptCode: "CSE",
    employeeId: "RGM-FAC-001",
    designation: "Associate Professor",
  },
  {
    name: "Dr. Ramesh Babu",
    email: "faculty2.cse@rgmcet.edu.in",
    deptCode: "CSE",
    employeeId: "RGM-FAC-002",
    designation: "Professor",
  },
  {
    name: "Prof. Lakshmi Narayana",
    email: "faculty3.ece@rgmcet.edu.in",
    deptCode: "ECE",
    employeeId: "RGM-FAC-003",
    designation: "Assistant Professor",
  },
  {
    name: "Prof. Srinivas Rao",
    email: "faculty4.eee@rgmcet.edu.in",
    deptCode: "EEE",
    employeeId: "RGM-FAC-004",
    designation: "Assistant Professor",
  },
  {
    name: "Prof. Divya Bharathi",
    email: "faculty5.aids@rgmcet.edu.in",
    deptCode: "AIDS",
    employeeId: "RGM-FAC-005",
    designation: "Assistant Professor",
  },
] as const;

export interface ProvisionedAccountSummary {
  role: Role;
  name: string;
  email: string;
  departmentCode?: string;
  employeeId?: string;
  status: "created" | "already_exists";
}

export async function provisionCollegeAccounts(
  actor: SessionUser | null,
  defaultPassword: string
) {
  if (actor && actor.role !== Role.SUPER_ADMIN) {
    throw new ApiError(403, "Only Super Admin can provision college accounts");
  }

  const passwordHash = await hashPassword(defaultPassword);
  const createdAccounts: ProvisionedAccountSummary[] = [];

  // 1. Ensure Departments
  const deptByCode = new Map<string, string>();
  for (const d of RGMCET_DEPARTMENTS) {
    const dept = await prisma.department.upsert({
      where: { code: d.code },
      create: {
        name: d.name,
        code: d.code,
        status: AccountStatus.ACTIVE,
      },
      update: {},
    });
    deptByCode.set(d.code, dept.id);
  }

  // 2. Principal Account
  const principalEmail = "principal@rgmcet.edu.in";
  const existingPrincipal = await prisma.user.findUnique({
    where: { email: principalEmail },
  });
  if (!existingPrincipal) {
    await prisma.user.create({
      data: {
        name: "Dr. T. Jayachandra Prasad (Principal)",
        email: principalEmail,
        passwordHash,
        role: Role.PRINCIPAL,
        status: AccountStatus.ACTIVE,
      },
    });
    createdAccounts.push({
      role: Role.PRINCIPAL,
      name: "Dr. T. Jayachandra Prasad (Principal)",
      email: principalEmail,
      status: "created",
    });
  } else {
    createdAccounts.push({
      role: Role.PRINCIPAL,
      name: existingPrincipal.name,
      email: principalEmail,
      status: "already_exists",
    });
  }

  // 3. HOD Accounts (1 per department)
  for (const d of RGMCET_DEPARTMENTS) {
    const deptId = deptByCode.get(d.code)!;
    const hodEmail = `hod.${d.code.toLowerCase()}@rgmcet.edu.in`;
    const hodName = `Dr. HOD ${d.code}`;
    const existingHod = await prisma.user.findUnique({
      where: { email: hodEmail },
    });

    if (!existingHod) {
      const hodUser = await prisma.user.create({
        data: {
          name: hodName,
          email: hodEmail,
          passwordHash,
          role: Role.HOD,
          status: AccountStatus.ACTIVE,
          departmentId: deptId,
        },
      });
      await prisma.department.update({
        where: { id: deptId },
        data: { hodId: hodUser.id },
      });
      createdAccounts.push({
        role: Role.HOD,
        name: hodName,
        email: hodEmail,
        departmentCode: d.code,
        status: "created",
      });
    } else {
      await prisma.department
        .update({
          where: { id: deptId },
          data: { hodId: existingHod.id },
        })
        .catch(() => {});
      createdAccounts.push({
        role: Role.HOD,
        name: existingHod.name,
        email: hodEmail,
        departmentCode: d.code,
        status: "already_exists",
      });
    }
  }

  // 4. 5 Demo Faculty Accounts
  for (const f of DEMO_FACULTY_LIST) {
    const deptId = deptByCode.get(f.deptCode)!;
    const existingFaculty = await prisma.user.findUnique({
      where: { email: f.email },
    });
    const existingEmp = await prisma.facultyProfile.findUnique({
      where: { employeeId: f.employeeId },
    });

    if (!existingFaculty && !existingEmp) {
      await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            name: f.name,
            email: f.email,
            passwordHash,
            role: Role.FACULTY,
            status: AccountStatus.ACTIVE,
            departmentId: deptId,
          },
        });
        await tx.facultyProfile.create({
          data: {
            userId: user.id,
            employeeId: f.employeeId,
            designation: f.designation,
            maxCapacity: 20,
            departmentId: deptId,
          },
        });
      });
      createdAccounts.push({
        role: Role.FACULTY,
        name: f.name,
        email: f.email,
        departmentCode: f.deptCode,
        employeeId: f.employeeId,
        status: "created",
      });
    } else {
      createdAccounts.push({
        role: Role.FACULTY,
        name: existingFaculty?.name || f.name,
        email: f.email,
        departmentCode: f.deptCode,
        employeeId: f.employeeId,
        status: "already_exists",
      });
    }
  }

  if (actor) {
    await recordAuditLog({
      actorId: actor.id,
      action: "COLLEGE_ACCOUNTS_PROVISIONED",
      entityType: "User",
      metadata: {
        createdCount: createdAccounts.filter((a) => a.status === "created").length,
        totalProcessed: createdAccounts.length,
      },
    });
  }

  return {
    departmentsCount: RGMCET_DEPARTMENTS.length,
    accounts: createdAccounts,
  };
}
