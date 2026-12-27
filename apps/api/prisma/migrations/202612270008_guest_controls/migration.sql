-- AlterTable
ALTER TABLE "allegedly"."Invitation" ADD COLUMN     "approval" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "comments" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "reactions" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "allegedly"."GuestSession" ADD COLUMN     "removedAt" TIMESTAMP(3),
ADD COLUMN     "waiting" BOOLEAN NOT NULL DEFAULT false;
