const roomCalendar = (() => {
  const minute = 60000;
  const scope = 'https://www.googleapis.com/auth/calendar.freebusy';
  const panel = document.querySelector('#calendarPanel');
  const draft = document.querySelector('#calendarDraft');
  const check = document.querySelector('#checkBusy');
  const clear = document.querySelector('#clearBusy');
  const result = document.querySelector('#calendarResult');
  let snapshot, timer, generation = 0, getMinutes, roomLink;

  function reset() {
    generation++;
    clearInterval(timer);
    snapshot = null;
    result.textContent = '';
    clear.classList.add('hidden');
    check.disabled = !window.google?.accounts?.oauth2;
  }

  function refresh() {
    if (!roomLink) return;
    const params = new URLSearchParams({
      action: 'TEMPLATE', text: 'Drop-in chat', details: 'Join the room: ' + roomLink()
    });
    draft.href = 'https://calendar.google.com/calendar/render?' + params;
    if (!snapshot) return;
    const { start, end, busy } = snapshot;
    const now = Date.now();
    const time = ms => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    if (now >= start + 5 * minute) {
      reset();
      result.textContent = 'Check expired. Check again for current busy times.';
      return;
    }
    const next = busy.find(period => period.end > now);
    const until = next?.start ?? end;
    const fits = [60, 30, 15, 5].find(m => now + m * minute <= until);
    const message = until <= now ? 'Busy now.' :
      (next ? 'Next busy time at ' : 'No busy time through ') + time(until) + '. ' +
      (fits ? 'You have room for a ' + fits + ' min post.' : 'Less than 5 min left.');
    result.textContent = 'Checked at ' + time(start) + '. ' + message +
      ' Selected visibility: ' + getMinutes() + ' min. Change it under Adjust timing.';
  }

  function allowUntil(until) {
    refresh();
    if (!snapshot) return true;
    const now = Date.now();
    const conflict = snapshot.busy.some(p => p.start < until && p.end > now);
    if (!conflict && until <= snapshot.end) return true;
    const reason = conflict ? 'This overlaps a busy time.' : 'This goes beyond the hour checked.';
    return window.confirm(reason + ' Share for that long anyway?');
  }

  async function query(token, request) {
    const start = Date.now();
    const end = start + 60 * minute;
    const response = await fetch('https://www.googleapis.com/calendar/v3/freeBusy', {
      method: 'POST', referrerPolicy: 'no-referrer', redirect: 'error',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        timeMin: new Date(start).toISOString(), timeMax: new Date(end).toISOString(),
        items: [{ id: 'primary' }]
      }),
      signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) throw new Error();
    const calendar = (await response.json()).calendars?.primary;
    if (calendar?.errors?.length || !Array.isArray(calendar?.busy)) throw new Error();
    const busy = calendar.busy.map(p => {
      const start = Date.parse(p.start), end = Date.parse(p.end);
      if (!(start < end)) throw new Error();
      return { start, end };
    }).sort((a, b) => a.start - b.start);
    if (generation !== request) return;
    snapshot = { start, end, busy };
    check.disabled = false;
    timer = setInterval(refresh, 10000);
    refresh();
  }

  function authorize(clientId) {
    reset();
    const request = generation;
    check.disabled = true;
    clear.classList.remove('hidden');
    result.textContent = 'Waiting for Google…';
    function failed() {
      if (request !== generation) return;
      reset();
      result.textContent = 'Couldn’t check your calendar. Try again or use See my day.';
    }
    try {
      google.accounts.oauth2.initTokenClient({
        client_id: clientId, scope, include_granted_scopes: false,
        error_callback: failed,
        callback: response => {
          if (request !== generation) return;
          if (response.error || !response.access_token) return failed();
          query(response.access_token, request).catch(failed);
        }
      }).requestAccessToken();
    } catch { failed(); }
  }

  function init(configUrl, link, minutes) {
    roomLink = link;
    getMinutes = minutes;
    refresh();
    clear.addEventListener('click', reset);
    panel.addEventListener('toggle', async () => {
      if (!panel.open) return;
      let clientId;
      try {
        ({ clientId } = await (await fetch(configUrl)).json());
      } catch { return; }
      if (!clientId) return;
      document.querySelector('#calendarCheck').classList.remove('hidden');
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.referrerPolicy = 'no-referrer';
      script.onload = () => {
        check.disabled = false;
        check.onclick = () => authorize(clientId);
      };
      script.onerror = () => { result.textContent = 'Google sign-in unavailable. Try See my day.'; };
      document.head.append(script);
    }, { once: true });
  }

  return { init, refresh, reset, allowUntil };
})();
