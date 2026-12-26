-- Additive only: bookings made before this keep NULL, because their package name was never recorded.
ALTER TABLE "Booking"
  ADD COLUMN "offeringTitleVi" TEXT,
  ADD COLUMN "offeringTitleEn" TEXT;
