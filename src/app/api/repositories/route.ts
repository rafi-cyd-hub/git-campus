import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { listRepositories } from "@/services/repository.service";

export async function GET(req: NextRequest) {
  try {
    const actor = await requireAuth();
    const sp = req.nextUrl.searchParams;
    const vis = sp.get("visibility");
    const arch = sp.get("archived");
    const sortBy = sp.get("sortBy");
    const data = await listRepositories(actor, {
      search: sp.get("search") ?? undefined,
      language: sp.get("language") ?? undefined,
      visibility:
        vis === "public" || vis === "private" ? vis : undefined,
      archived:
        arch === "active" || arch === "archived" ? arch : undefined,
      studentId: sp.get("studentId") ?? undefined,
      departmentId: sp.get("departmentId") ?? undefined,
      sortBy:
        sortBy === "stars" || sortBy === "name" || sortBy === "updated"
          ? sortBy
          : undefined,
      page: Number(sp.get("page") ?? 1),
      pageSize: Number(sp.get("pageSize") ?? 12),
    });
    return ok(data);
  } catch (err) {
    return handleApiError(err);
  }
}
