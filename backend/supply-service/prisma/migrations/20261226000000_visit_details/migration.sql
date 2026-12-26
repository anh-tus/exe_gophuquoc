-- Additive only: existing rows keep NULL / empty, which clients show as "not known yet".
ALTER TABLE "supply"."Listing"
  ADD COLUMN "meetingPointVi" TEXT,
  ADD COLUMN "meetingPointEn" TEXT,
  ADD COLUMN "minAge" INTEGER;

ALTER TABLE "supply"."Offering"
  ADD COLUMN "includesVi" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "includesEn" TEXT[] DEFAULT ARRAY[]::TEXT[];
