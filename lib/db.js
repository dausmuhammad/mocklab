import { PrismaClient } from "@prisma/client";
const globalForPrisma = globalThis;
export const db = globalForPrisma.mocklabDb || new PrismaClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.mocklabDb = db;
