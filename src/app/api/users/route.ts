import { z } from "zod";
import { NextRequest } from "next/server";
import { AcademicYear, AccountStatus, Role } from "@prisma/client";
import { created, handleApiError, ok } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { createUserAccount, listUsers } from "@/services/user.service";

const createUserSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().trim().min(3).max(150),
  password: z.string().min(6).max(128),
  role: z.nativeEnum(Role),
  departmentId: z.string().nullable().optional(),
  employeeId: z.string().optional(),
  designation: z.string().optional(),
  maxCapacity: z.number().int().min(1).max(200).optional(),
  githubUsername: z.string().max(100).optional(),
  registrationNumber: z.string().optional(),
  academicYear: z.nativeEnum(AcademicYear).optional(),
  batch: z.string().max(32).optional(),
  section: z.string().max(16).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const actor = await requireAuth();
    const sp = req.nextUrl.searchParams;
    const data = await listUsers(actor, {
      search: sp.get("search") ?? undefined,
      role: (sp.get("role") as Role) || undefined,
      departmentId: sp.get("departmentId") ?? undefined,
      status: (sp.get("status") as AccountStatus) || undefined,
      academicYear: (sp.get("academicYear") as AcademicYear) || undefined,
      page: Number(sp.get("page") ?? 1),
      pageSize: Number(sp.get("pageSize") ?? 20),
    });
    return ok(data);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth();
    const body = await req.json();
    const input = createUserSchema.parse(body);
    const user = await createUserAccount(actor, input);
    return created(user);
  } catch (err) {
    return handleApiError(err);
  }
}
