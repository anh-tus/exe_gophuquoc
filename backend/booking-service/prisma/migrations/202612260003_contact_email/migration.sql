-- Where the answer to a booking is sent, and in which language. Empty on older bookings.
ALTER TABLE "Booking" ADD COLUMN "contactEmail" TEXT;
ALTER TABLE "Booking" ADD COLUMN "contactLocale" TEXT;
