import "dotenv/config";
import { AccountStatus, Role } from "@prisma/client";
import { prisma } from "../src/lib/prisma";
import { hashPassword } from "../src/lib/crypto";

async function main() {
  const email = (process.env.SEED_ADMIN_USERNAME || "").trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD || "";
  const name = (process.env.SEED_ADMIN_NAME || "Super Admin").trim();

  if (!email || !password) {
    throw new Error(
      "Set SEED_ADMIN_USERNAME and SEED_ADMIN_PASSWORD environment variables before running db:seed (or use /setup in the browser)."
    );
  }

  if (password.length < 8) {
    throw new Error("SEED_ADMIN_PASSWORD must be at least 8 characters.");
  }

  console.log("Provisioning RGMCET CAMPUSGIT Super Admin account...");
  const passwordHash = await hashPassword(password);

  const admin = await prisma.user.upsert({
    where: { email },
    create: {
      name,
      email,
      passwordHash,
      role: Role.SUPER_ADMIN,
      status: AccountStatus.ACTIVE,
      mustChangePassword: false,
    },
    update: {
      passwordHash,
      role: Role.SUPER_ADMIN,
      status: AccountStatus.ACTIVE,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
    },
  });

  console.log("Super Admin provisioned:", admin.email, `(${admin.role})`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
