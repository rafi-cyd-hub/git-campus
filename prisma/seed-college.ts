import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { provisionCollegeAccounts } from "../src/services/bootstrap.service";

async function main() {
  const defaultPassword = process.env.SEED_DEFAULT_PASSWORD || "";
  if (defaultPassword.length < 8) {
    throw new Error(
      "Set SEED_DEFAULT_PASSWORD (at least 8 characters) before running db:seed-college."
    );
  }

  const result = await provisionCollegeAccounts(null, defaultPassword);
  console.log("Departments ensured:", result.departmentsCount);
  for (const acc of result.accounts) {
    console.log(
      `[${acc.status}] ${acc.role} | ${acc.email} | ${acc.departmentCode ?? "COLLEGE"}`
    );
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
