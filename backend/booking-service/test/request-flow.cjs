// Needs a disposable database: set BOOKING_TEST_DATABASE_URL (migrated). Skipped otherwise.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { parseSlotRequest } = require('../dist/request-input');

const valid = () => ({ offeringId: 'o1', startsAt: new Date(Date.now() + 86_400_000).toISOString(), quantity: 2, contactName: ' Lan ', contactPhone: '+84 912 345 678' });

test('slot request needs a future time, quantity and usable contact', () => {
  const parsed = parseSlotRequest(valid());
  assert.equal(parsed.contactName, 'Lan');
  assert.equal(parsed.contactPhone, '+84912345678');
  for (const bad of [{ startsAt: '2020-01-01T00:00:00Z' }, { quantity: 0 }, { quantity: 1.5 }, { contactName: ' ' }, { contactPhone: '123' }, { note: 'x'.repeat(501) }, { offeringId: '' }]) {
    assert.throws(() => parseSlotRequest({ ...valid(), ...bad }), JSON.stringify(bad));
  }
});

const url = process.env.BOOKING_TEST_DATABASE_URL;
if (process.env.CI && !url) throw new Error('BOOKING_TEST_DATABASE_URL must be set in CI');
const options = { skip: url ? false : 'BOOKING_TEST_DATABASE_URL is not set' };
let db; let bookings; let holds; let supplyDown; const realFetch = global.fetch;

before(() => {
  if (!url) return;
  process.env.BOOKING_DATABASE_URL = url;
  process.env.SUPPLY_SERVICE_URL = 'http://supply.test';
  process.env.INTERNAL_SERVICE_KEY = 'k';
  const { PrismaService } = require('../dist/prisma.service');
  const { BookingService } = require('../dist/booking.service');
  db = new PrismaService();
  bookings = new BookingService(db);
  holds = new Map(); supplyDown = false;
  const reply = (body, status = 200) => new Response(JSON.stringify(body), { status });
  global.fetch = async (target, init) => {
    if (supplyDown) throw new Error('down');
    const [, , , id, action] = new URL(target).pathname.split('/');
    if (!id) {
      const { idempotencyKey } = JSON.parse(init.body);
      if (idempotencyKey.length > 128) return reply({}, 400);
      let hold = [...holds.values()].find((item) => item.key === idempotencyKey);
      if (!hold) { hold = { id: randomUUID(), key: idempotencyKey, status: 'ACTIVE', expiresAt: new Date(Date.now() + 900_000).toISOString(), totalPriceVnd: 900000, unitPriceVnd: 450000, category: 'TOUR', cancellationPolicy: 'FLEXIBLE', listingId: 'l1', titleVi: 'Cano', titleEn: 'Boat', offeringTitleVi: 'Gói kèm bữa trưa', offeringTitleEn: 'With lunch' }; holds.set(hold.id, hold); }
      return reply(hold);
    }
    const hold = holds.get(id);
    if (action === 'extend') hold.expiresAt = new Date(Date.now() + 7_200_000).toISOString();
    if (action === 'confirm') { if (!['ACTIVE', 'CONFIRMED'].includes(hold.status)) return reply({}, 409); hold.status = 'CONFIRMED'; }
    if (action === 'release') hold.status = 'RELEASED';
    return reply(hold);
  };
});
after(async () => { global.fetch = realFetch; await db?.$disconnect(); });

const create = (customer = randomUUID(), key = randomUUID(), body = valid()) => bookings.createRequest(customer, key, body);
const holdOf = (booking) => holds.get(booking.holdId).status;

test('request holds places, snapshots price, and is idempotent', options, async () => {
  const customer = randomUUID(); const key = randomUUID(); const body = valid();
  const [a, b] = await Promise.all([create(customer, key, body), create(customer, key, body)]);
  assert.equal(a.id, b.id);
  assert.equal(a.status, 'PENDING_PARTNER');
  assert.equal(a.totalPriceVnd, 900000);
  assert.equal(a.titleVi, 'Cano');
  assert.equal(a.offeringTitleVi, 'Gói kèm bữa trưa');
  assert.equal(a.offeringTitleEn, 'With lunch');
  assert.equal(holdOf(a), 'ACTIVE');
  await assert.rejects(create(customer, key, { ...body, quantity: 3 }), /Idempotency/);
  const events = await db.outboxEvent.findMany({ where: { aggregateId: a.id } });
  assert.equal(events.length, 1);
  assert.ok(!JSON.stringify(events).includes('912345678'));
});

test('cancelling a confirmed booking returns its places', options, async () => {
  const booking = await create();
  assert.equal((await bookings.adminConfirm(booking.id, 'admin')).status, 'CONFIRMED');
  assert.equal(holdOf(booking), 'CONFIRMED');
  await bookings.cancel(booking.id, booking.customerId);
  assert.equal(holdOf(booking), 'RELEASED');
  await assert.rejects(bookings.cancel(booking.id, booking.customerId));
  await assert.rejects(bookings.adminConfirm(booking.id, 'admin'));
});

test('places are returned later when Supply is down during cancellation', options, async () => {
  const booking = await create();
  supplyDown = true;
  const result = await bookings.adminCancel(booking.id, 'admin', { reason: 'Biển động' });
  supplyDown = false;
  assert.equal(result.booking.status, 'CANCELLED');
  assert.equal(result.booking.holdReleasePending, true);
  assert.equal(result.estimatedRefundPercent, 100);
  await bookings.runMaintenance();
  assert.equal(holdOf(booking), 'RELEASED');
  assert.equal((await db.booking.findUnique({ where: { id: booking.id } })).holdReleasePending, false);
});

test('customer cancel and admin confirm racing never leaves a cancelled booking holding places', options, async () => {
  for (let i = 0; i < 10; i += 1) {
    const booking = await create();
    await Promise.allSettled([bookings.adminConfirm(booking.id, 'admin'), bookings.cancel(booking.id, booking.customerId)]);
    await bookings.runMaintenance();
    const { status } = await db.booking.findUnique({ where: { id: booking.id } });
    assert.equal(holdOf(booking), status === 'CONFIRMED' ? 'CONFIRMED' : 'RELEASED', status);
  }
});

test('time moves requests: escalate, expire, complete', options, async () => {
  const booking = await create();
  const status = async () => (await db.booking.findUnique({ where: { id: booking.id } })).status;
  await bookings.runMaintenance(new Date(Date.now() + 61 * 60_000));
  assert.equal(await status(), 'ESCALATED');
  await bookings.runMaintenance(new Date(Date.now() + 121 * 60_000));
  assert.equal(await status(), 'EXPIRED');
  assert.equal(holdOf(booking), 'RELEASED');

  const done = await create();
  await bookings.adminConfirm(done.id, 'admin');
  await assert.rejects(bookings.adminDeliver(done.id, 'admin'), /not started/);
  await db.booking.update({ where: { id: done.id }, data: { startsAt: new Date(Date.now() - 3_600_000) } });
  await bookings.adminDeliver(done.id, 'admin');
  await assert.rejects(bookings.review(done.id, done.customerId, { rating: 5, comment: '' }));
  await bookings.runMaintenance(new Date(Date.now() + 25 * 3_600_000));
  assert.equal((await bookings.review(done.id, done.customerId, { rating: 5, comment: 'Tốt' })).rating, 5);
});

test('customers cannot read or cancel someone else\'s booking', options, async () => {
  const booking = await create();
  await assert.rejects(bookings.get(booking.id, randomUUID()), /not found/);
  await assert.rejects(bookings.cancel(booking.id, randomUUID()), /not found/);
});

/** A booking whose service was used and completed. */
async function completed() {
  const booking = await create();
  await bookings.adminConfirm(booking.id, 'admin');
  await db.booking.update({ where: { id: booking.id }, data: { status: 'COMPLETED' } });
  return booking;
}

test('a completed booking takes one review, which the customer and admins can read', options, async () => {
  const booking = await completed();
  const review = (body) => bookings.review(booking.id, booking.customerId, body);
  for (const bad of [{ rating: 0, comment: '' }, { rating: 6, comment: '' }, { rating: 4.5, comment: '' }, { rating: 5 }, { rating: 5, comment: 'x'.repeat(2001) }, null]) await assert.rejects(review(bad), /Invalid review/);
  await assert.rejects(bookings.review(booking.id, randomUUID(), { rating: 1, comment: '' }), /not found/);
  const results = await Promise.allSettled([review({ rating: 4, comment: ' Vui ' }), review({ rating: 4, comment: ' Vui ' })]);
  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1);
  assert.match(results.find((result) => result.status === 'rejected').reason.message, /already exists/);
  const [listed] = await bookings.list(booking.customerId);
  assert.deepEqual([listed.review.rating, listed.review.comment], [4, 'Vui']);
  assert.equal((await bookings.adminList('COMPLETED')).find((item) => item.id === booking.id).review.rating, 4);
});

test('a database failure is not reported as an existing review', options, async (t) => {
  const booking = await completed();
  const { create: insert } = db.review;
  t.after(() => { db.review.create = insert; });
  db.review.create = async () => { throw new Error('connection lost'); };
  await assert.rejects(bookings.review(booking.id, booking.customerId, { rating: 5, comment: '' }), /connection lost/);
});

test('stats count how far each booking got, without saying whose it is', options, async () => {
  const listingId = randomUUID();
  const own = async (booking, data = {}) => db.booking.update({ where: { id: booking.id }, data: { listingId, ...data } });
  await own(await create());
  const cancelled = await create();
  await bookings.adminConfirm(cancelled.id, 'admin');
  await bookings.cancel(cancelled.id, cancelled.customerId);
  await own(cancelled); // was confirmed once, so it still counts as confirmed
  for (const rating of [5, 4]) {
    const done = await completed();
    await bookings.review(done.id, done.customerId, { rating, comment: 'bí mật' });
    await own(done);
  }
  await own(await create(), { createdAt: new Date(Date.now() - 8 * 86_400_000) });
  const row = async (days) => (await bookings.stats(days)).find((item) => item.listingId === listingId);
  assert.deepEqual(await row('7'), { listingId, titleVi: 'Cano', requested: 4, confirmed: 3, completed: 2, reviews: 2, rating: 4.5 });
  assert.equal((await row('30')).requested, 5);
  for (const bad of ['0', '366', 'x', '1.5', undefined]) await assert.rejects(async () => bookings.stats(bad), /days/, String(bad));
});
