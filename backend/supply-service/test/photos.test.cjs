const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { createServer } = require('node:http');
const { join } = require('node:path');

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
const NAMES = ['R2_ENDPOINT', 'R2_PHOTO_BUCKET', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'PHOTO_PUBLIC_URL'];
let app; let api; let bucket; let saved; let answer;

before(async () => {
  // Stands in for both the bucket and Identity.
  bucket = createServer(async (request, response) => {
    if (request.url === '/v1/auth/me') {
      const role = { 'Bearer admin': 'ADMIN', 'Bearer customer': 'CUSTOMER' }[request.headers.authorization];
      response.writeHead(role ? 200 : 401, { 'content-type': 'application/json' }).end(JSON.stringify({ role }));
      return;
    }
    const parts = [];
    for await (const part of request) parts.push(part);
    saved.push({ method: request.method, url: request.url, headers: request.headers, body: Buffer.concat(parts) });
    response.writeHead(answer).end();
  });
  await new Promise((done) => bucket.listen(0, '127.0.0.1', done));
  const url = `http://127.0.0.1:${bucket.address().port}`;
  Object.assign(process.env, {
    SUPPLY_DATABASE_URL: 'postgresql://user:none@127.0.0.1:9/none', IDENTITY_SERVICE_URL: url,
    R2_ENDPOINT: url, R2_PHOTO_BUCKET: 'photos', R2_ACCESS_KEY_ID: 'test-id', R2_SECRET_ACCESS_KEY: 'test-secret', PHOTO_PUBLIC_URL: 'https://images.example.com/',
  });
  const { NestFactory } = require('@nestjs/core');
  const { AppModule } = require('../dist/app.module');
  const { configure } = require('../dist/platform');
  app = await NestFactory.create(AppModule, { logger: false });
  configure(app);
  await app.listen(0, '127.0.0.1');
  api = `${await app.getUrl()}/v1/admin/photos`;
});
after(async () => { await app?.close(); bucket?.close(); });
beforeEach(() => { saved = []; answer = 200; });

const send = (body, headers = {}) => fetch(api, { method: 'POST', headers: { authorization: 'Bearer admin', 'content-type': 'image/jpeg', ...headers }, body });

test('an admin photo reaches the bucket and comes back as a public address', async () => {
  const response = await send(JPEG);
  assert.equal(response.status, 201);
  const { url } = await response.json();
  assert.match(url, /^https:\/\/images\.example\.com\/listings\/[0-9a-f-]{36}\.jpg$/);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].method, 'PUT');
  assert.equal(saved[0].url, `/photos${new URL(url).pathname}`);
  assert.deepEqual(saved[0].body, JPEG);
  assert.equal(saved[0].headers['content-type'], 'image/jpeg');
  assert.match(saved[0].headers.authorization, /^AWS4-HMAC-SHA256 Credential=test-id\/\d{8}\/auto\/s3\/aws4_request/);
  assert.ok(!JSON.stringify(saved[0].headers).includes('test-secret'));
});

test('only admins may upload', async () => {
  assert.equal((await send(JPEG, { authorization: '' })).status, 401);
  assert.equal((await send(JPEG, { authorization: 'Bearer customer' })).status, 403);
  assert.equal(saved.length, 0);
});

test('the bytes decide what a photo is, not the declared type', async () => {
  for (const body of ['<svg onload="alert(1)"></svg>', '<html></html>', '']) assert.equal((await send(body)).status, 400, body);
  assert.equal((await send(Buffer.concat([JPEG, Buffer.alloc(5 * 1024 * 1024)]))).status, 413);
  assert.equal(saved.length, 0);
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(8)]);
  assert.match((await (await send(png)).json()).url, /\.png$/);
  const webp = Buffer.from('RIFF\0\0\0\0WEBPVP8 ', 'latin1');
  assert.match((await (await send(webp)).json()).url, /\.webp$/);
});

test('a bucket that refuses is an error, not a photo', async () => {
  answer = 403;
  assert.equal((await send(JPEG)).status, 502);
});

test('without a bucket the upload is unavailable', async (t) => {
  const kept = process.env.R2_PHOTO_BUCKET;
  t.after(() => { process.env.R2_PHOTO_BUCKET = kept; });
  delete process.env.R2_PHOTO_BUCKET;
  assert.equal((await send(JPEG)).status, 503);
});

test('half a bucket configuration stops the service at startup', () => {
  const { PATH, SystemRoot } = process.env;
  const env = { PATH, SystemRoot, SUPPLY_DATABASE_URL: 'postgresql://user:none@127.0.0.1:9/none', IDENTITY_SERVICE_URL: 'http://127.0.0.1:9', SUPPLY_SERVICE_KEY: 'k', R2_ENDPOINT: 'http://127.0.0.1:9' };
  const run = spawnSync(process.execPath, [join(__dirname, '../dist/main.js')], { env, encoding: 'utf8', timeout: 20_000 });
  assert.equal(run.status, 1);
  for (const name of NAMES.slice(1)) assert.ok(run.stderr.includes(name), name);
});
