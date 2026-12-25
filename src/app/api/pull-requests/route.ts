import { NextRequest } from "next/server";
import { Role } from "@prisma/client";
import { handleApiError, ok } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const actor = await requireAuth();
    const repositoryId = req.nextUrl.searchParams.get("repositoryId") ?? undefined;
    const page = Math.max(1, Number(req.nextUrl.searchParams.get("page") ?? 1));
    const pageSize = Math.min(100, Math.max(1, Number(req.nextUrl.searchParams.get("pageSize") ?? 25)));

    const scopeWhere =
      actor.role === Role.STUDENT
        ? { repository: { githubAccount: { student: { userId: actor.id } } } }
        : actor.role === Role.FACULTY
          ? { repository: { githubAccount: { student: { assignments: { some: { isActive: true, faculty: { userId: actor.id } } } } } } }
          : actor.role === Role.HOD
            ? { repository: { githubAccount: { student: { departmentId: actor.departmentId ?? "" } } } }
            : {};

    const where = {
      ...scopeWhere,
      ...(repositoryId ? { repositoryId } : {}),
    };

    const [items, total] = await Promise.all([
      prisma.pullRequest.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { repository: { select: { id: true, name: true, fullName: true } } },
      }),
      prisma.pullRequest.count({ where }),
    ]);

    return ok({ items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) });
  } catch (err) {
    return handleApiError(err);
  }
}
