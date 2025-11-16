import { PrismaClient } from "@prisma/client";

// Singleton Prisma client for the entire server
export const prisma = new PrismaClient();

