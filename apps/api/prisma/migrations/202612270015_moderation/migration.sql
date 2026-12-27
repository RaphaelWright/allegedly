-- AlterTable
ALTER TABLE "allegedly"."User" ADD COLUMN     "suspendedAt" TIMESTAMP(3),
ADD COLUMN     "suspendedReason" TEXT;

-- AlterTable
ALTER TABLE "allegedly"."Gist" ADD COLUMN     "removedAt" TIMESTAMP(3),
ADD COLUMN     "removedReason" TEXT;

-- CreateTable
CREATE TABLE "allegedly"."Report" (
    "id" UUID NOT NULL,
    "gistId" UUID,
    "version" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "details" TEXT NOT NULL,
    "aboutMe" BOOLEAN NOT NULL,
    "urgent" BOOLEAN NOT NULL DEFAULT false,
    "email" TEXT,
    "outcome" TEXT,
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Report_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "allegedly"."AdminAction" (
    "id" UUID NOT NULL,
    "admin" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "gistId" UUID,
    "userId" UUID,
    "reportId" UUID,
    "versionId" UUID,
    "why" TEXT,
    "note" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminAction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Report_closedAt_urgent_createdAt_idx" ON "allegedly"."Report"("closedAt", "urgent", "createdAt");

-- CreateIndex
CREATE INDEX "Report_gistId_idx" ON "allegedly"."Report"("gistId");

-- CreateIndex
CREATE INDEX "AdminAction_createdAt_idx" ON "allegedly"."AdminAction"("createdAt");

-- CreateIndex
CREATE INDEX "AdminAction_gistId_createdAt_idx" ON "allegedly"."AdminAction"("gistId", "createdAt");

-- CreateIndex
CREATE INDEX "AdminAction_userId_createdAt_idx" ON "allegedly"."AdminAction"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "AdminAction_reportId_idx" ON "allegedly"."AdminAction"("reportId");

-- AddForeignKey
ALTER TABLE "allegedly"."Report" ADD CONSTRAINT "Report_gistId_fkey" FOREIGN KEY ("gistId") REFERENCES "allegedly"."Gist"("id") ON DELETE SET NULL ON UPDATE CASCADE;

