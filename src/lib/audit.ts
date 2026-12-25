import { LoginResult, Prisma } from "@prisma/client";
import { prisma } from "./prisma";

export async function recordAuditLog(params: {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Prisma.InputJsonValue;
  ipAddress?: string | null;
}) {
  return prisma.auditLog.create({
    data: {
      actorId: params.actorId ?? null,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId ?? null,
      metadata: params.metadata,
      ipAddress: params.ipAddress ?? null,
    },
  });
}

export async function recordLoginHistory(params: {
  userId?: string | null;
  emailAttempted: string;
  result: LoginResult;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  return prisma.appLoginHistory.create({
    data: {
      userId: params.userId ?? null,
      emailAttempted: params.emailAttempted.toLowerCase(),
      result: params.result,
      ipAddress: params.ipAddress ?? null,
      userAgent: params.userAgent ?? null,
    },
  });
}
