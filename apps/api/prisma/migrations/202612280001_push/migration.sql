-- CreateTable
CREATE TABLE "allegedly"."PushDevice" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "seenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PushDevice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PushDevice_endpoint_key" ON "allegedly"."PushDevice"("endpoint");

-- CreateIndex
CREATE INDEX "PushDevice_userId_seenAt_idx" ON "allegedly"."PushDevice"("userId", "seenAt");

-- AddForeignKey
ALTER TABLE "allegedly"."PushDevice" ADD CONSTRAINT "PushDevice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "allegedly"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
