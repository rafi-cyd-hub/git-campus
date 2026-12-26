import { describe, expect, it } from "vitest";
import { Role } from "@prisma/client";
import {
  decryptToken,
  encryptToken,
  hashPassword,
  verifyPassword,
} from "@/lib/crypto";
import {
  canAccessDepartment,
  canAccessProjectRecord,
  canAccessStudentRecord,
  canHodManageTargetRole,
  hasPermission,
} from "@/lib/rbac";

describe("Cryptography (Argon2id + AES-256-GCM)", () => {
  it("hashes and verifies passwords with Argon2id", async () => {
    const hash = await hashPassword("RGMCET@2026Secure!");
    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(await verifyPassword(hash, "RGMCET@2026Secure!")).toBe(true);
    expect(await verifyPassword(hash, "wrong-password")).toBe(false);
  });

  it("encrypts and decrypts GitHub tokens and rejects tampering", () => {
    const secret = "ghu_example_secret_token_12345";
    const encrypted = encryptToken(secret);
    expect(encrypted).not.toContain(secret);
    expect(decryptToken(encrypted)).toBe(secret);

    const tampered = encrypted.slice(0, -2) + "xx";
    expect(() => decryptToken(tampered)).toThrow();
  });
});

describe("RBAC & Security Scope Enforcement", () => {
  it("prevents Principal from gaining Super Admin write/admin permissions", () => {
    expect(hasPermission(Role.PRINCIPAL, "departments:read")).toBe(true);
    expect(hasPermission(Role.PRINCIPAL, "departments:write")).toBe(false);
    expect(hasPermission(Role.PRINCIPAL, "users:write_all")).toBe(false);
    expect(hasPermission(Role.PRINCIPAL, "admin:system_health")).toBe(false);
  });

  it("isolates HOD to their own department and Faculty/Student roles", () => {
    const hod = {
      id: "hod-1",
      email: "hod.cse@rgmcet.edu.in",
      name: "HOD CSE",
      role: Role.HOD,
      departmentId: "dept-cse",
    };
    expect(canAccessDepartment(hod, "dept-cse")).toBe(true);
    expect(canAccessDepartment(hod, "dept-ece")).toBe(false);
    expect(canHodManageTargetRole(Role.FACULTY)).toBe(true);
    expect(canHodManageTargetRole(Role.STUDENT)).toBe(true);
    expect(canHodManageTargetRole(Role.PRINCIPAL)).toBe(false);
    expect(canHodManageTargetRole(Role.SUPER_ADMIN)).toBe(false);
  });

  it("restricts Faculty to only assigned students", () => {
    const faculty = {
      id: "fac-1",
      email: "fac@rgmcet.edu.in",
      name: "Faculty",
      role: Role.FACULTY,
      departmentId: "dept-cse",
    };
    expect(
      canAccessStudentRecord(faculty, {
        userId: "stu-1",
        departmentId: "dept-cse",
        assignedFacultyUserIds: ["fac-1"],
      })
    ).toBe(true);
    expect(
      canAccessStudentRecord(faculty, {
        userId: "stu-2",
        departmentId: "dept-cse",
        assignedFacultyUserIds: ["fac-2"],
      })
    ).toBe(false);
  });

  it("prevents Student from accessing another student's data", () => {
    const student = {
      id: "stu-1",
      email: "stu1@rgmcet.edu.in",
      name: "Student 1",
      role: Role.STUDENT,
      departmentId: "dept-cse",
    };
    expect(
      canAccessStudentRecord(student, {
        userId: "stu-1",
        departmentId: "dept-cse",
      })
    ).toBe(true);
    expect(
      canAccessStudentRecord(student, {
        userId: "stu-2",
        departmentId: "dept-cse",
      })
    ).toBe(false);
  });

  it("scopes Project access across Dean, HOD, Faculty, and Student", () => {
    const proj = {
      departmentId: "dept-cse",
      facultyUserIds: ["fac-1"],
      studentUserIds: ["stu-1"],
    };

    expect(
      canAccessProjectRecord(
        {
          id: "dean-1",
          email: "principal@rgmcet.edu.in",
          name: "Dean",
          role: Role.PRINCIPAL,
          departmentId: null,
        },
        proj
      )
    ).toBe(true);

    expect(
      canAccessProjectRecord(
        {
          id: "hod-ece",
          email: "hod.ece@rgmcet.edu.in",
          name: "HOD ECE",
          role: Role.HOD,
          departmentId: "dept-ece",
        },
        proj
      )
    ).toBe(false);

    expect(
      canAccessProjectRecord(
        {
          id: "fac-1",
          email: "fac1@rgmcet.edu.in",
          name: "Fac 1",
          role: Role.FACULTY,
          departmentId: "dept-cse",
        },
        proj
      )
    ).toBe(true);

    expect(
      canAccessProjectRecord(
        {
          id: "stu-2",
          email: "stu2@rgmcet.edu.in",
          name: "Stu 2",
          role: Role.STUDENT,
          departmentId: "dept-cse",
        },
        proj
      )
    ).toBe(false);
  });
});
