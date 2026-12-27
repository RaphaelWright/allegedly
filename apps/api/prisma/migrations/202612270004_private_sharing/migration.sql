-- AlterTable
ALTER TABLE "allegedly"."Gist" ADD COLUMN     "publishedId" UUID;

-- CreateTable
CREATE TABLE "allegedly"."StoryVersion" (
    "id" UUID NOT NULL,
    "gistId" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "document" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StoryVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "allegedly"."Invitation" (
    "id" UUID NOT NULL,
    "gistId" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "pinHash" TEXT,
    "failedPins" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Invitation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "allegedly"."GuestSession" (
    "id" UUID NOT NULL,
    "invitationId" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GuestSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StoryVersion_gistId_number_key" ON "allegedly"."StoryVersion"("gistId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "Invitation_tokenHash_key" ON "allegedly"."Invitation"("tokenHash");

-- CreateIndex
CREATE INDEX "Invitation_gistId_createdAt_idx" ON "allegedly"."Invitation"("gistId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "GuestSession_tokenHash_key" ON "allegedly"."GuestSession"("tokenHash");

-- CreateIndex
CREATE INDEX "GuestSession_invitationId_expiresAt_idx" ON "allegedly"."GuestSession"("invitationId", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "Gist_publishedId_key" ON "allegedly"."Gist"("publishedId");

-- AddForeignKey
ALTER TABLE "allegedly"."Gist" ADD CONSTRAINT "Gist_publishedId_fkey" FOREIGN KEY ("publishedId") REFERENCES "allegedly"."StoryVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "allegedly"."StoryVersion" ADD CONSTRAINT "StoryVersion_gistId_fkey" FOREIGN KEY ("gistId") REFERENCES "allegedly"."Gist"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "allegedly"."Invitation" ADD CONSTRAINT "Invitation_gistId_fkey" FOREIGN KEY ("gistId") REFERENCES "allegedly"."Gist"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "allegedly"."GuestSession" ADD CONSTRAINT "GuestSession_invitationId_fkey" FOREIGN KEY ("invitationId") REFERENCES "allegedly"."Invitation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

