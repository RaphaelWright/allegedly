-- AlterTable
ALTER TABLE "allegedly"."Invitation" ADD COLUMN     "watermark" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "allegedly"."Report" ADD COLUMN     "code" TEXT,
ADD COLUMN     "guestId" UUID,
ADD COLUMN     "place" TEXT;

-- CreateIndex
CREATE INDEX "Report_guestId_idx" ON "allegedly"."Report"("guestId");

-- AddForeignKey
ALTER TABLE "allegedly"."Report" ADD CONSTRAINT "Report_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "allegedly"."GuestSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;
