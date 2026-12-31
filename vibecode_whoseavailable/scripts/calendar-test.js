// Run with node --test scripts/calendar-test.js. Synthetic schedules only.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { selection, openings, minute } = require('../public/calendar-core');
const iso = offset => new Date(offset * minute).toISOString();
const busy = (...pairs) => ({ busy: pairs.map(([a, b]) => ({ start: iso(a), end: iso(b) })) });
const check = (calendars, ids) => openings(calendars, ids, 0, 60 * minute)
  .map(p => [p.start / minute, p.end / minute]);

test('merge overlapping blockers on all calendars, including ongoing and touching events', () => {
  const data = { primary: busy([20, 30], [-10, 5], [40, 50]), work: busy([15, 25], [30, 35], [45, 75]) };
  const ids = selection('work, work, primary', '');
  assert.deepEqual(ids.ids, ['primary', 'work']);
  assert.deepEqual(check(data, ids), [[5, 15], [35, 40]]);
});

test('chat blocks allow time only where no other commitment exists', () => {
  const data = { primary: busy([20, 25]), work: busy([30, 40]), chat: busy([5, 15], [15, 32], [39, 44]) };
  const ids = selection('work', 'chat');
  assert.deepEqual(check(data, ids), [[5, 20], [25, 30], [40, 44]]);
  assert.deepEqual(check({ ...data, chat: busy() }, ids), []);
  assert.deepEqual(check({ primary: busy() }, selection('', '')), [[0, 60]]);
});

test('inaccessible, missing or malformed calendars never yield free time', () => {
  const ids = selection('work', '');
  for (const work of [undefined, { errors: [{}], busy: [] }, busy([5, 3]), { busy: [{}] }]) {
    assert.throws(() => check({ primary: busy(), work }, ids));
  }
  assert.throws(() => selection('work', 'work'));
  assert.throws(() => selection('a,b,c,d,e,f,g,h,i,j', ''));
});
