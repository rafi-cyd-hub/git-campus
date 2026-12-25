import { z } from "zod";
import { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { requirePermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isGitHubConfigured } from "@/lib/env";

const settingSchema = z.object({
  key: z.string().min(2).max(100),
  value: z.string().max(1000),
});

export async function GET() {
  try {
    await requirePermission("admin:system_health");

    let databaseConnected = false;
    try {
      await prisma.$queryRaw`SELECT 1`;
      databaseConnected = true;
    } catch {
      databaseConnected = false;
    }

    const [failedSyncJobs, recentWebhooks, settings, auditLogs] =
      await Promise.all([
        prisma.syncJob.findMany({
          where: { status: "FAILED" },
          orderBy: { updatedAt: "desc" },
          take: 25,
        }),
        prisma.webhookEvent.findMany({
          orderBy: { receivedAt: "desc" },
          take: 20,
        }),
        prisma.appSetting.findMany({ orderBy: { key: "asc" } }),
        prisma.auditLog.findMany({
          orderBy: { createdAt: "desc" },
          take: 30,
          include: { actor: { select: { name: true, email: true, role: true } } },
        }),
      ]);

    return ok({
      databaseConnected,
      githubConfigured: isGitHubConfigured(),
      emailConfigured: Boolean(
        process.env.EMAIL_SERVER &&
          !process.env.EMAIL_SERVER.includes("smtp.example.com")
      ),
      failedSyncJobs,
      recentWebhooks,
      settings,
      auditLogs,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requirePermission("admin:settings");
    const body = await req.json();
    const { key, value } = settingSchema.parse(body);
    const updated = await prisma.appSetting.upsert({
      where: { key },
      create: { key, value, updatedById: actor.id },
      update: { value, updatedById: actor.id },
    });
    return ok(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
