import { AccountStatus, Role } from "@prisma/client";
import { prisma } from "./prisma";
import { hashPassword } from "./crypto";

export async function hasAnySuperAdmin(): Promise<boolean> {
  const count = await prisma.user.count({
    where: { role: Role.SUPER_ADMIN },
  });
  return count > 0;
}

export async function createInitialSuperAdmin(params: {
  name: string;
  email: string;
  password: string;
}) {
  const exists = await hasAnySuperAdmin();
  if (exists) {
    throw new Error("Initial Super Admin has already been configured.");
  }

  const passwordHash = await hashPassword(params.password);
  return prisma.user.create({
    data: {
      name: params.name.trim(),
      email: params.email.trim().toLowerCase(),
      passwordHash,
      role: Role.SUPER_ADMIN,
      status: AccountStatus.ACTIVE,
      mustChangePassword: false,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      createdAt: true,
    },
  });
}
