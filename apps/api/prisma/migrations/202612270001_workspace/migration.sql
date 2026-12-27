-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "allegedly";

-- CreateTable
CREATE TABLE "allegedly"."User" (
    "id" UUID NOT NULL,
    "subject" TEXT NOT NULL,
    "username" TEXT,
    "displayName" TEXT,
    "aesthetic" TEXT,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "allegedly"."Gist" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Gist_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_subject_key" ON "allegedly"."User"("subject");

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "allegedly"."User"("username");

-- CreateIndex
CREATE INDEX "Gist_ownerId_updatedAt_idx" ON "allegedly"."Gist"("ownerId", "updatedAt");

-- AddForeignKey
ALTER TABLE "allegedly"."Gist" ADD CONSTRAINT "Gist_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "allegedly"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

