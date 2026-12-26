import assert from 'node:assert/strict';
import test from 'node:test';
import { assistantEnabled, readPlace } from './location.ts';

test('the assistant is off unless the server says exactly true', () => {
  for (const value of [undefined, '', 'false', '0', 'yes']) assert.equal(assistantEnabled(value), false);
  assert.equal(assistantEnabled('true'), true);
});

test('an old itinerary link opens the home page while the assistant is off', () => {
  const link = new URLSearchParams('view=itinerary&lang=en');
  assert.equal(readPlace(link, false).view, 'home');
  assert.equal(readPlace(link, true).view, 'itinerary');
  assert.equal(readPlace(new URLSearchParams('view=itinerary&listing=a'), false).view, 'services');
  assert.equal(readPlace(new URLSearchParams('view=requests'), false).view, 'requests');
});
