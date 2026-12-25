import { PgBoss } from "pg-boss";
import { SyncJobStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const JOB_QUEUES = {
  SYNC_GITHUB_ACCOUNT: "sync-github-account",
  SCAN_REPOSITORY_TECH: "scan-repository-tech",
  PROCESS_WEBHOOK: "process-github-webhook",
  SCHEDULED_SYNC: "scheduled-github-sync",
} as const;

let bossInstance: PgBoss | null = null;

export async function getJobQueue(): Promise<PgBoss | null> {
  if (!process.env.DATABASE_URL) {
    return null;
  }
  if (bossInstance) {
    return bossInstance;
  }

  const boss = new PgBoss(process.env.DATABASE_URL);
  boss.on("error", (err) => {
    console.error("[pg-boss error]", err);
  });

  await boss.start();
  bossInstance = boss;
  return bossInstance;
}

export async function enqueueSyncJob(params: {
  jobType: string;
  targetId: string;
  payload: Record<string, unknown>;
}) {
  const syncRecord = await prisma.syncJob.create({
    data: {
      jobType: params.jobType,
      targetId: params.targetId,
      status: SyncJobStatus.QUEUED,
    },
  });

  try {
    const boss = await getJobQueue();
    if (boss) {
      await boss.createQueue(params.jobType).catch(() => {});
      const jobId = await boss.send(
        params.jobType,
        { ...params.payload, syncJobId: syncRecord.id },
        { retryLimit: 3, retryDelay: 60 }
      );
      if (jobId) {
        await prisma.syncJob.update({
          where: { id: syncRecord.id },
          data: { pgBossJobId: jobId },
        });
      }
    }
  } catch (err) {
    await prisma.syncJob.update({
      where: { id: syncRecord.id },
      data: {
        status: SyncJobStatus.FAILED,
        lastError:
          err instanceof Error ? err.message : "Failed to enqueue pg-boss job",
      },
    });
  }

  return syncRecord;
}
