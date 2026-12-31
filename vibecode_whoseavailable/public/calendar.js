const roomCalendar = (() => {
  const { minute, selection, query, authorize } = calendarCore;
  const byId = id => document.getElementById(id);
  const panel = byId('calendarPanel');
  const check = byId('checkBusy');
  const clear = byId('clearBusy');
  const suggest = byId('useSuggestion');
  const result = byId('calendarResult');
  const extra = byId('calendarIds');
  const dedicated = byId('chatCalendar');
  const pending = byId('autoPending');
  const time = ms => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  let snapshot, timer, poll, generation = 0, board, clientId;

  function reset() {
    generation++;
    clearInterval(timer);
    clearTimeout(poll);
    snapshot = null;
    result.textContent = '';
    clear.classList.add('hidden');
    suggest.classList.add('hidden');
    pending.classList.add('hidden');
    check.disabled = byId('autoHello').disabled = false;
  }

  const remember = byId('rememberCalendars');
  const calendarKey = 'whos_available_calendar_ids';
  const fromWindow = location.hash === '#chat-time';

  function restoreCalendars() {
    extra.value = dedicated.value = '';
    remember.checked = false;
    try {
      const saved = JSON.parse(localStorage.getItem(calendarKey));
      if (typeof saved?.extra === 'string' && typeof saved.chat === 'string') {
        extra.value = saved.extra;
        dedicated.value = saved.chat;
        remember.checked = true;
      }
    } catch { /* Private browsing can disable storage. */ }
  }

  function saveCalendars() {
    try {
      if (remember.checked) localStorage.setItem(calendarKey, JSON.stringify({
        extra: extra.value.trim(), chat: dedicated.value.trim()
      }));
      else localStorage.removeItem(calendarKey);
    } catch {
      remember.checked = false;
      result.textContent = 'Could not update saved IDs. Check browser storage settings.';
    }
  }

  function leaveRoom() {
    reset();
    restoreCalendars();
  }

  function cancelAuto() {
    if (pending.classList.contains('hidden')) return;
    reset();
    result.textContent = 'Automatic offer canceled.';
  }

  function refresh() {
    if (!board) return;
    const params = new URLSearchParams({
      action: 'TEMPLATE', text: 'Drop-in chat', details: 'Join the room: ' + board.link()
    });
    byId('calendarDraft').href = 'https://calendar.google.com/calendar/render?' + params;
    const chat = dedicated.value.trim();
    byId('chatPreset').classList.toggle('hidden', !chat);
    const draft = byId('draftWindow');
    if (chat) {
      const windowParams = new URLSearchParams({
        action: 'TEMPLATE', src: chat, text: 'Available for a chat',
        details: 'Open this room and approve a Quick hello: ' + board.link() + '#chat-time'
      });
      draft.href = 'https://calendar.google.com/calendar/render?' + windowParams;
    } else draft.removeAttribute('href');
    if (!snapshot) return;
    const { start, free } = snapshot;
    const now = Date.now();
    if (now >= start + 5 * minute) {
      reset();
      result.textContent = 'Check expired. Check again for current times.';
      return;
    }
    const next = free.find(period => period.end > now && period.start < now + 60 * minute);
    const fits = [60, 30, 15, 5].find(m => now + m * minute <= next?.end);
    const recommend = fits && next.start <= now && fits !== board.minutes();
    suggest.classList.toggle('hidden', !recommend);
    if (recommend) {
      suggest.textContent = 'Use ' + fits + ' min for my next post';
      suggest.onclick = () => {
        if (Date.now() < start + 5 * minute && Date.now() + fits * minute <= next.end) board.suggest(fits);
        refresh();
      };
    }
    let message = 'No opening in the hour checked.';
    if (next?.start > now) message = 'Next opening at ' + time(next.start) + '.';
    else if (next) message = 'Free through ' + time(next.end) + '. ' +
      (fits ? 'You have room for a ' + fits + ' min post.' : 'Less than 5 min left.');
    result.textContent = 'Checked at ' + time(start) + '. ' + message +
      ' Selected visibility: ' + board.minutes() + ' min. Change it under Adjust timing.';
  }

  function allowUntil(until) {
    refresh();
    if (!snapshot) return true;
    const now = Date.now();
    if (snapshot.free.some(p => p.start <= now && p.end >= until)) return true;
    return window.confirm('This goes outside your checked free time. Share for that long anyway?');
  }

  async function run(automatic) {
    let calendars;
    try { calendars = selection(extra.value, dedicated.value); }
    catch (error) { result.textContent = error.message; return; }
    if (automatic && fromWindow && !calendars.windows) {
      dedicated.closest('details').open = true;
      dedicated.focus();
      result.textContent = 'Enter your Who’s Available calendar ID to check this preset window.';
      return;
    }
    const offer = automatic && board.prepare();
    if (automatic && !offer) return;
    reset();
    const request = generation;
    check.disabled = byId('autoHello').disabled = true;
    clear.classList.remove('hidden');
    result.textContent = 'Waiting for Google…';

    function finish(message) {
      if (request !== generation) return;
      reset();
      result.textContent = message;
    }
    function failed() {
      finish('Couldn’t check all calendars. Check IDs and permissions or try again. No automatic offer is pending.');
    }

    let token;
    try { token = await authorize(clientId, calendars); }
    catch { failed(); return; }
    if (request !== generation) return;
    if (automatic) {
      if (document.hidden || !offer.ready() || !offer.confirm()) {
        finish('Automatic offer canceled. Nothing was posted.');
        return;
      }
      pending.classList.remove('hidden');
      byId('autoStatus').textContent = 'Checking for a Quick hello…';
    }
    const deadline = Date.now() + 45 * minute;
    async function inspect() {
      const start = Date.now();
      // Cover a one-hour post made at any point before the five-minute check expires.
      const end = start + 65 * minute;
      if (automatic && (start >= deadline || document.hidden || !offer.ready())) {
        finish('Automatic offer canceled. Check your room, contacts and connection.');
        return;
      }
      const free = await query(token, calendars, start, end);
      if (request !== generation) return;
      if (!automatic) {
        snapshot = { start, free };
        check.disabled = byId('autoHello').disabled = false;
        timer = setInterval(refresh, 10000);
        refresh();
        return;
      }
      const now = Date.now();
      if (now >= deadline || document.hidden || !offer.ready() || now - start > 20000) {
        finish('Automatic offer canceled. Nothing was posted.');
        return;
      }
      const opening = free.find(p => p.start <= now && p.end >= now + 5 * minute);
      if (!opening) {
        result.textContent = 'No five-minute opening yet. Checking once a minute.';
        byId('autoStatus').textContent = 'Waiting to post a Quick hello until ' + time(deadline);
        poll = setTimeout(() => inspect().catch(failed), Math.min(minute, deadline - now));
        return;
      }
      finish('Posted one Quick hello. No further posts are scheduled.');
      offer.post(Math.min(opening.end, now + offer.minutes * minute));
      snapshot = { start, free };
      clear.classList.remove('hidden');
      timer = setInterval(refresh, 10000);
      refresh();
    }
    await inspect().catch(failed);
  }

  function init(callbacks) {
    board = callbacks;
    restoreCalendars();
    refresh();
    clear.onclick = reset;
    remember.onchange = saveCalendars;
    extra.oninput = dedicated.oninput = () => {
      reset();
      if (remember.checked) saveCalendars();
      refresh();
    };
    byId('cancelAuto').onclick = cancelAuto;
    document.addEventListener('visibilitychange', () => { if (document.hidden) cancelAuto(); });
    window.addEventListener('pagehide', reset);
    panel.addEventListener('toggle', async () => {
      try {
        clientId = await calendarCore.load();
        if (!clientId) {
          result.textContent = 'Automatic checks aren’t set up on this host. You can still compare times manually.';
          return;
        }
        byId('calendarCheck').classList.remove('hidden');
        if (fromWindow) {
          byId('autoHello').closest('details').open = true;
          if (!dedicated.value.trim()) dedicated.closest('details').open = true;
          panel.scrollIntoView({ block: 'center' });
        }
        check.onclick = () => run(false);
        byId('autoHello').onclick = () => run(true);
      } catch { result.textContent = 'Google sign-in unavailable. Try See my day.'; }
    }, { once: true });
    if (fromWindow) panel.open = true;
  }

  return { init, refresh, leaveRoom, cancelAuto, allowUntil };
})();
