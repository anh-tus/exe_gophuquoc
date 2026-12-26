// Needs a disposable database: set BOOKING_TEST_DATABASE_URL (migrated). Skipped otherwise.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { parseSlotRequest } = require('../dist/request-input');

const MINUTE = 60_000;
const ADMINS = ['a@gopu.test', 'b@gopu.test'];
const CUSTOMER = ['lan@example.com'];
const input = (extra) => ({ offeringId: 'o1', startsAt: new Date(Date.now() + 86_400_000).toISOString(), quantity: 2, contactName: 'Lan', contactPhone: '+84912345678', contactEmail: CUSTOMER[0], ...extra });

test('email is optional, but one that is given must be a single usable address', () => {
  const without = parseSlotRequest(input({ contactEmail: undefined }));
  assert.equal(without.contactEmail, null);
  assert.equal(without.contactLocale, 'vi');
  const given = parseSlotRequest(input({ contactEmail: ' lan@example.com ', contactLocale: 'en' }));
  assert.equal(given.contactEmail, 'lan@example.com');
  assert.equal(given.contactLocale, 'en');
  for (const contactEmail of ['lan', 'a@b.co, c@d.co', 'Lan <a@b.co>', `${'x'.repeat(250)}@b.co`, 5]) {
    assert.throws(() => parseSlotRequest(input({ contactEmail })), /email/i, String(contactEmail));
  }
});

const url = process.env.BOOKING_TEST_DATABASE_URL;
if (process.env.CI && !url) throw new Error('BOOKING_TEST_DATABASE_URL must be set in CI');
const options = { skip: url ? false : 'BOOKING_TEST_DATABASE_URL is not set' };
const realFetch = global.fetch;
let db; let bookings; let notifications; let mail; let mailStatus = 200;

const mailOn = () => Object.assign(process.env, {
  RESEND_API_KEY: 'test-only', EMAIL_FROM: 'GOPU <don@gopu.test>', BOOKING_NOTIFY_EMAILS: ADMINS.join(', '),
  PUBLIC_WEB_ORIGIN: 'https://web.test', OPERATIONS_PORTAL_ORIGIN: 'https://portal.test',
});

before(async () => {
  if (!url) return;
  process.env.BOOKING_DATABASE_URL = url;
  process.env.SUPPLY_SERVICE_URL = 'http://supply.test';
  process.env.INTERNAL_SERVICE_KEY = 'k';
  mailOn();
  const { PrismaService } = require('../dist/prisma.service');
  const { BookingService } = require('../dist/booking.service');
  const { NotificationService } = require('../dist/notifications');
  db = new PrismaService();
  bookings = new BookingService(db);
  notifications = new NotificationService(db);
  // Left over from the other test files.
  await db.outboxEvent.updateMany({ where: { deliveredAt: null }, data: { deliveredAt: new Date() } });
  const reply = (body, status = 200) => new Response(JSON.stringify(body), { status });
  global.fetch = async (target, init) => {
    if (String(target).startsWith('https://api.resend.com/')) {
      mail.push({ retryId: init.headers['idempotency-key'], ...JSON.parse(init.body) });
      return reply({}, mailStatus);
    }
    return reply({
      id: randomUUID(), status: 'ACTIVE', expiresAt: new Date(Date.now() + 7_200_000).toISOString(), totalPriceVnd: 900000, unitPriceVnd: 450000,
      category: 'TOUR', cancellationPolicy: 'FLEXIBLE', listingId: 'l1', titleVi: 'Cano', titleEn: 'Boat', offeringTitleVi: 'Gói trưa', offeringTitleEn: 'With lunch',
    });
  };
});
after(async () => { global.fetch = realFetch; await db?.$disconnect(); });

const later = (minutes) => new Date(Date.now() + minutes * MINUTE);
const create = (extra) => bookings.createRequest(randomUUID(), randomUUID(), input(extra));
const about = (booking) => mail.filter((item) => item.text.includes(booking.id.slice(0, 8).toUpperCase()));
/** Sends what is due and returns only the messages about this booking. */
async function deliver(booking, now) {
  mail = [];
  await notifications.deliver(now);
  return about(booking);
}

test('a new request is mailed to the admins once, without customer details', options, async () => {
  const booking = await create();
  const sent = await deliver(booking);
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0].to, ADMINS);
  assert.match(sent[0].text, /https:\/\/portal\.test/);
  assert.doesNotMatch(JSON.stringify(sent), /912345678|Lan|lan@example/);
  assert.equal((await deliver(booking, later(5))).length, 0);
});

test('the customer hears about confirmation in the language they booked in', options, async () => {
  const booking = await create({ contactLocale: 'en' });
  await deliver(booking);
  await bookings.adminConfirm(booking.id, 'admin');
  const sent = await deliver(booking);
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0].to, CUSTOMER);
  assert.match(sent[0].subject, /confirmed.*Boat/i);
  assert.match(sent[0].text, /900,000/);
  assert.match(sent[0].text, /https:\/\/web\.test\/\?view=requests&lang=en/);
});

test('a customer who left no email gets none, and nothing keeps retrying', options, async () => {
  const booking = await create({ contactEmail: undefined });
  await deliver(booking);
  await bookings.adminConfirm(booking.id, 'admin');
  assert.equal((await deliver(booking)).length, 0);
  assert.equal(await db.outboxEvent.count({ where: { aggregateId: booking.id, deliveredAt: null } }), 0);
});

test('GOPU cancelling tells the customer why; the customer cancelling tells the admins', options, async () => {
  const refused = await create();
  await deliver(refused);
  await bookings.adminCancel(refused.id, 'admin', { reason: 'Biển động' });
  const [toCustomer] = await deliver(refused);
  assert.deepEqual(toCustomer.to, CUSTOMER);
  assert.match(toCustomer.text, /Biển động/);

  const withdrawn = await create();
  await deliver(withdrawn);
  await bookings.cancel(withdrawn.id, withdrawn.customerId);
  assert.deepEqual((await deliver(withdrawn)).map((item) => item.to), [ADMINS]);
});

test('an overdue request reminds the admins, an expired one tells the customer', options, async () => {
  const booking = await create();
  await deliver(booking);
  await bookings.runMaintenance(later(61));
  assert.deepEqual((await deliver(booking)).map((item) => item.to), [ADMINS]);
  await bookings.runMaintenance(later(121));
  assert.deepEqual((await deliver(booking)).map((item) => item.to), [CUSTOMER]);
});

test('a failed send is retried under the same id, and waits longer each time', options, async () => {
  const booking = await create();
  mailStatus = 500;
  const [first] = await deliver(booking);
  assert.equal((await deliver(booking)).length, 0);
  const [second] = await deliver(booking, later(1.5));
  assert.equal((await deliver(booking, later(2))).length, 0);
  mailStatus = 200;
  const [third] = await deliver(booking, later(3.5));
  assert.ok(first.retryId);
  assert.deepEqual([second.retryId, third.retryId], [first.retryId, first.retryId]);
  assert.equal((await deliver(booking, later(60))).length, 0);
});

test('senders running together send one message', options, async () => {
  const booking = await create();
  mail = [];
  await Promise.all([notifications.deliver(), notifications.deliver(), notifications.deliver()]);
  assert.equal(about(booking).length, 1);
});

test('news that is no longer true, or a day old, is not sent', options, async () => {
  const booking = await create();
  await bookings.adminConfirm(booking.id, 'admin');
  await bookings.adminCancel(booking.id, 'admin', { reason: 'Biển động' });
  const sent = await deliver(booking);
  assert.equal(sent.length, 1);
  assert.match(sent[0].text, /Biển động/);
  const old = await create();
  assert.equal((await deliver(old, later(25 * 60))).length, 0);
});

test('without mail settings nothing is sent or used up', options, async () => {
  const booking = await create();
  delete process.env.RESEND_API_KEY;
  assert.equal((await deliver(booking)).length, 0);
  mailOn();
  assert.equal((await deliver(booking)).length, 1);
});

test('one customer cannot pile up requests, not even all at once', options, async () => {
  const customer = randomUUID();
  const ask = (body) => bookings.createRequest(customer, randomUUID(), body);
  const results = await Promise.allSettled(Array.from({ length: 8 }, (_, index) => ask(index % 2 ? input() : { message: 'Cần tư vấn tour cho gia đình' })));
  assert.equal(results.filter((item) => item.status === 'fulfilled').length, 5);
  for (const item of results.filter((entry) => entry.status === 'rejected')) assert.equal(item.reason.getStatus(), 429);
  // Cancelling frees a place, but only until the daily limit.
  for (const { id } of await bookings.list(customer)) await bookings.cancel(id, customer);
  for (let made = 5; made < 20; made += 1) await bookings.cancel((await ask(input())).id, customer);
  await assert.rejects(ask(input()), (error) => error.getStatus() === 429);
});

test('email still goes out while returning places hangs', async () => {
  const { MaintenanceService } = require('../dist/maintenance.service');
  let sent = 0;
  const service = new MaintenanceService({ runMaintenance: () => new Promise(() => {}) }, { deliver: async () => { sent += 1; } });
  service.tick();
  service.tick();
  await new Promise((resolve) => setTimeout(resolve, 20));
  service.tick();
  assert.equal(sent, 2);
});
