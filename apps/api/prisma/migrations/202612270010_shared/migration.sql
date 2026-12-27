-- AlterTable
ALTER TABLE "allegedly"."GuestSession" ADD COLUMN     "finished" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "keptAt" TIMESTAMP(3),
ADD COLUMN     "slideKey" TEXT,
ADD COLUMN     "userId" UUID;

-- CreateIndex
CREATE INDEX "GuestSession_userId_keptAt_idx" ON "allegedly"."GuestSession"("userId", "keptAt");

-- AddForeignKey
ALTER TABLE "allegedly"."GuestSession" ADD CONSTRAINT "GuestSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "allegedly"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
