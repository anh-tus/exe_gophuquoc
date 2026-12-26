// Needs a disposable database: set SUPPLY_TEST_DATABASE_URL (migrated). Skipped otherwise.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

const url = process.env.SUPPLY_TEST_DATABASE_URL;
if (process.env.CI && !url) throw new Error('SUPPLY_TEST_DATABASE_URL must be set in CI');
const options = { skip: url ? false : 'SUPPLY_TEST_DATABASE_URL is not set' };
let db; let supply;
if (url) {
  process.env.SUPPLY_DATABASE_URL = url;
  db = new (require('../dist/prisma.service').PrismaService)();
  supply = new (require('../dist/supply.service').SupplyService)(db);
}
after(() => db?.$disconnect());

async function slot(capacity) {
  const listing = await supply.createListing({ category: 'TOUR', titleVi: 'T', titleEn: 'T', area: 'A' });
  await supply.updateListing(listing.id, { status: 'PUBLISHED' });
  const offering = await supply.createOffering(listing.id, { titleVi: 'G', titleEn: 'G', unitPriceVnd: 1000, capacity });
  const dateTime = new Date(Date.now() + 86_400_000).toISOString();
  await supply.upsertSlot(offering.id, { dateTime, capacity });
  const remaining = async () => (await supply.listing(listing.id)).offerings[0].slots[0].remaining;
  const hold = (quantity = 1) => supply.createHold({ offeringId: offering.id, dateTime, quantity, idempotencyKey: randomUUID() });
  return { offering, remaining, hold };
}

test('only one of many customers gets the last place', options, async () => {
  const { hold, remaining } = await slot(1);
  const results = await Promise.allSettled(Array.from({ length: 5 }, () => hold()));
  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1);
  assert.equal(await remaining(), 0);
});

test('releasing a confirmed hold returns places and is repeatable', options, async () => {
  const { hold, remaining } = await slot(3);
  const { id, titleVi } = await hold(2);
  assert.equal(titleVi, 'T');
  await supply.transitionHold(id, 'confirm');
  assert.equal(await remaining(), 1);
  assert.equal((await supply.transitionHold(id, 'release')).status, 'RELEASED');
  assert.equal((await supply.transitionHold(id, 'release')).status, 'RELEASED');
  assert.equal(await remaining(), 3);
  await assert.rejects(supply.transitionHold(id, 'confirm'));
});

test('a price change does not alter an existing hold', options, async () => {
  const { offering, hold } = await slot(3);
  const { id } = await hold();
  await supply.updateOffering(offering.id, { unitPriceVnd: 9000 });
  assert.equal((await supply.transitionHold(id, 'confirm')).unitPriceVnd, 1000);
  await assert.rejects(supply.updateOffering(offering.id, { unitPriceVnd: -1 }));
});
