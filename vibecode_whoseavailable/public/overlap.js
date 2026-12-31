(() => {
  const { minute, selection, authorize, query } = calendarCore;
  const slot = 15 * minute;
  const now = Date.now();
  const first = Math.ceil(now / slot) * slot;
  const last = now + 24 * 60 * minute;
  const byId = id => document.getElementById(id);
  const selected = new Set();
  const incoming = location.hash.slice(1);
  const proposed = /^v1(\.\d{1,10}){1,96}$/.test(incoming)
    ? new Set(incoming.split('.').slice(1).map(n => Number(n) * slot)) : new Set();
  const options = [];
  for (let start = first; start + slot <= last; start += slot) {
    if (!incoming || proposed.has(start)) options.push(start);
  }
  byId('intro').textContent = incoming
    ? 'Someone proposed these times. Pick the ones that also work for you. Send the narrower link back or pass it along to the next person.'
    : 'Pick times you’d like to offer and send the link directly. Each person can narrow the list and pass it on. Nothing appears on the live board.';
  byId('timezone').textContent = 'Times shown in ' + Intl.DateTimeFormat().resolvedOptions().timeZone +
    '. Recipients see their own local time.';
  const copy = byId('copyTimes');
  const status = byId('copyStatus');
  const filterStatus = byId('filterStatus');
  const filter = byId('filterTimes');
  let generation = 0, filtered = null, expiry, clientId;

  function count() {
    copy.disabled = !selected.size;
    status.textContent = selected.size ? selected.size + ' selected' : 'No times selected';
    byId('copyFallback').classList.add('hidden');
  }

  function render() {
    const slots = byId('slots');
    slots.replaceChildren();
    const current = Date.now();
    const visible = options.filter(start => start >= current &&
      (!filtered || filtered.some(p => p.start <= start && p.end >= start + slot)));
    for (const start of selected) if (!visible.includes(start)) selected.delete(start);
    if (!visible.length) {
      slots.textContent = filtered ? 'No matching times. Try clearing the filter.' :
        'No upcoming times in this link. Ask for a fresh link.';
    }
    let group, previous;
    for (const start of visible) {
      const date = new Date(start);
      const heading = date.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
      if (heading !== previous) {
        const h = document.createElement('h3');
        h.textContent = heading;
        group = document.createElement('div');
        group.className = 'time-grid';
        slots.append(h, group);
        previous = heading;
      }
      const button = document.createElement('button');
      button.className = 'secondary-btn';
      button.textContent = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      button.title = date.toString();
      button.setAttribute('aria-pressed', selected.has(start));
      button.onclick = () => {
        if (start < Date.now()) return render();
        if (selected.has(start)) selected.delete(start);
        else selected.add(start);
        button.setAttribute('aria-pressed', selected.has(start));
        count();
      };
      group.append(button);
    }
    count();
  }

  byId('clearTimes').onclick = () => { selected.clear(); render(); };
  copy.onclick = async () => {
    render();
    if (!selected.size) return;
    const url = new URL(location.pathname, location.origin);
    url.hash = 'v1.' + [...selected].sort((a, b) => a - b).map(start => start / slot).join('.');
    try {
      await navigator.clipboard.writeText(url.href);
      status.textContent = 'Copied. Share the link directly with the next person.';
    } catch {
      const input = byId('copyFallback');
      input.value = url.href;
      input.classList.remove('hidden');
      input.select();
      status.textContent = 'Copy the selected link.';
    }
  };

  function clearFilter() {
    generation++;
    clearTimeout(expiry);
    filtered = null;
    filter.disabled = false;
    filterStatus.textContent = '';
    byId('slotHeading').textContent = 'Choose 15-minute slots';
    render();
  }
  byId('resetTimes').onclick = byId('calendarIds').oninput = byId('chatCalendar').oninput = clearFilter;
  byId('filters').addEventListener('toggle', async () => {
    try { clientId = await calendarCore.load(); } catch { /* Manual selection stays available. */ }
    if (clientId) byId('googleOptions').classList.remove('hidden');
    else filterStatus.textContent = 'Google checks are unavailable here. Pick times manually.';
  }, { once: true });

  filter.onclick = async () => {
    clearFilter();
    const request = generation;
    let calendars;
    try { calendars = selection(byId('calendarIds').value, byId('chatCalendar').value); }
    catch (error) { filterStatus.textContent = error.message; return; }
    filter.disabled = true;
    filterStatus.textContent = 'Checking busy times…';
    try {
      const token = await authorize(clientId, calendars);
      if (generation !== request) return;
      const free = await query(token, calendars, now, last);
      if (generation !== request) return;
      filtered = free;
      byId('slotHeading').textContent = 'Open 15-minute slots';
      filterStatus.textContent = 'Filtered. Picks that conflict have been removed.';
      expiry = setTimeout(() => {
        clearFilter();
        filterStatus.textContent = 'Filter expired after five minutes. Check again for updates.';
      }, 5 * minute);
      render();
    } catch {
      if (generation === request) filterStatus.textContent = 'Couldn’t check every calendar. Showing unfiltered times.';
    } finally {
      if (generation === request) filter.disabled = false;
    }
  };
  window.addEventListener('hashchange', () => location.reload());
  render();
})();
