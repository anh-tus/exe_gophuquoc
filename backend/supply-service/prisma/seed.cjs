// Fills a LOCAL database with illustrative listings and 30 days of slots.
// Every row is tagged partnerRef=DEMO so clients can label it as sample data.
const { PrismaClient } = require('../generated/client');
const rows = require('./seed-data.json');

const url = process.env.SUPPLY_DATABASE_URL;
const host = url ? new URL(url).hostname : '';
if (!['localhost', '127.0.0.1'].includes(host)) {
  console.error('Refusing to seed: SUPPLY_DATABASE_URL must point to localhost.');
  process.exit(1);
}

const DAYS = 30;
const db = new PrismaClient();

/** YYYY-MM-DD in Phu Quoc time, `offset` days from today. */
const localDate = (offset) => new Date(Date.now() + 7 * 3_600_000 + offset * 86_400_000).toISOString().slice(0, 10);

async function main() {
  for (const { id, offering, ...listing } of rows) {
    // Create-only: re-running adds new days without undoing edits made in the portal.
    await db.listing.upsert({ where: { id }, update: {}, create: { id, ...listing, partnerRef: 'DEMO', status: 'PUBLISHED', publishedAt: new Date() } });
    const offeringId = `${id}-standard`;
    const { hours, ...terms } = offering;
    const saved = await db.offering.upsert({ where: { id: offeringId }, update: {}, create: { id: offeringId, listingId: id, titleVi: 'Gói tiêu chuẩn', titleEn: 'Standard', minGuests: 1, cancellation: 'FLEXIBLE', ...terms } });
    const data = [];
    for (let day = 1; day <= DAYS; day += 1) {
      for (const hour of hours) data.push({ offeringId, dateTime: new Date(`${localDate(day)}T${hour}:00+07:00`), capacity: saved.capacity });
    }
    await db.inventorySlot.createMany({ data, skipDuplicates: true });
  }
  console.log(`Seeded ${rows.length} sample listings, ${await db.inventorySlot.count()} slots in total.`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => db.$disconnect());
