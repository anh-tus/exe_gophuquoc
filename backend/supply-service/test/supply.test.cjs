const test = require('node:test');
const assert = require('node:assert/strict');
const { validateHoldInput, visitDetails, offeringTerms } = require('../dist/supply.service');
const { requireKey } = require('../dist/access');

test('hold validates date, quantity and idempotency key before inventory access', () => {
  const valid = { offeringId: 'offer-1', dateTime: new Date(Date.now() + 86400000).toISOString(), quantity: 2, idempotencyKey: 'booking-123' };
  assert.equal(validateHoldInput(valid).toISOString(), valid.dateTime);
  assert.throws(() => validateHoldInput({ ...valid, quantity: 0 }));
  assert.throws(() => validateHoldInput({ ...valid, quantity: 2.5 }));
  assert.throws(() => validateHoldInput({ ...valid, idempotencyKey: 'x' }));
  assert.throws(() => validateHoldInput({ ...valid, dateTime: new Date(Date.now() - 86400000).toISOString() }));
});

test('service key fails closed when configuration is absent or incorrect', () => {
  assert.throws(() => requireKey('provided', undefined));
  assert.throws(() => requireKey(undefined, 'configured'));
  assert.throws(() => requireKey('wrong', 'configured'));
  assert.doesNotThrow(() => requireKey('configured', 'configured'));
});

test('visit details change both languages together and can be cleared', () => {
  assert.deepEqual(visitDetails({}), {});
  assert.deepEqual(visitDetails({ meetingPointVi: ' Cảng An Thới ', meetingPointEn: 'An Thoi port', minAge: 0 }), { meetingPointVi: 'Cảng An Thới', meetingPointEn: 'An Thoi port', minAge: 0 });
  assert.deepEqual(visitDetails({ meetingPointVi: '', meetingPointEn: null, minAge: null }), { meetingPointVi: null, meetingPointEn: null, minAge: null });
  assert.throws(() => visitDetails({ meetingPointVi: 'Cảng An Thới' }));
  assert.throws(() => visitDetails({ minAge: -1 }));
  assert.throws(() => visitDetails({ minAge: 100 }));
});

test('offering terms need matching inclusions in both languages', () => {
  assert.deepEqual(offeringTerms({}), {});
  assert.deepEqual(offeringTerms({ durationMinutes: null, includesVi: [' Áo phao '], includesEn: ['Life jacket'] }), { durationMinutes: null, includesVi: ['Áo phao'], includesEn: ['Life jacket'] });
  assert.throws(() => offeringTerms({ includesVi: ['Áo phao'], includesEn: [] }));
  assert.throws(() => offeringTerms({ includesVi: ['Áo phao'] }));
  assert.throws(() => offeringTerms({ includesVi: [' '], includesEn: ['Life jacket'] }));
  assert.throws(() => offeringTerms({ durationMinutes: 0 }));
});
