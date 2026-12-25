-- AlterTable
ALTER TABLE "Booking"
  ADD COLUMN "listingId" TEXT,
  ADD COLUMN "titleVi" TEXT,
  ADD COLUMN "titleEn" TEXT,
  ADD COLUMN "contactName" TEXT,
  ADD COLUMN "contactPhone" TEXT,
  ADD COLUMN "note" TEXT,
  ADD COLUMN "cancelReason" TEXT,
  ADD COLUMN "cancelledBy" TEXT,
  ADD COLUMN "holdReleasePending" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "Booking_holdReleasePending_idx" ON "Booking"("holdReleasePending");
