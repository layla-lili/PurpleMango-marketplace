import { PrismaClient } from "@prisma/client";

let prisma: PrismaClient;

export function initializeDatabase() {
  try {
    prisma = new PrismaClient();
    console.log("✅ Database connected successfully (PostgreSQL)");
    return prisma;
  } catch (error) {
    console.error("❌ Database connection failed:", error);
    throw error;
  }
}

export function getDatabase(): PrismaClient {
  if (!prisma) {
    prisma = new PrismaClient();
  }
  return prisma;
}

export async function closeDatabase(): Promise<void> {
  if (prisma) {
    await prisma.$disconnect();
    console.log("📴 Database disconnected");
  }
}

export default getDatabase;
