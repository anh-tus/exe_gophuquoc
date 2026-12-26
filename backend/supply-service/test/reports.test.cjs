const { createServer } = require('node:http');
const { test, after } = require('node:test');
const assert = require('node:assert/strict');

let sentry; let app; const envelopes = [];
after(async () => { await app?.close(); sentry?.close(); });

test('an unexpected error reaches Sentry with its code and nothing personal', async () => {
  sentry = createServer(async (request, response) => {
    let body = '';
    for await (const part of request) body += part;
    envelopes.push(body);
    response.writeHead(200, { 'content-type': 'application/json' }).end('{}');
  });
  await new Promise((done) => sentry.listen(0, '127.0.0.1', done));
  process.env.SENTRY_DSN = `http://key@127.0.0.1:${sentry.address().port}/1`;

  const { Controller, Get, Module, NotFoundException } = require('@nestjs/common');
  const { NestFactory } = require('@nestjs/core');
  const { configure } = require('../dist/platform');
  class Failing {
    crash() { throw new TypeError('Lan 0912345678 lan@example.com'); }
    missing() { throw new NotFoundException('nothing here'); }
  }
  for (const path of ['crash', 'missing']) Get(path)(Failing.prototype, path, Object.getOwnPropertyDescriptor(Failing.prototype, path));
  Controller()(Failing);
  class Root {}
  Module({ controllers: [Failing] })(Root);
  app = await NestFactory.create(Root, { logger: false });
  configure(app);
  await app.listen(0, '127.0.0.1');

  const url = await app.getUrl();
  assert.equal((await fetch(`${url}/v1/missing?phone=0912345678`)).status, 404);
  const response = await fetch(`${url}/v1/crash?phone=0912345678`, { headers: { authorization: 'Bearer secret-token' } });
  assert.equal(response.status, 500);
  const { correlationId } = await response.json();
  for (let i = 0; i < 40 && !envelopes.length; i += 1) await new Promise((done) => setTimeout(done, 50));

  assert.equal(envelopes.length, 1); // the 404 is an answer, not a fault
  const event = JSON.parse(envelopes[0].split('\n')[2]);
  assert.equal(event.exception.values[0].type, 'TypeError');
  assert.ok(event.exception.values[0].stacktrace.frames.some((frame) => frame.function?.includes('crash')));
  assert.deepEqual(event.tags, { service: require('../package.json').name, correlationId });
  assert.doesNotMatch(envelopes[0], /0912345678|lan@example|Lan |secret-token/);
});
