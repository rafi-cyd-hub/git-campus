import { AccountStatus, LoginResult, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  generateSecureToken,
  hashPassword,
  sha256Hex,
  verifyPassword,
} from "@/lib/crypto";
import {
  createDatabaseSession,
  revokeAllUserSessions,
  revokeDatabaseSession,
  SessionUser,
} from "@/lib/auth";
import { recordAuditLog, recordLoginHistory } from "@/lib/audit";
import { checkRateLimit } from "@/lib/rate-limit";
import { ApiError } from "@/lib/api-response";
import { sendPasswordResetEmail } from "@/lib/mailer";
import { getEnv } from "@/lib/env";
import { canAccessDepartment } from "@/lib/rbac";

export async function loginWithPassword(params: {
  email: string;
  password: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  const email = params.email.trim().toLowerCase();
  const rateKey = `login:${params.ipAddress ?? "unknown"}:${email}`;
  const rate = checkRateLimit(rateKey, 10, 15 * 60 * 1000);

  if (!rate.allowed) {
    await recordLoginHistory({
      emailAttempted: email,
      result: LoginResult.FAILED_RATE_LIMITED,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });
    throw new ApiError(
      429,
      "Too many login attempts. Please try again in 15 minutes."
    );
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      name: true,
      email: true,
      passwordHash: true,
      role: true,
      status: true,
      departmentId: true,
      mustChangePassword: true,
    },
  });

  if (!user) {
    await recordLoginHistory({
      emailAttempted: email,
      result: LoginResult.FAILED_INVALID_CREDENTIALS,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });
    throw new ApiError(401, "Invalid email or password");
  }

  if (user.status !== AccountStatus.ACTIVE) {
    await recordLoginHistory({
      userId: user.id,
      emailAttempted: email,
      result: LoginResult.FAILED_INACTIVE_ACCOUNT,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });
    throw new ApiError(
      403,
      "Your account is inactive or suspended. Contact your administrator."
    );
  }

  const valid = await verifyPassword(user.passwordHash, params.password);
  if (!valid) {
    await recordLoginHistory({
      userId: user.id,
      emailAttempted: email,
      result: LoginResult.FAILED_INVALID_CREDENTIALS,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });
    throw new ApiError(401, "Invalid email or password");
  }

  const session = await createDatabaseSession(user.id);

  await Promise.all([
    prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    }),
    recordLoginHistory({
      userId: user.id,
      emailAttempted: email,
      result: LoginResult.SUCCESS,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    }),
  ]);

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      departmentId: user.departmentId,
      mustChangePassword: user.mustChangePassword,
    },
    sessionToken: session.sessionToken,
    expires: session.expires,
  };
}

export async function logoutSession(sessionToken: string | null) {
  if (sessionToken) {
    await revokeDatabaseSession(sessionToken);
  }
}

export async function requestPasswordReset(params: {
  email: string;
  ipAddress?: string | null;
}) {
  const email = params.email.trim().toLowerCase();
  const rate = checkRateLimit(
    `forgot:${params.ipAddress ?? "unknown"}:${email}`,
    5,
    15 * 60 * 1000
  );
  if (!rate.allowed) {
    throw new ApiError(429, "Too many reset requests. Try again later.");
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true, status: true },
  });

  if (!user || user.status !== AccountStatus.ACTIVE) {
    // Do not leak user existence
    return { emailSent: false, accepted: true };
  }

  const rawToken = generateSecureToken(32);
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt,
    },
  });

  const appUrl = getEnv().APP_URL.replace(/\/$/, "");
  const resetUrl = `${appUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;

  const mailResult = await sendPasswordResetEmail({
    to: user.email,
    name: user.name,
    resetUrl,
  });

  await recordAuditLog({
    actorId: user.id,
    action: "PASSWORD_RESET_REQUESTED",
    entityType: "User",
    entityId: user.id,
    ipAddress: params.ipAddress,
  });

  return {
    accepted: true,
    emailSent: mailResult.sent,
    mailWarning: mailResult.reason,
  };
}

export async function resetPasswordWithToken(params: {
  token: string;
  newPassword: string;
  ipAddress?: string | null;
}) {
  const tokenHash = sha256Hex(params.token);
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    include: { user: { select: { id: true, status: true } } },
  });

  if (
    !record ||
    record.usedAt !== null ||
    record.expiresAt < new Date() ||
    record.user.status !== AccountStatus.ACTIVE
  ) {
    throw new ApiError(400, "Invalid or expired password reset token");
  }

  const newHash = await hashPassword(params.newPassword);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { passwordHash: newHash, mustChangePassword: false },
    }),
    prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    prisma.session.deleteMany({
      where: { userId: record.userId },
    }),
  ]);

  await recordAuditLog({
    actorId: record.userId,
    action: "PASSWORD_RESET_COMPLETED",
    entityType: "User",
    entityId: record.userId,
    ipAddress: params.ipAddress,
  });
}

export async function changeUserPassword(params: {
  userId: string;
  currentPassword: string;
  newPassword: string;
  ipAddress?: string | null;
}) {
  const user = await prisma.user.findUnique({
    where: { id: params.userId },
    select: { id: true, passwordHash: true },
  });

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  const valid = await verifyPassword(user.passwordHash, params.currentPassword);
  if (!valid) {
    throw new ApiError(400, "Current password is incorrect");
  }

  const newHash = await hashPassword(params.newPassword);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: newHash, mustChangePassword: false },
  });

  await revokeAllUserSessions(user.id);
  const newSession = await createDatabaseSession(user.id);

  await recordAuditLog({
    actorId: user.id,
    action: "PASSWORD_CHANGED",
    entityType: "User",
    entityId: user.id,
    ipAddress: params.ipAddress,
  });

  return newSession;
}

export async function getLoginHistoryForUser(
  actor: SessionUser,
  targetUserId: string,
  limit = 50
) {
  if (actor.id !== targetUserId) {
    const target = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, departmentId: true, role: true },
    });
    if (!target) {
      throw new ApiError(404, "User not found");
    }
    if (actor.role === Role.STUDENT || actor.role === Role.FACULTY) {
      throw new ApiError(403, "Cannot view another user's login history");
    }
    if (
      actor.role === Role.HOD &&
      !canAccessDepartment(actor, target.departmentId)
    ) {
      throw new ApiError(403, "Cannot view login history outside your department");
    }
  }

  const [history, successCount, lastSuccess] = await Promise.all([
    prisma.appLoginHistory.findMany({
      where: { userId: targetUserId },
      orderBy: { createdAt: "desc" },
      take: limit,
    }),
    prisma.appLoginHistory.count({
      where: { userId: targetUserId, result: LoginResult.SUCCESS },
    }),
    prisma.appLoginHistory.findFirst({
      where: { userId: targetUserId, result: LoginResult.SUCCESS },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    }),
  ]);

  return {
    history,
    successfulLoginCount: successCount,
    lastSuccessfulLoginAt: lastSuccess?.createdAt ?? null,
  };
}
