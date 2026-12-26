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

const text = { titleVi: 'T', titleEn: 'T', descriptionVi: 'M', descriptionEn: 'D', area: 'A' };
const pack = { titleVi: 'G', titleEn: 'G', unitPriceVnd: 1000, capacity: 1 };

async function slot(capacity) {
  const listing = await supply.createListing({ ...text, category: 'TOUR' });
  const offering = await supply.createOffering(listing.id, { ...pack, capacity });
  await supply.updateListing(listing.id, { status: 'PUBLISHED' });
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

test('a schedule adds only missing times and leaves existing ones alone', options, async () => {
  const { offering, hold, remaining } = await slot(3);
  await hold(2);
  const taken = (await db.inventorySlot.findFirstOrThrow({ where: { offeringId: offering.id } })).dateTime;
  const local = new Date(taken.getTime() + 7 * 3_600_000).toISOString();
  const [from, time] = [local.slice(0, 10), local.slice(11, 16)];
  // The existing slot has seconds, so give it a whole-minute twin to collide with.
  await supply.upsertSlot(offering.id, { dateTime: `${from}T${time}:00+07:00`, capacity: 2, blocked: true });
  const to = new Date(taken.getTime() + 7 * 3_600_000 + 2 * 86_400_000).toISOString().slice(0, 10);
  const schedule = { from, to, weekdays: [0, 1, 2, 3, 4, 5, 6], times: [time], capacity: 1 };
  assert.deepEqual(await supply.scheduleSlots(offering.id, schedule), { created: 2, existing: 1 });
  assert.deepEqual(await supply.scheduleSlots(offering.id, schedule), { created: 0, existing: 3 });
  const kept = await db.inventorySlot.findFirstOrThrow({ where: { offeringId: offering.id, dateTime: new Date(`${from}T${time}:00+07:00`) } });
  assert.deepEqual([kept.capacity, kept.blocked], [2, true]);
  assert.equal(await remaining(), 1);
  await assert.rejects(supply.scheduleSlots(offering.id, { ...schedule, capacity: 4 }));
  await assert.rejects(supply.scheduleSlots('missing', schedule));
});

test('editing a listing keeps required text and can clear photo and position', options, async () => {
  const { id } = await supply.createListing({ category: 'TOUR', titleVi: 'T', titleEn: 'T', area: 'A', imageUrl: 'https://example.com/a.jpg', latitude: 10.2, longitude: 103.9 });
  const changed = await supply.updateListing(id, { titleVi: ' Tên mới ', descriptionEn: '', imageUrl: null, latitude: null, longitude: null });
  assert.deepEqual([changed.titleVi, changed.titleEn, changed.descriptionEn, changed.imageUrl, changed.latitude, changed.longitude], ['Tên mới', 'T', '', null, null, null]);
  await assert.rejects(supply.updateListing(id, { titleEn: '  ' }));
  await assert.rejects(supply.updateListing(id, { latitude: 10.2 }));
  await assert.rejects(supply.updateListing(id, { latitude: 103.9, longitude: 10.2 }));
});

test('a listing goes on sale only when customers can read it in both languages and book it', options, async () => {
  const { id } = await supply.createListing({ ...text, category: 'TOUR', descriptionEn: ' ' });
  const publish = () => supply.updateListing(id, { status: 'PUBLISHED' });
  await assert.rejects(publish(), /descriptionEn, offering/);
  const offering = await supply.createOffering(id, pack);
  await supply.updateOffering(offering.id, { active: false });
  await assert.rejects(publish(), /offering/);
  await supply.updateOffering(offering.id, { active: true });
  await assert.rejects(publish(), /descriptionEn$/);
  // The missing text may arrive in the same request.
  assert.equal((await supply.updateListing(id, { status: 'PUBLISHED', descriptionEn: 'D' })).status, 'PUBLISHED');
  await assert.rejects(supply.updateListing(id, { descriptionVi: '' }), /descriptionVi/);
  assert.equal((await supply.updateListing(id, { status: 'DRAFT', descriptionVi: '' })).descriptionVi, '');
});

test('customers find a listing without typing accents', options, async () => {
  const mark = randomUUID().slice(0, 8);
  const { id } = await supply.createListing({ ...text, category: 'TOUR', titleVi: `Lặn ngắm san hô ${mark}`, area: 'Mũi Ông Đội' });
  await supply.createOffering(id, pack);
  await supply.updateListing(id, { status: 'PUBLISHED' });
  const found = async (query) => (await supply.listings({ query: `${query} ${mark}` })).map((item) => item.id);
  for (const query of ['san ho', 'SAN HÔ', 'lan mui ong doi']) assert.deepEqual(await found(query), [id], query);
  assert.deepEqual(await found('san golf'), []);
});

test('sample listings are neither shown nor bookable unless switched on', options, async (t) => {
  t.after(() => { delete process.env.SHOW_SAMPLE_LISTINGS; });
  const { offering, hold } = await slot(3);
  const { listingId } = offering;
  const listed = async () => (await supply.listings({})).some((item) => item.id === listingId);
  assert.equal(await listed(), true); // no partner reference at all is not a sample
  await supply.updateListing(listingId, { partnerRef: 'DEMO' });
  assert.equal(await listed(), false);
  await assert.rejects(supply.listing(listingId), /not found/);
  await assert.rejects(hold(), /not found/);
  assert.ok((await supply.adminListings()).some((item) => item.id === listingId));
  process.env.SHOW_SAMPLE_LISTINGS = 'true';
  assert.equal(await listed(), true);
  assert.equal((await supply.listing(listingId)).id, listingId);
  await hold();
});

test('views are counted per listing and day, even when many arrive at once', options, async () => {
  const { offering } = await slot(1);
  const { listingId } = offering;
  await Promise.all(Array.from({ length: 20 }, () => supply.recordView(listingId)));
  const views = async (days) => (await supply.views(days)).find((item) => item.listingId === listingId)?.views;
  assert.equal(await views('1'), 20);
  await db.listingView.create({ data: { listingId, day: new Date(Date.now() + 7 * 3_600_000 - 10 * 86_400_000), count: 3 } });
  assert.equal(await views('7'), 20);
  assert.equal(await views('30'), 23);
  for (const bad of ['0', '366', 'x', undefined]) await assert.rejects(async () => supply.views(bad), /days/, String(bad));
  await supply.updateListing(listingId, { status: 'DRAFT' });
  await assert.rejects(supply.recordView(listingId), /not found/);
  await assert.rejects(supply.recordView('missing'), /not found/);
});
