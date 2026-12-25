import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { cookies, headers } from "next/headers";
import { prisma } from "./prisma";
import { AccountStatus, Role } from "@prisma/client";
import { AuthActor, hasPermission, Permission } from "./rbac";
import { ApiError } from "./api-response";
import { generateSecureToken } from "./crypto";

export const SESSION_COOKIE_NAME =
  process.env.NODE_ENV === "production"
    ? "__Secure-authjs.session-token"
    : "authjs.session-token";

export const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60; // 30 days

export const { handlers, auth, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma) as never,
  session: {
    strategy: "database",
    maxAge: SESSION_MAX_AGE_SECONDS,
  },
  pages: {
    signIn: "/login",
  },
  providers: [],
  callbacks: {
    async session({ session, user }) {
      if (session.user && user) {
        const dbUser = await prisma.user.findUnique({
          where: { id: user.id },
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            status: true,
            departmentId: true,
            mustChangePassword: true,
          },
        });
        if (!dbUser || dbUser.status !== AccountStatus.ACTIVE) {
          throw new Error("Account is inactive");
        }
        Object.assign(session.user, {
          id: dbUser.id,
          role: dbUser.role,
          status: dbUser.status,
          departmentId: dbUser.departmentId,
          mustChangePassword: dbUser.mustChangePassword,
        });
      }
      return session;
    },
  },
});

export interface SessionUser extends AuthActor {
  status: AccountStatus;
  mustChangePassword: boolean;
}

export async function createDatabaseSession(userId: string): Promise<{
  sessionToken: string;
  expires: Date;
}> {
  const sessionToken = generateSecureToken(32);
  const expires = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);

  await prisma.session.create({
    data: {
      sessionToken,
      userId,
      expires,
    },
  });

  return { sessionToken, expires };
}

export async function revokeDatabaseSession(sessionToken: string): Promise<void> {
  await prisma.session.deleteMany({
    where: { sessionToken },
  });
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  await prisma.session.deleteMany({
    where: { userId },
  });
}

export async function getSessionCookieToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return (
    cookieStore.get(SESSION_COOKIE_NAME)?.value ??
    cookieStore.get("authjs.session-token")?.value ??
    cookieStore.get("__Secure-authjs.session-token")?.value ??
    null
  );
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const sessionToken = await getSessionCookieToken();
  if (!sessionToken) {
    return null;
  }

  const dbSession = await prisma.session.findUnique({
    where: { sessionToken },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          status: true,
          departmentId: true,
          mustChangePassword: true,
        },
      },
    },
  });

  if (!dbSession || dbSession.expires < new Date()) {
    if (dbSession) {
      await prisma.session
        .delete({ where: { id: dbSession.id } })
        .catch(() => {});
    }
    return null;
  }

  if (dbSession.user.status !== AccountStatus.ACTIVE) {
    return null;
  }

  return {
    id: dbSession.user.id,
    name: dbSession.user.name,
    email: dbSession.user.email,
    role: dbSession.user.role,
    status: dbSession.user.status,
    departmentId: dbSession.user.departmentId,
    mustChangePassword: dbSession.user.mustChangePassword,
  };
}

export async function requireAuth(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new ApiError(401, "Authentication required");
  }
  return user;
}

export async function requirePermission(
  permission: Permission
): Promise<SessionUser> {
  const user = await requireAuth();
  if (!hasPermission(user.role, permission)) {
    throw new ApiError(403, "Insufficient permissions");
  }
  return user;
}

export async function requireRoles(roles: Role[]): Promise<SessionUser> {
  const user = await requireAuth();
  if (!roles.includes(user.role)) {
    throw new ApiError(403, "Insufficient role permissions");
  }
  return user;
}

export async function getRequestClientInfo(): Promise<{
  ipAddress: string | null;
  userAgent: string | null;
}> {
  try {
    const hdrs = await headers();
    const forwarded = hdrs.get("x-forwarded-for");
    const ipAddress = forwarded
      ? forwarded.split(",")[0]?.trim() ?? null
      : hdrs.get("x-real-ip");
    const userAgent = hdrs.get("user-agent");
    return { ipAddress, userAgent };
  } catch {
    return { ipAddress: null, userAgent: null };
  }
}
