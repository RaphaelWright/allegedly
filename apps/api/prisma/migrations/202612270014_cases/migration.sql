-- CreateTable
CREATE TABLE "allegedly"."CaseFile" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "inviteHash" TEXT,
    "inviteUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CaseFile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "allegedly"."CaseMember" (
    "id" UUID NOT NULL,
    "caseId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "seenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CaseMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "allegedly"."Clue" (
    "id" UUID NOT NULL,
    "caseId" UUID NOT NULL,
    "authorId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "text" TEXT NOT NULL DEFAULT '',
    "assetId" UUID,
    "sure" TEXT NOT NULL,
    "happened" TEXT,
    "x" INTEGER NOT NULL,
    "y" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Clue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "allegedly"."ClueString" (
    "id" UUID NOT NULL,
    "caseId" UUID NOT NULL,
    "fromId" UUID NOT NULL,
    "toId" UUID NOT NULL,
    "label" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "ClueString_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "allegedly"."CaseMessage" (
    "id" UUID NOT NULL,
    "caseId" UUID NOT NULL,
    "authorId" UUID NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CaseMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CaseFile_inviteHash_key" ON "allegedly"."CaseFile"("inviteHash");

-- CreateIndex
CREATE INDEX "CaseFile_ownerId_idx" ON "allegedly"."CaseFile"("ownerId");

-- CreateIndex
CREATE INDEX "CaseMember_userId_idx" ON "allegedly"."CaseMember"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "CaseMember_caseId_userId_key" ON "allegedly"."CaseMember"("caseId", "userId");

-- CreateIndex
CREATE INDEX "Clue_caseId_createdAt_idx" ON "allegedly"."Clue"("caseId", "createdAt");

-- CreateIndex
CREATE INDEX "Clue_authorId_idx" ON "allegedly"."Clue"("authorId");

-- CreateIndex
CREATE INDEX "Clue_assetId_idx" ON "allegedly"."Clue"("assetId");

-- CreateIndex
CREATE INDEX "ClueString_caseId_idx" ON "allegedly"."ClueString"("caseId");

-- CreateIndex
CREATE INDEX "ClueString_toId_idx" ON "allegedly"."ClueString"("toId");

-- CreateIndex
CREATE UNIQUE INDEX "ClueString_fromId_toId_key" ON "allegedly"."ClueString"("fromId", "toId");

-- CreateIndex
CREATE INDEX "CaseMessage_caseId_createdAt_idx" ON "allegedly"."CaseMessage"("caseId", "createdAt");

-- CreateIndex
CREATE INDEX "CaseMessage_authorId_idx" ON "allegedly"."CaseMessage"("authorId");

-- AddForeignKey
ALTER TABLE "allegedly"."CaseFile" ADD CONSTRAINT "CaseFile_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "allegedly"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "allegedly"."CaseMember" ADD CONSTRAINT "CaseMember_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "allegedly"."CaseFile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "allegedly"."CaseMember" ADD CONSTRAINT "CaseMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "allegedly"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "allegedly"."Clue" ADD CONSTRAINT "Clue_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "allegedly"."CaseFile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "allegedly"."Clue" ADD CONSTRAINT "Clue_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "allegedly"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "allegedly"."Clue" ADD CONSTRAINT "Clue_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "allegedly"."Asset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "allegedly"."ClueString" ADD CONSTRAINT "ClueString_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "allegedly"."CaseFile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "allegedly"."ClueString" ADD CONSTRAINT "ClueString_fromId_fkey" FOREIGN KEY ("fromId") REFERENCES "allegedly"."Clue"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "allegedly"."ClueString" ADD CONSTRAINT "ClueString_toId_fkey" FOREIGN KEY ("toId") REFERENCES "allegedly"."Clue"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "allegedly"."CaseMessage" ADD CONSTRAINT "CaseMessage_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "allegedly"."CaseFile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "allegedly"."CaseMessage" ADD CONSTRAINT "CaseMessage_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "allegedly"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

