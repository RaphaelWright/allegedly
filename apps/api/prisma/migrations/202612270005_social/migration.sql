-- DropIndex
DROP INDEX "allegedly"."GuestSession_invitationId_expiresAt_idx";

-- AlterTable
ALTER TABLE "allegedly"."GuestSession" ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "name" TEXT;

-- CreateTable
CREATE TABLE "allegedly"."PollVote" (
    "sessionId" UUID NOT NULL,
    "gistId" UUID NOT NULL,
    "pollKey" TEXT NOT NULL,
    "optionId" TEXT NOT NULL,

    CONSTRAINT "PollVote_pkey" PRIMARY KEY ("sessionId","pollKey")
);

-- CreateTable
CREATE TABLE "allegedly"."Reaction" (
    "sessionId" UUID NOT NULL,
    "gistId" UUID NOT NULL,
    "slideKey" TEXT NOT NULL,
    "sticker" TEXT NOT NULL,

    CONSTRAINT "Reaction_pkey" PRIMARY KEY ("sessionId","slideKey","sticker")
);

-- CreateTable
CREATE TABLE "allegedly"."Comment" (
    "id" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "gistId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Comment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PollVote_gistId_pollKey_idx" ON "allegedly"."PollVote"("gistId", "pollKey");

-- CreateIndex
CREATE INDEX "Reaction_gistId_slideKey_idx" ON "allegedly"."Reaction"("gistId", "slideKey");

-- CreateIndex
CREATE INDEX "Comment_gistId_createdAt_idx" ON "allegedly"."Comment"("gistId", "createdAt");

-- CreateIndex
CREATE INDEX "Comment_sessionId_idx" ON "allegedly"."Comment"("sessionId");

-- CreateIndex
CREATE INDEX "GuestSession_invitationId_createdAt_idx" ON "allegedly"."GuestSession"("invitationId", "createdAt");

-- AddForeignKey
ALTER TABLE "allegedly"."PollVote" ADD CONSTRAINT "PollVote_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "allegedly"."GuestSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "allegedly"."PollVote" ADD CONSTRAINT "PollVote_gistId_fkey" FOREIGN KEY ("gistId") REFERENCES "allegedly"."Gist"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "allegedly"."Reaction" ADD CONSTRAINT "Reaction_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "allegedly"."GuestSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "allegedly"."Reaction" ADD CONSTRAINT "Reaction_gistId_fkey" FOREIGN KEY ("gistId") REFERENCES "allegedly"."Gist"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "allegedly"."Comment" ADD CONSTRAINT "Comment_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "allegedly"."GuestSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "allegedly"."Comment" ADD CONSTRAINT "Comment_gistId_fkey" FOREIGN KEY ("gistId") REFERENCES "allegedly"."Gist"("id") ON DELETE CASCADE ON UPDATE CASCADE;

