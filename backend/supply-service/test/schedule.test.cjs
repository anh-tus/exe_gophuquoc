const { test } = require('node:test');
const assert = require('node:assert/strict');
const { slotTimes } = require('../dist/schedule');
const { listingImage } = require('../dist/supply.service');

const now = new Date('2027-01-04T03:00:00Z'); // Monday 10:00 in Phu Quoc
const week = { from: '2027-01-04', to: '2027-01-10', weekdays: [0, 1, 2, 3, 4, 5, 6], times: ['08:00'] };
const iso = (input) => slotTimes({ ...week, ...input }, now).map((date) => date.toISOString());

test('times are Phu Quoc time and past ones are left out', () => {
  assert.deepEqual(iso({ to: '2027-01-05', times: ['14:30', '08:00'] }), ['2027-01-04T07:30:00.000Z', '2027-01-05T01:00:00.000Z', '2027-01-05T07:30:00.000Z']);
});

test('weekdays are the days in Phu Quoc, not in UTC', () => {
  // 05:00 on Sunday in Phu Quoc is still Saturday in UTC.
  assert.deepEqual(iso({ weekdays: [0], times: ['05:00'] }), ['2027-01-09T22:00:00.000Z']);
});

test('both ends are included and a repeated time counts once', () => {
  assert.equal(iso({ from: '2027-01-05', to: '2027-01-07', times: ['08:00', '08:00'] }).length, 3);
});

test('a schedule that makes no sense is refused', () => {
  for (const bad of [
    { from: '2027-01-10', to: '2027-01-05' }, { from: '2027-02-30', to: '2027-03-05' }, { to: undefined }, { to: '2027-06-01' },
    { weekdays: [] }, { weekdays: [7] }, { weekdays: 'all' }, { times: [] }, { times: ['24:00'] }, { times: ['8h'] },
    { from: '2027-01-01', to: '2027-01-03' }, // all in the past
    { weekdays: [1], to: '2027-01-04' }, // today, already past 08:00
    { to: '2027-03-31', times: Array.from({ length: 10 }, (_, hour) => `1${hour}:00`) }, // too many at once
  ]) assert.throws(() => iso(bad), JSON.stringify(bad));
  assert.throws(() => slotTimes(null, now));
});

test('a photo is an https address or a file on the website, and can be cleared', () => {
  assert.equal(listingImage(' https://example.com/a.jpg '), 'https://example.com/a.jpg');
  assert.equal(listingImage('/services/tour-cano.jpg'), '/services/tour-cano.jpg');
  assert.equal(listingImage(''), null);
  assert.equal(listingImage(null), null);
  for (const bad of ['http://example.com/a.jpg', 'javascript:alert(1)', '//example.com/a.jpg', 'a.jpg', 5, `https://example.com/${'a'.repeat(2000)}`]) assert.throws(() => listingImage(bad), String(bad));
});
