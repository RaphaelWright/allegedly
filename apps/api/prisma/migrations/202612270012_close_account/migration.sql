-- CreateTable
CREATE TABLE "allegedly"."ClosedAccount" (
    "subjectHash" TEXT NOT NULL,
    "closedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClosedAccount_pkey" PRIMARY KEY ("subjectHash")
);

-- CreateTable
CREATE TABLE "allegedly"."Leftover" (
    "key" TEXT NOT NULL,
    "after" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Leftover_pkey" PRIMARY KEY ("key")
);

