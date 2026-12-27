-- AlterTable
ALTER TABLE "allegedly"."Gist" ADD COLUMN     "brief" JSONB,
ADD COLUMN     "document" JSONB,
ADD COLUMN     "revision" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "slideCount" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "allegedly"."AssetReference" (
    "gistId" UUID NOT NULL,
    "assetId" UUID NOT NULL,

    CONSTRAINT "AssetReference_pkey" PRIMARY KEY ("gistId","assetId")
);

-- CreateIndex
CREATE INDEX "AssetReference_assetId_idx" ON "allegedly"."AssetReference"("assetId");

-- AddForeignKey
ALTER TABLE "allegedly"."AssetReference" ADD CONSTRAINT "AssetReference_gistId_fkey" FOREIGN KEY ("gistId") REFERENCES "allegedly"."Gist"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "allegedly"."AssetReference" ADD CONSTRAINT "AssetReference_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "allegedly"."Asset"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

