-- AlterTable
ALTER TABLE "allegedly"."Comment" ADD COLUMN     "parentId" UUID,
ALTER COLUMN "sessionId" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "Comment_parentId_createdAt_idx" ON "allegedly"."Comment"("parentId", "createdAt");

-- AddForeignKey
ALTER TABLE "allegedly"."Comment" ADD CONSTRAINT "Comment_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "allegedly"."Comment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
