ALTER TABLE "User" ALTER COLUMN "passwordHash" DROP NOT NULL;
ALTER TABLE "User" ADD COLUMN "ldapId" TEXT;
CREATE UNIQUE INDEX "User_ldapId_key" ON "User"("ldapId");
