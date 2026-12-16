// Node 22+. Tests the actual Socket.IO wire protocol without another dependency.
const assert = require('node:assert/strict');
const base = process.argv[2] || 'http://localhost:3127';
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const clients = [];

async function until(predicate, timeout=6000) {
  const start = Date.now();
  while (!predicate()) {
    if (Date.now() - start > timeout) throw new Error('Timed out waiting for ' + predicate);
    await delay(40);
  }
}

async function client() {
  const ws = new WebSocket(`${base.replace(/^http/, 'ws')}/socket.io/?EIO=4&transport=websocket`);
  const events = [];
  let kept = false;
  const ready = new Promise((resolve, reject) => {
    ws.addEventListener('error', reject);
    ws.addEventListener('message', ({ data }) => {
      if (data.startsWith('0')) ws.send('40');
      else if (data === '2') ws.send('3');
      else if (data.startsWith('40')) resolve();
      else if (data === '431[true]') kept = true;
      else if (data.startsWith('42')) events.push(JSON.parse(data.slice(2)));
    });
  });
  clients.push(ws);
  await Promise.race([ready, delay(5000).then(() => { throw new Error('Connection timeout'); })]);
  return {
    events,
    kept: () => kept,
    disconnect: () => ws.close(),
    keep: key => ws.send(`421${JSON.stringify(['keep-visible', key])}`),
    send: (event, data) => ws.send(`42${JSON.stringify([event, data])}`),
    roster: () => events.filter(([event]) => event === 'roster').at(-1)?.[1].users || [],
  };
}

(async () => {
  assert.equal((await (await fetch(`${base}/api/health`)).json()).ok, true);
  const [a, b, watcher] = await Promise.all([client(), client(), client()]);
  const room = `smoke-${Date.now()}`;
  const summary = async (name=room) => {
    const res = await fetch(`${base}/api/availability?room=${encodeURIComponent(name)}`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('cache-control'), /no-store/);
    return res.json();
  };
  assert.equal((await fetch(`${base}/api/availability`)).status, 400);
  assert.equal((await fetch(`${base}/api/availability?room=a&room=b`)).status, 400);
  a.send('join', { room, name: 'Smoke A' });
  b.send('join', { room, name: 'Smoke B' });
  watcher.send('join', { room });
  a.send('set-available', { minutes: 1, contactMethods: [null, { type: 'custom', value: 'https://example.com' }] });
  await until(() => watcher.roster()[0]?.name === 'Smoke A');
  assert.equal(watcher.roster()[0].name, 'Smoke A', 'anonymous visitor sees live availability');
  assert.equal(watcher.roster()[0].contactMethods.length, 1);
  const originalExpiry = watcher.roster()[0].availableUntil;
  const first = await summary();
  assert.deepEqual(first.cards, [{ modes: [], suggestedMinutes: 15, expiresAt: new Date(originalExpiry).toISOString() }]);
  assert.equal((await summary(room + '-b')).count, 0);
  a.send('update-availability', { shareName: true, conversationNote: 'not in summary', kinds: ['quick-hello'] });
  await until(() => watcher.roster()[0]?.kinds[0] === 'quick-hello');
  assert.deepEqual((await summary()).cards, [
    { displayName: 'Smoke A', modes: ['quick-hello'], suggestedMinutes: 15, expiresAt: new Date(originalExpiry).toISOString() }
  ]);
  a.send('update-availability', { shareName: false });
  a.send('extend', { minutes: 10 });
  await until(() => watcher.roster()[0]?.availableUntil === originalExpiry + 600000);
  assert.equal(watcher.roster()[0].availableUntil, originalExpiry + 600000);
  assert.equal((await summary()).cards[0].displayName, undefined);
  a.send('join', { room: `${room}-b`, name: 'Smoke A' });
  await until(() => !watcher.roster().length && a.events.filter(([event]) => event === 'responses').length >= 2);
  assert.equal(watcher.roster().length, 0, 'switch removes old roster entry');
  const before = a.events.length;
  b.send('set-available', { minutes: 1 });
  await until(() => watcher.roster()[0]?.name === 'Smoke B');
  assert.equal(a.events.length, before, 'old room broadcasts do not reach switched socket');
  assert.equal(watcher.roster()[0].name, 'Smoke B');
  b.send('done');
  await until(() => !watcher.roster().length);
  assert.equal(watcher.roster().length, 0);
  for (const event of ['join', 'set-available', 'update-availability', 'extend']) b.send(event, null);
  await delay(100);
  assert.equal((await (await fetch(`${base}/api/health`)).json()).ok, true);
  const key = require('node:crypto').randomBytes(16).toString('hex');
  b.send('set-available', { minutes: 1 });
  b.keep(key);
  await until(() => b.kept() && watcher.roster().length === 1);
  const deadline = watcher.roster()[0].availableUntil;
  assert.equal(JSON.stringify(watcher.events).includes(key), false);
  const count = watcher.events.length;
  b.disconnect();
  await until(() => watcher.events.length > count);
  assert.equal(watcher.roster().length, 1, 'opted-in card survives disconnect');
  assert.equal(JSON.stringify(await summary()).includes(key), false);
  const resumed = await client();
  resumed.send('join', { room, resumeKey: key });
  await until(() => resumed.roster().length === 1);
  assert.equal(resumed.roster().length, 1);
  assert.equal(resumed.roster()[0].availableUntil, deadline, 'resume keeps original expiry');
  resumed.send('done');
  await until(() => !watcher.roster().length);
  assert.equal(watcher.roster().length, 0, 'reconnected owner can stop the card');
  resumed.send('set-available', { minutes: 1 });
  await until(() => watcher.roster().length === 1);
  resumed.disconnect();
  await until(() => !watcher.roster().length);
  assert.equal(watcher.roster().length, 0, 'ordinary cards disappear on disconnect');
  a.send('join', { room, name: 'Smoke A' });
  a.send('set-available', { minutes: 1 });
  a.keep(key);
  await until(() => a.kept() && watcher.roster().length === 1);
  const beforeClose = watcher.events.length;
  a.disconnect();
  await until(() => watcher.events.length > beforeClose);
  assert.equal(watcher.roster().length, 1);
  console.log('PASS: health, roster, contacts, extend, room isolation, done, payloads, opt-in, reconnect, stop. Checking detached expiry…');
  const expiresAt = watcher.roster()[0].availableUntil;
  await until(() => !watcher.roster().length, 82000);
  assert.ok(Date.now() >= expiresAt - 2000, 'card survived until the deadline');
  assert.equal(watcher.roster().length, 0, 'expiry sweeper removes expired card');
  assert.equal((await summary()).count, 0);
  console.log('PASS: expiry');
})().catch(err => { console.error(err); process.exitCode = 1; }).finally(() => clients.forEach(ws => ws.close()));
