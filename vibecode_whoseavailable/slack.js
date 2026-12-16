const { createHmac, timingSafeEqual } = require('node:crypto');

// Optional Slack app. The signing secret, team and room are server settings.
// No OAuth token, outgoing HTTP requests, channel history or persistent records.
function slackCommand(summary, env = process.env) {
  return (req, res) => {
    res.set('Cache-Control', 'no-store');
    const { SLACK_SIGNING_SECRET: secret, SLACK_TEAM_ID: team,
      SLACK_ROOM: room, AVAILABLE_URL: url } = env;
    if (!secret || !team || !room || room.length > 32 || !/^https:\/\/[^?#<>|\s]+\/$/.test(url)) {
      return res.sendStatus(404);
    }
    const stamp = req.get('x-slack-request-timestamp');
    const signature = req.get('x-slack-signature') || '';
    if (!Buffer.isBuffer(req.body) || !/^\d{10}$/.test(stamp) ||
        Math.abs(Date.now() / 1000 - Number(stamp)) > 300 || !/^v0=[a-f0-9]{64}$/.test(signature)) {
      return res.sendStatus(401);
    }
    const hash = createHmac('sha256', secret).update('v0:' + stamp + ':').update(req.body).digest('hex');
    if (!timingSafeEqual(Buffer.from('v0=' + hash), Buffer.from(signature))) return res.sendStatus(401);
    const form = new URLSearchParams(req.body.toString());
    if (form.get('team_id') !== team || form.get('command') !== '/whosfree' ||
        (env.SLACK_CHANNEL_ID && form.get('channel_id') !== env.SLACK_CHANNEL_ID)) {
      return res.sendStatus(403);
    }
    const { count, cards } = summary(room);
    const status = count ? count + (count === 1 ? ' card is' : ' cards are') + ' live. Next expiry ' +
      '<!date^' + Math.floor(Date.parse(cards[0].expiresAt) / 1000) + '^{time}|' + cards[0].expiresAt + '>.' :
      'No one has posted availability right now.';
    res.json({
      response_type: 'ephemeral',
      text: status + ' <' + url + '?r=' + encodeURIComponent(room) + '&via=slack|Open the room or add yourself>'
    });
  };
}

module.exports = { slackCommand };
