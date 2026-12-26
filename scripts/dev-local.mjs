/**
 * Local development only.
 *   node scripts/dev-local.mjs setup   apply migrations and add sample data
 *   node scripts/dev-local.mjs         the same, then run sign-in emulator, services, web and portal
 *
 * Keys are random for every run and are only passed to the child processes.
 */
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SERVICES = ['identity', 'supply', 'booking'];
const PROJECT = 'demo-gopu';
const ADMIN_EMAIL = 'admin@gopu.local';
const FIREBASE_TOOLS = 'firebase-tools@14.27.0';
const EMULATOR_DATA = '.local/auth-emulator';

const fail = (text) => {
  console.error(`\n${text}\n`);
  process.exit(1);
};

const variable = (service) => `${service.toUpperCase()}_DATABASE_URL`;

/** Uses the three URLs when set, otherwise the Compose database with POSTGRES_PASSWORD. */
function databaseUrls() {
  const envFile = resolve(root, '.env');
  if (!SERVICES.every((service) => process.env[variable(service)]) && existsSync(envFile)) process.loadEnvFile(envFile);
  const password = process.env.POSTGRES_PASSWORD;
  const port = process.env.DEV_POSTGRES_PORT || '5433';
  const urls = {};
  for (const service of SERVICES) {
    const url = process.env[variable(service)] || (password && `postgresql://postgres:${encodeURIComponent(password)}@127.0.0.1:${port}/trip_trip?schema=${service}`);
    if (!url) fail('Chưa có mật khẩu database. Đặt POSTGRES_PASSWORD trong file .env ở thư mục gốc.');
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      fail(`${variable(service)} không phải là URL hợp lệ.`);
    }
    if (!['localhost', '127.0.0.1'].includes(parsed.hostname)) fail(`${variable(service)} không trỏ tới localhost. Lệnh này chỉ dùng cho database trên máy bạn.`);
    urls[variable(service)] = url;
  }
  return urls;
}

// Fixed command strings only: a shell is needed to start pnpm on Windows.
function runStep(command, env) {
  const { status } = spawnSync(command, { cwd: root, env, stdio: 'inherit', shell: true });
  if (status !== 0) fail(`Lệnh thất bại: ${command}\nKiểm tra database đã chạy chưa: docker compose up -d --wait postgres`);
}

const env = { ...process.env, ...databaseUrls() };
for (const service of SERVICES) {
  runStep(`pnpm --filter @pqlc/${service}-service prisma:generate`, env);
  runStep(`pnpm --filter @pqlc/${service}-service exec prisma migrate deploy --schema prisma/schema.prisma`, env);
}
runStep('node backend/supply-service/prisma/seed.cjs', env);
if (process.argv[2] === 'setup') process.exit(0);

const serviceKey = randomBytes(32).toString('hex');
const web = process.env.PUBLIC_WEB_ORIGIN || 'http://localhost:3000';
const portal = process.env.OPERATIONS_PORTAL_ORIGIN || 'http://localhost:5174';
const publicConfig = {
  IDENTITY_API_URL: 'http://localhost:3101',
  SUPPLY_API_URL: 'http://localhost:3102',
  BOOKING_API_URL: 'http://localhost:3103',
  FIREBASE_API_KEY: 'demo-local-key',
  FIREBASE_AUTH_DOMAIN: 'localhost',
  FIREBASE_PROJECT_ID: PROJECT,
  FIREBASE_APP_ID: 'demo-local-app',
  FIREBASE_AUTH_EMULATOR_URL: 'http://127.0.0.1:9099',
};
const prefixed = (prefix) => Object.fromEntries(Object.entries(publicConfig).map(([key, value]) => [prefix + key, value]));
Object.assign(env, prefixed('NEXT_PUBLIC_'), prefixed('VITE_'), {
  FIREBASE_PROJECT_ID: PROJECT,
  FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
  IDENTITY_JWT_SECRET: randomBytes(48).toString('hex'),
  IDENTITY_ADMIN_EMAILS: process.env.IDENTITY_ADMIN_EMAILS || ADMIN_EMAIL,
  IDENTITY_SERVICE_URL: 'http://127.0.0.1:3101',
  SUPPLY_SERVICE_URL: 'http://127.0.0.1:3102',
  INTERNAL_SERVICE_KEY: serviceKey,
  SUPPLY_SERVICE_KEY: serviceKey,
  SHOW_SAMPLE_LISTINGS: 'true',
  PUBLIC_WEB_ORIGIN: web,
  OPERATIONS_PORTAL_ORIGIN: portal,
});
delete env.PORT;

const saved = existsSync(resolve(root, EMULATOR_DATA)) ? ` --import ${EMULATOR_DATA}` : '';
const commands = [
  `pnpm dlx ${FIREBASE_TOOLS} emulators:start --only auth --project ${PROJECT}${saved} --export-on-exit ${EMULATOR_DATA}`,
  ...SERVICES.map((service) => `pnpm --filter @pqlc/${service}-service dev`),
  ...(process.argv.includes('--no-web') ? [] : ['pnpm --filter @pqlc/public-web dev']),
  'pnpm --filter @pqlc/operations-portal dev',
];
const children = commands.map((command) => spawn(command, { cwd: root, env, stdio: ['ignore', 'inherit', 'inherit'], shell: true }));

let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  // Ctrl+C already reached the children; give the emulator time to save its accounts.
  setTimeout(() => {
    for (const child of children) {
      if (child.exitCode !== null) continue;
      if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      else child.kill('SIGTERM');
    }
    process.exit(code);
  }, 5000);
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
children.forEach((child, index) => child.on('exit', (code) => {
  if (stopping) return;
  console.error(`\nĐã dừng: ${commands[index]} (mã ${code}). Đang tắt các phần còn lại.`);
  stop(1);
}));

console.log(`
  Website         ${web}
  Quản trị        ${portal}
  Tài khoản admin ${ADMIN_EMAIL} (chọn "Add new account" trong cửa sổ đăng nhập thử)
  Dừng            Ctrl+C
`);
