const assert = require('node:assert/strict');
const { test } = require('node:test');
const { AuthService, roleForEmail } = require('../dist/auth.service.js');

const previousSecret = process.env.IDENTITY_JWT_SECRET;
const secret = 'test-only-secret-that-is-long-enough-for-jwt';
const customer = { id: '53c13b95-0e80-4bc5-856b-047950a3d2d8', displayName: 'Lan', preferredLocale: 'vi', role: 'CUSTOMER' };
const prisma = {
  externalIdentity: { upsert: async () => ({ customer }) },
  customer: { findUnique: async ({ where }) => where.id === customer.id ? customer : null },
};
const firebase = { verify: async () => ({ uid: 'verified-firebase-uid', name: 'Lan' }) };
const auth = new AuthService(prisma, firebase);

test('session exchanges verified Firebase identity for bounded app JWT', async () => {
  process.env.IDENTITY_JWT_SECRET = secret;
  const session = await auth.createSession('firebase-id-token-long-enough');
  assert.equal(session.customer.customerId, customer.id);
  assert.equal(session.expiresIn, 3600);
  assert.equal(auth.customerIdFromBearer(`Bearer ${session.accessToken}`), customer.id);
  assert.deepEqual(await auth.getCustomer(customer.id), { customerId: customer.id, displayName: 'Lan', preferredLocale: 'vi', role: 'CUSTOMER' });
});

test('rejects missing signing config and arbitrary bearer tokens', async () => {
  delete process.env.IDENTITY_JWT_SECRET;
  await assert.rejects(auth.createSession('firebase-id-token-long-enough'));
  process.env.IDENTITY_JWT_SECRET = secret;
  assert.throws(() => auth.customerIdFromBearer('Bearer forged.token.value'));
  assert.throws(() => auth.customerIdFromBearer('Bearer firebase-id-token'));
});

test('only a verified email on the allowlist becomes admin', () => {
  assert.equal(roleForEmail('ops@gopu.test', ' Ops@gopu.test , x@y.z'), 'ADMIN');
  assert.equal(roleForEmail('other@gopu.test', 'ops@gopu.test'), 'CUSTOMER');
  assert.equal(roleForEmail(undefined, 'ops@gopu.test'), 'CUSTOMER');
  assert.equal(roleForEmail('ops@gopu.test', undefined), 'CUSTOMER');
});

function useAdmin(t, email) {
  const previous = process.env.IDENTITY_ADMIN_EMAILS;
  t.after(() => { if (previous === undefined) delete process.env.IDENTITY_ADMIN_EMAILS; else process.env.IDENTITY_ADMIN_EMAILS = previous; });
  process.env.IDENTITY_ADMIN_EMAILS = email;
}

const signedInAs = ({ googleEmail, ...user }) => ({ verify: async () => ({ uid: 'u', ...user }), googleEmail: async () => googleEmail });

/** Signs in as this Firebase user and returns the role that would be saved. */
async function roleOf(user) {
  let role;
  const store = { externalIdentity: { upsert: async ({ create }) => { role = create.customer.create.role; return { customer }; } } };
  await new AuthService(store, signedInAs(user)).createSession('firebase-id-token-long-enough');
  return role;
}

test('a password account waits until its email is verified', async () => {
  await assert.rejects(roleOf({ provider: 'password' }), (error) => error.getStatus() === 403);
  assert.equal(await roleOf({ provider: 'password', verifiedEmail: 'lan@gopu.test' }), 'CUSTOMER');
});

test('only Google can sign in an admin', async (t) => {
  useAdmin(t, 'ops@gopu.test');
  assert.equal(await roleOf({ provider: 'google.com', verifiedEmail: 'ops@gopu.test', googleEmail: 'ops@gopu.test' }), 'ADMIN');
  // Someone's own Google account, linked to a password account that carries the admin's address.
  await assert.rejects(roleOf({ provider: 'google.com', verifiedEmail: 'ops@gopu.test', googleEmail: 'other@gopu.test' }), (error) => error.getStatus() === 403);
  // Firebase joins accounts with the same email, so even a customer token here would become an admin's.
  await assert.rejects(roleOf({ provider: 'password', verifiedEmail: 'ops@gopu.test' }), (error) => error.getStatus() === 403);
});

test('a session issued to a customer never gains admin rights later', async (t) => {
  useAdmin(t, 'ops@gopu.test');
  let saved = customer;
  const store = {
    externalIdentity: { upsert: async ({ update }) => { saved = { ...saved, role: update.customer.update.role }; return { customer: saved }; } },
    customer: { findUnique: async () => saved },
  };
  const signIn = async (user) => {
    const service = new AuthService(store, signedInAs(user));
    const { accessToken } = await service.createSession('firebase-id-token-long-enough');
    return async () => (await service.me(`Bearer ${accessToken}`)).role;
  };
  const customerRole = await signIn({ provider: 'password', verifiedEmail: 'lan@gopu.test' });
  const adminRole = await signIn({ provider: 'google.com', verifiedEmail: 'ops@gopu.test', googleEmail: 'ops@gopu.test' });
  assert.equal(await adminRole(), 'ADMIN');
  assert.equal(await customerRole(), 'CUSTOMER');
  // Losing the role in the database takes effect at once, as before.
  saved = { ...saved, role: 'CUSTOMER' };
  assert.equal(await adminRole(), 'CUSTOMER');
});

process.on('exit', () => {
  if (previousSecret === undefined) delete process.env.IDENTITY_JWT_SECRET;
  else process.env.IDENTITY_JWT_SECRET = previousSecret;
});
