// All intervals are half-open UTC milliseconds. No schedule or token goes to the board.
const calendarCore = (() => {
  const minute = 60000;

  function selection(extra, dedicated) {
    const blockers = [...new Set(['primary', ...extra.trim().split(/[\s,]+/).filter(Boolean)])];
    const windows = dedicated.trim();
    const ids = windows ? [...blockers, windows] : blockers;
    if (ids.length > 10 || (windows && blockers.includes(windows)) ||
        ids.some(id => /[\s,]/.test(id) || id.length > 256)) {
      throw new Error('Use up to ten calendars and keep the chat calendar separate.');
    }
    return { blockers, windows, ids };
  }

  function intervals(calendars, id) {
    const calendar = calendars?.[id];
    if (calendar?.errors?.length || !Array.isArray(calendar?.busy)) throw new Error();
    const periods = calendar.busy.map(p => {
      const start = Date.parse(p.start), end = Date.parse(p.end);
      if (!(start < end)) throw new Error();
      return { start, end };
    }).sort((a, b) => a.start - b.start);
    const merged = [];
    for (const period of periods) {
      const last = merged.at(-1);
      if (last && last.end >= period.start) last.end = Math.max(last.end, period.end);
      else merged.push(period);
    }
    return merged;
  }

  function openings(calendars, { blockers, windows }, start, end) {
    const busy = blockers.flatMap(id => intervals(calendars, id)).sort((a, b) => a.start - b.start);
    const allowed = windows ? intervals(calendars, windows) : [{ start, end }];
    const free = [];
    for (const window of allowed) {
      let cursor = Math.max(start, window.start);
      const limit = Math.min(end, window.end);
      for (const block of busy) {
        if (cursor >= limit || block.start >= limit) break;
        if (cursor < block.start) free.push({ start: cursor, end: block.start });
        cursor = Math.max(cursor, block.end);
      }
      if (cursor < limit) free.push({ start: cursor, end: limit });
    }
    return free;
  }

  async function query(token, calendars, start, end) {
    const response = await fetch('https://www.googleapis.com/calendar/v3/freeBusy', {
      method: 'POST', referrerPolicy: 'no-referrer', redirect: 'error',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        timeMin: new Date(start).toISOString(), timeMax: new Date(end).toISOString(),
        items: calendars.ids.map(id => ({ id }))
      }),
      signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) throw new Error();
    const data = await response.json();
    if (data.error) throw new Error();
    return openings(data.calendars, calendars, start, end);
  }

  function authorize(clientId, calendars) {
    const permission = calendars.ids.length === 1 ? 'calendar.freebusy' : 'calendar.events.freebusy';
    return new Promise((resolve, reject) => {
      google.accounts.oauth2.initTokenClient({
        client_id: clientId, scope: 'https://www.googleapis.com/auth/' + permission,
        include_granted_scopes: false,
        error_callback: reject,
        callback: response => {
          if (response.error || !response.access_token) reject();
          else resolve(response.access_token);
        }
      }).requestAccessToken();
    });
  }

  async function load() {
    const response = await fetch('api/config/calendar');
    const { clientId } = await response.json();
    if (!clientId) return null;
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.referrerPolicy = 'no-referrer';
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
    return clientId;
  }

  return { minute, selection, openings, query, authorize, load };
})();

if (typeof module !== 'undefined') module.exports = calendarCore;
