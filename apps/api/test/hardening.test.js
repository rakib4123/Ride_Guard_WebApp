/** Limits, storage safety and durable trip storage: what keeps a public API standing. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { createApp } = require('../dist/app.setup');
const { RateLimiter, clientKey } = require('../dist/limits/rate-limit');
const { TrafficService } = require('../dist/traffic/traffic.service');
const { FileTripsRepository } = require('../dist/trips/file-trips.repository');
const { SupabaseTripsRepository } = require('../dist/trips/supabase-trips.repository');

const FEATURES = {
  Bike_Speed: 30, Speed_Limit: 40, Talk_While_Riding: 'Never', Weather: 'Clear', Road_condition: 'Dry',
  Time_of_Day: 'Noon', Road_Type: 'City Road', Traffic_Density: 4, Is_Dark: false, Area: 'Urban',
};

async function withApp(fn) {
  const app = await createApp({ logger: false });
  await app.listen(0, '127.0.0.1');
  try { await fn(`http://127.0.0.1:${app.getHttpServer().address().port}/api`); } finally { await app.close(); }
}
const post = (url, body, headers = {}) =>
  fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });

test('a route as long as the API says it allows is scored, not refused as too large', async () => {
  await withApp(async (base) => {
    const p = Array.from({ length: 5000 }, (_, i) => ({ lat: 23.7 + i * 0.0001234, lon: 90.4 + i * 0.0000123 }));
    const res = await post(`${base}/score/route`, { features: FEATURES, path: p });
    assert.equal(res.status, 201);
  });
});

test('one client over the limit gets 429 while others carry on', async () => {
  await withApp(async (base) => {
    const hit = (ip) => post(`${base}/traffic/route`, {}, { 'cf-connecting-ip': ip }).then((r) => r.status);
    const seen = [];
    for (let i = 0; i < 25; i++) seen.push(await hit('203.0.113.1'));
    assert.equal(seen[0], 400); // reaches validation
    assert.equal(seen.at(-1), 429);
    assert.equal(await hit('203.0.113.2'), 400);
  });
});

test('the limiter allows again in the next minute', () => {
  const l = new RateLimiter(2, 60_000);
  assert.deepEqual([l.take('a', 0), l.take('a', 1), l.take('a', 2)], [true, true, false]);
  assert.equal(l.take('a', 60_000), true);
});

test('riders behind an unknown proxy are not lumped together as one client', () => {
  const req = (headers) => ({ headers, socket: { remoteAddress: '10.0.0.1' } });
  assert.equal(clientKey(req({ 'cf-connecting-ip': '203.0.113.9' })), '203.0.113.9');
  assert.equal(clientKey(req({ 'x-forwarded-for': '1.2.3.4' })), null);
  assert.equal(clientKey(req({})), '10.0.0.1');
});

test('paid traffic lookups stop at the daily budget', async (t) => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => { calls++; return { ok: false, status: 500, text: async () => '' }; });
  process.env.GOOGLE_MAPS_SERVER_KEY = 'test-key';
  process.env.TRAFFIC_DAILY_LIMIT = '2';
  try {
    const s = new TrafficService();
    const go = (n) => s.route({ lat: n, lon: 90 }, { lat: 24, lon: 90 });
    await go(1); await go(2);
    assert.deepEqual(await go(3), { available: false, reason: 'daily-limit' });
    assert.equal(calls, 2);
  } finally { delete process.env.GOOGLE_MAPS_SERVER_KEY; delete process.env.TRAFFIC_DAILY_LIMIT; }
});

test('a damaged trips file is set aside, never overwritten', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rg-'));
  process.env.TRIPS_DATA_FILE = path.join(dir, 'trips.json');
  try {
    fs.writeFileSync(process.env.TRIPS_DATA_FILE, '[{"trip_id":"old"');
    const repo = new FileTripsRepository();
    await repo.save({ trip_id: 'new' });
    assert.deepEqual((await repo.findAll()).map((x) => x.trip_id), ['new']);
    const kept = fs.readdirSync(dir).find((f) => f.includes('.damaged-'));
    assert.match(fs.readFileSync(path.join(dir, kept), 'utf-8'), /old/);
  } finally { delete process.env.TRIPS_DATA_FILE; fs.rmSync(dir, { recursive: true }); }
});

/** A stand-in for Supabase's REST endpoint, keeping rows in memory. */
function fakeSupabase() {
  const rows = []; const requests = [];
  const http = async (url, init = {}) => {
    const u = new URL(url); requests.push({ u, init });
    if (init.method === 'POST') { rows.push(JSON.parse(init.body)); return { ok: true, status: 201 }; }
    const id = u.searchParams.get('trip_id')?.replace('eq.', '');
    const offset = Number(u.searchParams.get('offset') ?? 0); const limit = Number(u.searchParams.get('limit') ?? 1e9);
    const found = (id ? rows.filter((r) => r.trip_id === id) : rows).slice(offset, offset + limit);
    return { ok: true, status: 200, json: async () => found.map((r) => ({ data: r.data })),
      headers: new Headers({ 'content-range': `0-0/${rows.length}` }) };
  };
  return { rows, requests, http };
}

test('trips saved to the database come back, however many there are', async () => {
  const db = fakeSupabase();
  const repo = new SupabaseTripsRepository('https://x.test', 'sb_secret_x', db.http);
  for (let i = 0; i < 1203; i++) await repo.save({ trip_id: `t${i}` });
  assert.equal((await repo.findAll()).length, 1203);
  assert.equal(await repo.count(), 1203);
  assert.deepEqual(await repo.findById('t7'), { trip_id: 't7' });
  assert.equal(await repo.findById('nope'), null);
});

test('the database key goes where Supabase accepts it', async () => {
  for (const [key, auth] of [['sb_secret_x', undefined], ['eyJ.legacy.key', 'Bearer eyJ.legacy.key']]) {
    const db = fakeSupabase();
    await new SupabaseTripsRepository('https://x.test/', key, db.http).save({ trip_id: 'a' });
    assert.equal(db.requests[0].init.headers.apikey, key);
    assert.equal(db.requests[0].init.headers.Authorization, auth);
  }
});

test('a trip the database refuses is reported, not dropped in silence', async () => {
  const repo = new SupabaseTripsRepository('https://x.test', 'k', async () => ({ ok: false, status: 500, text: async () => 'no' }));
  await assert.rejects(() => repo.save({ trip_id: 'a' }), /500/);
});
