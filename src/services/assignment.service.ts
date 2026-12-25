import { Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { SessionUser } from "@/lib/auth";
import { ApiError } from "@/lib/api-response";
import { recordAuditLog } from "@/lib/audit";

export async function listAssignments(
  actor: SessionUser,
  params: {
    facultyId?: string;
    studentId?: string;
    departmentId?: string;
    activeOnly?: boolean;
    page?: number;
    pageSize?: number;
  } = {}
) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 25));
  const where: Prisma.FacultyStudentAssignmentWhereInput = {};

  if (params.activeOnly !== false) {
    where.isActive = true;
  }
  if (params.facultyId) {
    where.facultyId = params.facultyId;
  }
  if (params.studentId) {
    where.studentId = params.studentId;
  }

  if (actor.role === Role.HOD) {
    if (!actor.departmentId) {
      throw new ApiError(403, "HOD has no assigned department");
    }
    where.student = { departmentId: actor.departmentId };
  } else if (actor.role === Role.FACULTY) {
    where.faculty = { userId: actor.id };
  } else if (actor.role === Role.STUDENT) {
    where.student = { userId: actor.id };
  } else if (params.departmentId) {
    where.student = { departmentId: params.departmentId };
  }

  const [items, total] = await Promise.all([
    prisma.facultyStudentAssignment.findMany({
      where,
      orderBy: { assignedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        faculty: {
          include: {
            user: { select: { id: true, name: true, email: true, status: true } },
            department: { select: { id: true, name: true, code: true } },
          },
        },
        student: {
          include: {
            user: { select: { id: true, name: true, email: true, status: true } },
            department: { select: { id: true, name: true, code: true } },
            githubAccount: {
              select: {
                id: true,
                githubUsername: true,
                status: true,
                lastSyncAt: true,
                _count: { select: { repositories: true } },
              },
            },
          },
        },
      },
    }),
    prisma.facultyStudentAssignment.count({ where }),
  ]);

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export async function assignStudentToFaculty(
  actor: SessionUser,
  input: {
    facultyId: string;
    studentId: string;
    reassignReason?: string;
  }
) {
  if (actor.role !== Role.SUPER_ADMIN && actor.role !== Role.HOD) {
    throw new ApiError(
      403,
      "Only Super Admin or HOD can manage faculty-student mappings"
    );
  }

  const assignment = await prisma.$transaction(async (tx) => {
    const [faculty, student] = await Promise.all([
      tx.facultyProfile.findUnique({
        where: { id: input.facultyId },
        include: { user: { select: { status: true } } },
      }),
      tx.studentProfile.findUnique({
        where: { id: input.studentId },
        include: { user: { select: { status: true } } },
      }),
    ]);

    if (!faculty || !student) {
      throw new ApiError(404, "Faculty or Student profile not found");
    }

    if (faculty.departmentId !== student.departmentId) {
      throw new ApiError(
        400,
        "Faculty and Student must belong to the same department"
      );
    }

    if (
      actor.role === Role.HOD &&
      actor.departmentId !== student.departmentId
    ) {
      throw new ApiError(
        403,
        "HOD can only map students and faculty within their own department"
      );
    }

    // Check duplicate active mapping with the same faculty
    const existingSame = await tx.facultyStudentAssignment.findFirst({
      where: {
        facultyId: faculty.id,
        studentId: student.id,
        isActive: true,
      },
    });
    if (existingSame) {
      throw new ApiError(
        409,
        "Student is already actively assigned to this faculty member"
      );
    }

    // Check faculty capacity
    const activeCount = await tx.facultyStudentAssignment.count({
      where: { facultyId: faculty.id, isActive: true },
    });
    if (activeCount >= faculty.maxCapacity) {
      throw new ApiError(
        409,
        `Faculty capacity reached (${activeCount}/${faculty.maxCapacity} assigned students)`
      );
    }

    // End any previous active primary assignment to maintain history
    await tx.facultyStudentAssignment.updateMany({
      where: {
        studentId: student.id,
        isPrimary: true,
        isActive: true,
      },
      data: {
        isActive: false,
        endedAt: new Date(),
        endReason: input.reassignReason?.trim() || "Reassigned to another faculty mentor",
      },
    });

    return tx.facultyStudentAssignment.create({
      data: {
        facultyId: faculty.id,
        studentId: student.id,
        isPrimary: true,
        isActive: true,
        assignedById: actor.id,
      },
      include: {
        faculty: {
          include: { user: { select: { id: true, name: true, email: true } } },
        },
        student: {
          include: { user: { select: { id: true, name: true, email: true } } },
        },
      },
    });
  });

  await recordAuditLog({
    actorId: actor.id,
    action: "FACULTY_STUDENT_MAPPED",
    entityType: "FacultyStudentAssignment",
    entityId: assignment.id,
    metadata: {
      facultyId: input.facultyId,
      studentId: input.studentId,
    },
  });

  return assignment;
}

export async function endAssignment(
  actor: SessionUser,
  assignmentId: string,
  reason?: string
) {
  if (actor.role !== Role.SUPER_ADMIN && actor.role !== Role.HOD) {
    throw new ApiError(403, "Insufficient permissions to end assignment");
  }

  const existing = await prisma.facultyStudentAssignment.findUnique({
    where: { id: assignmentId },
    include: { student: { select: { departmentId: true } } },
  });

  if (!existing) {
    throw new ApiError(404, "Assignment not found");
  }

  if (
    actor.role === Role.HOD &&
    actor.departmentId !== existing.student.departmentId
  ) {
    throw new ApiError(403, "Cannot modify assignments outside your department");
  }

  const updated = await prisma.facultyStudentAssignment.update({
    where: { id: assignmentId },
    data: {
      isActive: false,
      endedAt: new Date(),
      endReason: reason?.trim() || "Unassigned by administrator",
    },
  });

  await recordAuditLog({
    actorId: actor.id,
    action: "FACULTY_STUDENT_UNMAPPED",
    entityType: "FacultyStudentAssignment",
    entityId: assignmentId,
    metadata: { reason },
  });

  return updated;
}
