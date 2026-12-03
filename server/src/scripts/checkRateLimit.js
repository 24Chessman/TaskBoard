// Hand-run check of the auth rate limit: node src/scripts/checkRateLimit.js (from server/).
// Not imported by the app and not run by npm start or CI. It starts the real server with AUTH_RATE_LIMIT_MAX=3 in
// production mode on port 5077, against the database in server/.env (development only), and deletes the one user it
// registers by id.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import User from '../models/User.js';

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, '../../.env') });

const PORT = 5077;
const BASE = `http://127.0.0.1:${PORT}/api`;
const MESSAGE = 'Too many attempts. Please wait a few minutes and try again.';
const email = `ratelimit-${Date.now()}@example.com`;
const password = `pw-${Math.random().toString(36).slice(2)}A1`;

const post = (route, body, ip) =>
  fetch(`${BASE}${route}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip },
    body: JSON.stringify(body),
  });
const login = (pw, ip) => post('/auth/login', { email, password: pw }, ip);

const server = spawn(process.execPath, [path.resolve(here, '../server.js')], {
  env: { ...process.env, NODE_ENV: 'production', PORT: String(PORT), AUTH_RATE_LIMIT_MAX: '3' },
  stdio: 'ignore',
});
let userId;

try {
  for (let i = 0; ; i += 1) {
    const health = await fetch(`${BASE}/health`).then((r) => r.json()).catch(() => null);
    if (health?.data?.db === 'connected') break;
    assert.ok(i < 60, 'server did not become healthy');
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  const created = await post('/auth/register', { name: 'Rate Limit Check', email, password }, '198.51.100.1');
  assert.equal(created.status, 201);
  userId = (await created.json()).data.user._id;

  // successful logins never count: five in a row, well over the limit of 3
  for (let i = 0; i < 5; i += 1) assert.equal((await login(password, '203.0.113.1')).status, 200);
  console.log('ok  5 successful logins, none counted');

  for (let i = 1; i <= 3; i += 1) assert.equal((await login('wrong-password', '203.0.113.1')).status, 401);
  const blocked = await login('wrong-password', '203.0.113.1');
  assert.equal(blocked.status, 429);
  assert.deepEqual(await blocked.json(), { success: false, message: MESSAGE });
  assert.ok(blocked.headers.get('ratelimit-limit'), 'standard RateLimit headers expected');
  assert.equal(blocked.headers.get('x-ratelimit-limit'), null);
  console.log('ok  4th failed login is 429 with the message and standard headers');

  // trust proxy: another client address behind the proxy has its own counter
  assert.equal((await login('wrong-password', '203.0.113.2')).status, 401);
  console.log('ok  a different client IP (X-Forwarded-For) is not blocked');

  // register counts every request: 3 allowed, the 4th refused, even though they are only validation errors
  for (let i = 1; i <= 3; i += 1) assert.equal((await post('/auth/register', {}, '203.0.113.3')).status, 400);
  assert.equal((await post('/auth/register', {}, '203.0.113.3')).status, 429);
  console.log('ok  4th register request is 429');
  console.log('PASS');
} finally {
  server.kill();
  if (userId) {
    await mongoose.connect(process.env.MONGO_URI);
    const { deletedCount } = await User.deleteOne({ _id: userId });
    console.log(`cleanup: deleted ${deletedCount} throwaway user by id`);
    await mongoose.disconnect();
  }
}
