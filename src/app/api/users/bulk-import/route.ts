import { z } from "zod";
import { NextRequest } from "next/server";
import { AcademicYear, Role } from "@prisma/client";
import { handleApiError, ok } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { bulkImportUsers } from "@/services/user.service";

const rowSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  role: z.nativeEnum(Role),
  departmentId: z.string().nullable().optional(),
  employeeId: z.string().optional(),
  designation: z.string().optional(),
  maxCapacity: z.number().int().min(1).max(200).optional(),
  registrationNumber: z.string().optional(),
  academicYear: z.nativeEnum(AcademicYear).optional(),
});

const bulkSchema = z.object({
  users: z.array(rowSchema).min(1).max(500),
});

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth();
    const body = await req.json();
    const parsed = bulkSchema.parse(body);
    const report = await bulkImportUsers(actor, parsed.users);
    return ok(report);
  } catch (err) {
    return handleApiError(err);
  }
}
