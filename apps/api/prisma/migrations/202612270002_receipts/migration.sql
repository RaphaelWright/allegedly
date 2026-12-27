-- CreateTable
CREATE TABLE "allegedly"."Asset" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "label" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "bytes" INTEGER NOT NULL,
    "readyKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Asset_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Asset_readyKey_key" ON "allegedly"."Asset"("readyKey");

-- CreateIndex
CREATE INDEX "Asset_ownerId_createdAt_idx" ON "allegedly"."Asset"("ownerId", "createdAt");

-- AddForeignKey
ALTER TABLE "allegedly"."Asset" ADD CONSTRAINT "Asset_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "allegedly"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

