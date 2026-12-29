-- AlterTable
ALTER TABLE "allegedly"."CaseFile" ADD COLUMN "viewHash" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "CaseFile_viewHash_key" ON "allegedly"."CaseFile"("viewHash");
