-- Rebrand to Webond and add creator requests ("can't find them? tell us who").
ALTER TABLE "Setting" ALTER COLUMN "name" SET DEFAULT 'Webond';

CREATE TABLE "CreatorRequest" (
    "id" TEXT NOT NULL,
    "creatorName" TEXT NOT NULL,
    "links" TEXT,
    "purpose" TEXT NOT NULL,
    "budget" TEXT,
    "timeline" TEXT,
    "details" TEXT,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "company" TEXT,
    "status" TEXT NOT NULL DEFAULT 'new',
    "adminNote" TEXT,
    "notifiedAt" TIMESTAMP(3),
    "notifyError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CreatorRequest_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CreatorRequest_status_createdAt_idx" ON "CreatorRequest"("status", "createdAt");
