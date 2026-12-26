const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { join } = require('node:path');
const { test, before, after } = require('node:test');

const main = join(__dirname, '../dist/main.js');
// Nothing listens on port 9, so the database is down.
const DATABASE = { IDENTITY_DATABASE_URL: 'postgresql://user:hidden-password@127.0.0.1:9/none' };
let app; let baseUrl;

before(async () => {
  Object.assign(process.env, DATABASE);
  const { NestFactory } = require('@nestjs/core');
  const { AppModule } = require('../dist/app.module');
  const { configure } = require('../dist/platform');
  app = await NestFactory.create(AppModule, { logger: false });
  configure(app);
  await app.listen(0, '127.0.0.1');
  baseUrl = await app.getUrl();
});
after(() => app?.close());

const isError = (body, code) => {
  assert.deepEqual(Object.keys(body).sort(), ['code', 'correlationId', 'message']);
  assert.equal(body.code, code);
  assert.equal(typeof body.message, 'string');
};

test('health is 503 while the database cannot be reached', async () => {
  const response = await fetch(`${baseUrl}/v1/health`);
  assert.equal(response.status, 503);
  isError(await response.json(), 'SERVICE_UNAVAILABLE');
});

test('errors follow the contract, whatever caused them', async () => {
  const missing = await fetch(`${baseUrl}/v1/nothing-here`);
  assert.equal(missing.status, 404);
  isError(await missing.json(), 'NOT_FOUND');
  const malformed = await fetch(`${baseUrl}/v1/health`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{' });
  assert.equal(malformed.status, 400);
  isError(await malformed.json(), 'BAD_REQUEST');
});

test('the service stops at startup and names what is missing, never a value', () => {
  const { PATH, SystemRoot } = process.env;
  const run = spawnSync(process.execPath, [main], { env: { PATH, SystemRoot, NODE_ENV: 'production', ...DATABASE }, encoding: 'utf8', timeout: 20_000 });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /PUBLIC_WEB_ORIGIN/);
  for (const name of Object.keys(DATABASE)) assert.ok(!run.stderr.includes(name));
  assert.doesNotMatch(run.stderr + run.stdout, /hidden-password/);
});

test('a signing secret that is too short stops the service too', () => {
  const { PATH, SystemRoot } = process.env;
  const run = spawnSync(process.execPath, [main], { env: { PATH, SystemRoot, ...DATABASE, FIREBASE_PROJECT_ID: 'demo', IDENTITY_JWT_SECRET: 'short-one', PORT: '0' }, encoding: 'utf8', timeout: 10_000 });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /IDENTITY_JWT_SECRET/);
  assert.doesNotMatch(run.stderr, /short-one/);
});
