import { NextRequest } from "next/server";
import { TechCategory } from "@prisma/client";
import { handleApiError, ok } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    await requireAuth();
    const category = req.nextUrl.searchParams.get("category") as TechCategory | null;
    const tags = await prisma.technologyTag.findMany({
      where: category ? { category } : undefined,
      orderBy: { name: "asc" },
      include: {
        _count: { select: { repositories: { where: { isActive: true } } } },
      },
    });
    return ok({ items: tags });
  } catch (err) {
    return handleApiError(err);
  }
}
