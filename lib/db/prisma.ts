import { PrismaClient } from "@prisma/client";
import { configureSharedPreviewDatabase } from "./preview-database-env";

configureSharedPreviewDatabase(process.env);

// Singleton — avoids exhausting Postgres connections during Next.js hot reload.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
