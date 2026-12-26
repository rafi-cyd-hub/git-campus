import { NextRequest } from "next/server";
import { WebhookProcessingStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { sha256Hex } from "@/lib/crypto";
import { verifyGitHubWebhookSignature } from "@/services/github.service";
import { enqueueSyncJob, JOB_QUEUES } from "@/jobs/queue";
import {
  badRequest,
  handleApiError,
  ok,
  unauthorized,
} from "@/lib/api-response";

const SUPPORTED_EVENTS = new Set([
  "push",
  "pull_request",
  "pull_request_review",
  "issues",
  "membership",
  "repository",
  "release",
  "workflow_run",
]);

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-hub-signature-256");
    const deliveryId = req.headers.get("x-github-delivery");
    const eventType = req.headers.get("x-github-event") ?? "unknown";

    if (!verifyGitHubWebhookSignature(rawBody, signature)) {
      return unauthorized("Invalid GitHub webhook signature");
    }

    if (!deliveryId) {
      return badRequest("Missing X-GitHub-Delivery header");
    }

    // Prevent duplicate webhook processing
    const existing = await prisma.webhookEvent.findUnique({
      where: { deliveryId },
    });
    if (existing) {
      return ok({ duplicate: true, deliveryId });
    }

    const payload = JSON.parse(rawBody) as {
      action?: string;
      repository?: { full_name?: string };
    };

    const isSupported = SUPPORTED_EVENTS.has(eventType);

    const event = await prisma.webhookEvent.create({
      data: {
        deliveryId,
        eventType,
        action: payload.action ?? null,
        payloadHash: sha256Hex(rawBody),
        status: isSupported
          ? WebhookProcessingStatus.QUEUED
          : WebhookProcessingStatus.IGNORED,
      },
    });

    if (isSupported) {
      await enqueueSyncJob({
        jobType: JOB_QUEUES.PROCESS_WEBHOOK,
        targetId: event.id,
        payload: {
          webhookEventId: event.id,
          eventType,
          repoFullName: payload.repository?.full_name,
        },
      });
    }

    return ok({ received: true, deliveryId, queued: isSupported });
  } catch (err) {
    return handleApiError(err);
  }
}
