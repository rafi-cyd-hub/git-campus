import { z } from "zod";
import { NextRequest } from "next/server";
import { created, handleApiError, ok } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requestManualRepositoryScan } from "@/services/repository.service";

const scanSchema = z.object({
  repositoryId: z.string().min(1),
});

export async function GET(req: NextRequest) {
  try {
    await requireAuth();
    const repositoryId = req.nextUrl.searchParams.get("repositoryId") ?? undefined;
    const scans = await prisma.repositoryScan.findMany({
      where: repositoryId ? { repositoryId } : undefined,
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { repository: { select: { id: true, fullName: true } } },
    });
    return ok({ items: scans });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth();
    const body = await req.json();
    const { repositoryId } = scanSchema.parse(body);
    const job = await requestManualRepositoryScan(actor, repositoryId);
    return created({ syncJob: job });
  } catch (err) {
    return handleApiError(err);
  }
}
