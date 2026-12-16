// Uses only synthetic requests and a random per-run secret. No Slack connection.
const assert = require('node:assert/strict');
const { createHmac, randomBytes } = require('node:crypto');
const { slackCommand } = require('../slack');
const env = {
  SLACK_TEAM_ID: 'TEXAMPLE',
  SLACK_ROOM: 'example',
  SLACK_CHANNEL_ID: 'CEXAMPLE',
  AVAILABLE_URL: 'https://example.org/available/',
  SLACK_SIGNING_SECRET: randomBytes(32).toString('hex')
};
let cards = [];
function call(overrides = {}, age = 0, signed = true, config = env) {
  const body = Buffer.from(new URLSearchParams({
    team_id: env.SLACK_TEAM_ID, channel_id: env.SLACK_CHANNEL_ID, command: '/whosfree',
    text: 'ignore me', ...overrides
  }).toString());
  const stamp = String(Math.floor(Date.now()/1000) - age);
  const signature = createHmac('sha256', env.SLACK_SIGNING_SECRET).update('v0:' + stamp + ':').update(body).digest('hex');
  const headers = { 'x-slack-request-timestamp': stamp, 'x-slack-signature': signed ? 'v0=' + signature : '' };
  let result;
  slackCommand(room => {
    assert.equal(room, env.SLACK_ROOM);
    return { count: cards.length, cards };
  }, config)({ body, get: name => headers[name] }, {
    set() {}, sendStatus(code) { result = code; }, json(payload) { result = payload; }
  });
  return result;
}
assert.equal(call({}, 0, true, {}), 404);
assert.equal(call({}, 0, false), 401);
assert.equal(call({}, 360), 401);
assert.equal(call({}, 0, true, { ...env, SLACK_SIGNING_SECRET: 'wrong' }), 401);
assert.equal(call({ team_id: 'TOTHER' }), 403);
assert.equal(call({ channel_id: 'COTHER' }), 403);
assert.equal(call({ command: '/other' }), 403);
assert.match(call().text, /No one/);
cards = [{ displayName: 'Test name', expiresAt: new Date(Date.now() + 60000).toISOString() }];
const response = call();
assert.equal(response.response_type, 'ephemeral');
assert.match(response.text, /1 card is live/);
assert.match(response.text, /example.org\/available\/\?r=example&via=slack/);
assert.doesNotMatch(response.text, /Test name|ignore me/);
console.log('PASS: Slack command configuration, signature, scope and private summary');
