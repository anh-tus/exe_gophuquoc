-- CreateTable
CREATE TABLE "supply"."ListingView" (
    "listingId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ListingView_pkey" PRIMARY KEY ("listingId","day")
);

-- AddForeignKey
ALTER TABLE "supply"."ListingView" ADD CONSTRAINT "ListingView_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "supply"."Listing"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
