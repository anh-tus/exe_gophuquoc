import assert from 'node:assert/strict';
import test from 'node:test';
import { reportError, scrub, startErrorReports } from './errors.ts';

test('a browser error leaves without personal data', () => {
  const event = scrub({
    event_id: 'e1',
    timestamp: 5,
    exception: { values: [{ type: 'TypeError', value: 'Bad +84 912 345 678 or 0912.345.678 for lan.nguyen@example.com in /v1/listings/abc', stacktrace: { frames: [{ filename: 'https://gopu.vn/a.js?listing=1', lineno: 3 }] } }] },
    request: { url: 'https://gopu.vn/?token=abc#x', headers: { Cookie: 'c' } },
    user: { email: 'lan@example.com' },
    breadcrumbs: [{ message: '0912345678' }],
    extra: { form: 'Lan' },
  });
  assert.equal(event.exception.values[0].value, 'Bad [số] or [số] for [email] in /v1/listings/abc');
  assert.equal(event.exception.values[0].stacktrace.frames[0].lineno, 3);
  assert.deepEqual(event.request, { url: 'https://gopu.vn/' });
  assert.deepEqual(Object.keys(event).sort(), ['event_id', 'exception', 'request', 'timestamp']);
});

test('short numbers and long messages stay readable', () => {
  const value = (text) => scrub({ exception: { values: [{ value: text }] } }).exception.values[0].value;
  assert.equal(value('HTTP 503 at line 1200'), 'HTTP 503 at line 1200');
  assert.equal(value('x'.repeat(900)).length, 300);
  assert.deepEqual(scrub({}), {});
});

test('a sent report asks Sentry not to record the visitor\'s IP address', async (t) => {
  const { fetch } = globalThis;
  t.after(() => { globalThis.fetch = fetch; });
  const sent = new Promise((done) => {
    globalThis.fetch = async (_url, init) => { done(String(init.body)); return new Response('{}'); };
  });
  startErrorReports('http://key@127.0.0.1/1');
  reportError(new Error('Lỗi của lan@example.com'));
  const body = await sent;
  const [header, , event] = body.split('\n').map((line) => JSON.parse(line));
  assert.equal((event.sdk ?? header.sdk).settings.infer_ip, 'never');
  assert.equal(event.exception.values[0].value, 'Lỗi của [email]');
  assert.equal(event.user, undefined);
});
