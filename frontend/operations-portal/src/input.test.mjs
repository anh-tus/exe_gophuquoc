import assert from 'node:assert/strict';
import test from 'node:test';
import { countTimes, fitWithin, missingToPublish, parsePosition, parseTime, plainText } from './input.ts';
import { joinFunnel, share } from './funnel.ts';

test('coordinates pasted from Google Maps', () => {
  assert.deepEqual(parsePosition('10.21400, 103.96100'), { latitude: 10.214, longitude: 103.961 });
  assert.deepEqual(parsePosition(' (10.214,103.961) '), { latitude: 10.214, longitude: 103.961 });
  assert.deepEqual(parsePosition(''), { latitude: null, longitude: null });
  assert.deepEqual(parsePosition(undefined), { latitude: null, longitude: null });
});

test('coordinates that are swapped, elsewhere or incomplete are explained', () => {
  assert.throws(() => parsePosition('103.961, 10.214'), /đảo/);
  assert.throws(() => parsePosition('10.7769, 106.7009'), /Phú Quốc/);
  assert.throws(() => parsePosition('10.214'), /Dán/);
  assert.throws(() => parsePosition('10,214, 103,961'), /Dán/);
});

test('start times the way people type them', () => {
  assert.deepEqual(['8:00', '08:00', '8h', '8h30', '14:05', ' 9 '].map(parseTime), ['08:00', '08:00', '08:00', '08:30', '14:05', '09:00']);
  assert.deepEqual(['24:00', '8:60', 'sáng', ''].map(parseTime), [null, null, null, null]);
});

test('how many times a schedule covers', () => {
  const week = { from: '2027-01-04', to: '2027-01-10', weekdays: [0, 1, 2, 3, 4, 5, 6], times: ['08:00', '14:00'] };
  assert.equal(countTimes(week), 14);
  assert.equal(countTimes({ ...week, weekdays: [0, 6] }), 4);
  assert.equal(countTimes({ ...week, to: '2027-01-03' }), 0);
  assert.equal(countTimes({ ...week, from: '' }), 0);
});

test('search ignores accents and case', () => {
  assert.equal(plainText('Mũi Ông Đội'), 'mui ong doi');
  assert.equal(plainText('BÃI SAO'), plainText('bai sao'));
});

test('what a listing still needs before it can be sold', () => {
  const ready = { titleVi: 'T', titleEn: 'T', descriptionVi: 'M', descriptionEn: 'D', offerings: [{ active: true }] };
  assert.deepEqual(missingToPublish(ready), []);
  assert.deepEqual(missingToPublish({ ...ready, descriptionEn: ' ', offerings: [{ active: false }] }), ['mô tả tiếng Anh', 'một gói đang mở bán']);
  assert.deepEqual(missingToPublish({ ...ready, titleVi: '', titleEn: '', descriptionVi: '', offerings: [] }).length, 4);
});

test('a large photo shrinks and keeps its shape, a small one is left alone', () => {
  assert.deepEqual(fitWithin(4000, 3000, 1600), { width: 1600, height: 1200 });
  assert.deepEqual(fitWithin(3000, 4000, 1600), { width: 1200, height: 1600 });
  assert.deepEqual(fitWithin(800, 600, 1600), { width: 800, height: 600 });
  assert.deepEqual(fitWithin(8000, 2, 1600), { width: 1600, height: 1 });
});

test('the funnel joins views and bookings and leads with the most viewed', () => {
  const names = new Map([['a', 'Cano'], ['b', 'Spa']]);
  const views = [{ listingId: 'b', views: 4 }, { listingId: 'a', views: 10 }];
  const bookings = [{ listingId: 'a', titleVi: 'Tên cũ', requested: 4, confirmed: 2, completed: 1, reviews: 1, rating: 5 }, { listingId: 'gone', titleVi: 'Đã gỡ', requested: 2, confirmed: 0, completed: 0, reviews: 1, rating: 2 }];
  const { rows, total } = joinFunnel(names, views, bookings);
  assert.deepEqual(rows.map((row) => [row.title, row.views, row.requested]), [['Cano', 10, 4], ['Spa', 4, 0], ['Đã gỡ', 0, 2]]);
  assert.deepEqual(total, { views: 14, requested: 6, confirmed: 2, completed: 1, reviews: 2, rating: 3.5 });
  assert.equal(joinFunnel(names, [], []).total.rating, null);
});

test('shares are only shown when there is something to compare with', () => {
  assert.equal(share(2, 6), '33%');
  assert.equal(share(0, 6), '0%');
  assert.equal(share(3, 0), '');
  assert.equal(share(6, 2), ''); // orders older than the first counted view
});
