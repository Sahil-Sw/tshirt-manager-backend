import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const adminEmail = "admin@example.com";

  const existing = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (existing) {
    console.log("Admin user already exists");
    return;
  }

  const passwordHash = await bcrypt.hash("admin123", 10);

  await prisma.user.create({
    data: {
      email: adminEmail,
      password: passwordHash,
      name: "Admin",
      role: "ADMIN",
      status: "ACTIVE",
    },
  });

  console.log("Seeded initial admin user:", adminEmail, "password: admin123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

