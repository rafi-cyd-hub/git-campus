import { Octokit } from "octokit";
import { SyncJobStatus, WebhookProcessingStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { decryptToken } from "@/lib/crypto";
import {
  runRepositoryTechScan,
  syncGitHubAccount,
} from "@/services/github.service";
import { getJobQueue, JOB_QUEUES } from "./queue";

async function markSyncJob(
  syncJobId: string | undefined,
  status: SyncJobStatus,
  error?: string
) {
  if (!syncJobId) return;
  await prisma.syncJob
    .update({
      where: { id: syncJobId },
      data: {
        status,
        lastError: error ?? null,
        ...(status === SyncJobStatus.RUNNING ? { startedAt: new Date() } : {}),
        ...(status === SyncJobStatus.COMPLETED || status === SyncJobStatus.FAILED
          ? { completedAt: new Date() }
          : {}),
        ...(status === SyncJobStatus.RUNNING ? { attempts: { increment: 1 } } : {}),
      },
    })
    .catch(() => {});
}

export async function startBackgroundWorkers() {
  const boss = await getJobQueue();
  if (!boss) {
    console.warn("[CAMPUSGIT Worker] DATABASE_URL missing, workers not started.");
    return;
  }

  for (const q of Object.values(JOB_QUEUES)) {
    await boss.createQueue(q).catch(() => {});
  }

  await boss.work<{ githubAccountId: string; syncJobId?: string }>(
    JOB_QUEUES.SYNC_GITHUB_ACCOUNT,
    async (jobs) => {
      for (const job of jobs) {
        const { githubAccountId, syncJobId } = job.data;
        await markSyncJob(syncJobId, SyncJobStatus.RUNNING);
        try {
          await syncGitHubAccount(githubAccountId);
          await markSyncJob(syncJobId, SyncJobStatus.COMPLETED);
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Sync failed";
          await markSyncJob(syncJobId, SyncJobStatus.FAILED, msg);
          throw err;
        }
      }
    }
  );

  await boss.work<{ repositoryId: string; syncJobId?: string }>(
    JOB_QUEUES.SCAN_REPOSITORY_TECH,
    async (jobs) => {
      for (const job of jobs) {
        const { repositoryId, syncJobId } = job.data;
        await markSyncJob(syncJobId, SyncJobStatus.RUNNING);
        try {
          const repo = await prisma.repository.findUnique({
            where: { id: repositoryId },
            include: { githubAccount: true },
          });
          if (!repo?.githubAccount.encryptedAccessToken) {
            throw new Error("Repository GitHub token unavailable");
          }
          const token = decryptToken(repo.githubAccount.encryptedAccessToken);
          const octokit = new Octokit({ auth: token });
          const [owner, repoName] = repo.fullName.split("/");
          await runRepositoryTechScan(
            octokit,
            repo.id,
            owner || repo.githubAccount.githubUsername,
            repoName || repo.name,
            "MANUAL_OR_WEBHOOK"
          );
          await markSyncJob(syncJobId, SyncJobStatus.COMPLETED);
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Scan failed";
          await markSyncJob(syncJobId, SyncJobStatus.FAILED, msg);
          throw err;
        }
      }
    }
  );

  await boss.work<{
    webhookEventId: string;
    eventType: string;
    repoFullName?: string;
    syncJobId?: string;
  }>(JOB_QUEUES.PROCESS_WEBHOOK, async (jobs) => {
    for (const job of jobs) {
      const { webhookEventId, repoFullName, syncJobId } = job.data;
      await markSyncJob(syncJobId, SyncJobStatus.RUNNING);
      try {
        if (repoFullName) {
          const repo = await prisma.repository.findFirst({
            where: { fullName: repoFullName },
            select: { githubAccountId: true },
          });
          if (repo) {
            await syncGitHubAccount(repo.githubAccountId);
          }
        }
        await prisma.webhookEvent.update({
          where: { id: webhookEventId },
          data: {
            status: WebhookProcessingStatus.PROCESSED,
            processedAt: new Date(),
          },
        });
        await markSyncJob(syncJobId, SyncJobStatus.COMPLETED);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Webhook processing failed";
        await prisma.webhookEvent.update({
          where: { id: webhookEventId },
          data: {
            status: WebhookProcessingStatus.FAILED,
            errorMessage: msg,
          },
        });
        await markSyncJob(syncJobId, SyncJobStatus.FAILED, msg);
        throw err;
      }
    }
  });

  // Scheduled synchronization every 6 hours to recover missed webhook events
  await boss
    .schedule(JOB_QUEUES.SCHEDULED_SYNC, "0 */6 * * *", {})
    .catch(() => {});

  await boss.work(JOB_QUEUES.SCHEDULED_SYNC, async () => {
    const accounts = await prisma.gitHubAccount.findMany({
      where: { status: "CONNECTED" },
      select: { id: true },
    });
    for (const acc of accounts) {
      await boss.send(JOB_QUEUES.SYNC_GITHUB_ACCOUNT, {
        githubAccountId: acc.id,
      });
    }
  });
}
