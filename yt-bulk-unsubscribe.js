/*
 * YouTube bulk unsubscribe (v3)
 * By The ZRedliner
 * 1. Open https://www.youtube.com/feed/channels (UI language: English)
 * 2. DevTools > Console, paste this whole file, press Enter
 * 3. Load all > Export CSV > Select all, or tick / shift-click a range > Unsubscribe
 * Nothing is unsubscribed until you tick channels and confirm.
 */
(() => {
  'use strict';

  const CFG = {
    minDelay: 2000,        // ms between channels, randomised
    maxDelay: 4000,
    stepTimeout: 5000,     // ms to wait for the menu, dialog and result
    dialogWait: 4000,      // ms to wait for a confirm dialog that may not appear
    scrollWait: 1500,
    maxFailsInRow: 3,      // stop if YouTube throttles or changes its layout
  };

  if (!location.pathname.startsWith('/feed/channels')) {
    console.error('Open https://www.youtube.com/feed/channels first, then rerun.');
    return;
  }
  document.getElementById('ytbu-panel')?.remove();

  const ROW = 'ytd-channel-renderer';
  const MENU_ITEM = 'ytd-menu-service-item-renderer, tp-yt-paper-item, yt-list-item-view-model, [role="menuitem"]';
  const CLICKABLE = 'button, [role="button"], tp-yt-paper-button';

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const visible = el => !!el && el.getClientRects().length > 0;
  const text = el => (el?.textContent || '').replace(/\s+/g, ' ').trim();
  const findText = (root, sel, re) =>
    [...root.querySelectorAll(sel)].find(e => visible(e) && re.test(text(e)));
  async function waitFor(fn, timeout) {
    const end = Date.now() + timeout;
    for (;;) {
      const v = fn();
      if (v) return v;
      if (Date.now() > end) return null;
      await sleep(100);
    }
  }

  // Compare names on letters and digits only: emoji may be images in one place and text in another.
  const norm = s => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');

  function channelName(row) {
    for (const sel of ['ytd-channel-name yt-formatted-string#text', 'ytd-channel-name #text', '#channel-title #text', '#channel-title']) {
      const t = text(row.querySelector(sel));
      if (!t) continue;
      const half = (t.length - 1) / 2; // YouTube repeats the name in a hidden tooltip
      return Number.isInteger(half) && t[half] === ' ' && t.slice(0, half) === t.slice(half + 1) ? t.slice(0, half) : t;
    }
    return '';
  }

  // Locate the popup by its wording, not by element names that YouTube changes.
  function findDialog() {
    for (const yes of document.querySelectorAll(CLICKABLE)) {
      if (!visible(yes) || !/^unsubscribe$/i.test(text(yes)) || yes.closest(`#ytbu-panel, ${ROW}`)) continue;
      for (let box = yes.parentElement; box && box !== document.body; box = box.parentElement) {
        if (/unsubscribe from /i.test(text(box)))
          return { yes, no: findText(box, CLICKABLE, /^cancel$/i), title: text(box) };
      }
    }
    return null;
  }
  async function dismissDialog() {
    for (let i = 0; i < 3 && findDialog(); i++) {
      findDialog().no?.click();
      await sleep(500);
    }
  }

  const channels = new Map(); // url -> { name, url, row, box, line, done }
  let running = false, stop = false, lastBox = null;

  // ---------- UI (no innerHTML: YouTube enforces Trusted Types) ----------
  const el = (tag, css = '', txt = '') => {
    const e = document.createElement(tag);
    e.style.cssText = css;
    if (txt) e.textContent = txt;
    return e;
  };
  const panel = el('div', 'position:fixed;top:70px;right:16px;width:380px;max-height:80vh;z-index:99999;' +
    'display:flex;flex-direction:column;gap:8px;padding:12px;background:#fff;color:#111;' +
    'border:1px solid #999;border-radius:8px;font:13px Arial;box-shadow:0 4px 20px rgba(0,0,0,.4)');
  panel.id = 'ytbu-panel';
  const status = el('div', 'font-weight:bold', 'Ready');
  const filter = el('input', 'padding:6px;border:1px solid #999;background:#fff;color:#111');
  filter.placeholder = 'Filter channels';
  const list = el('div', 'overflow:auto;flex:1;min-height:120px;border:1px solid #ccc;padding:4px');
  const bar = el('div', 'display:flex;flex-wrap:wrap;gap:6px');
  const button = (label, fn) => {
    const b = el('button', 'padding:6px 8px;cursor:pointer', label);
    b.onclick = fn;
    bar.append(b);
    return b;
  };
  const say = m => { status.textContent = m; };
  const picked = () => [...channels.values()].filter(c => c.box.checked && !c.done);
  const refresh = () => say(`v3: ${channels.size} channels loaded, ${picked().length} selected`);
  const setShown = on => {
    for (const c of channels.values())
      if (c.line.style.display !== 'none' && !c.done) c.box.checked = on;
    refresh();
  };

  function scan() {
    for (const row of document.querySelectorAll(ROW)) {
      const url = row.querySelector('a[href^="/@"], a[href^="/channel/"], a[href^="/c/"], a[href^="/user/"]')?.href;
      const name = channelName(row);
      if (!url || !name) continue;
      const known = channels.get(url);
      if (known) { known.row = row; continue; }
      const line = el('label', 'display:flex;gap:6px;padding:3px;cursor:pointer');
      const box = el('input');
      box.type = 'checkbox';
      box.onclick = e => {
        const all = [...channels.values()].filter(c => c.line.style.display !== 'none' && !c.done);
        const now = all.findIndex(c => c.box === box), from = all.findIndex(c => c.box === lastBox);
        if (e.shiftKey && from >= 0)
          for (const c of all.slice(Math.min(now, from), Math.max(now, from) + 1)) c.box.checked = box.checked;
        lastBox = box;
        refresh();
      };
      line.append(box, el('span', '', name));
      list.append(line);
      channels.set(url, { name, url, row, box, line, done: false });
    }
    applyFilter();
  }
  function applyFilter() {
    const q = filter.value.toLowerCase();
    for (const c of channels.values())
      c.line.style.display = c.name.toLowerCase().includes(q) ? 'flex' : 'none';
  }
  filter.oninput = () => {
    applyFilter();
    selAll.textContent = filter.value ? 'Select matching' : 'Select all';
    selNone.textContent = filter.value ? 'Clear matching' : 'Clear all';
  };

  async function loadAll() {
    if (running) return;
    running = true; stop = false;
    try {
      let last = -1, same = 0;
      while (same < 3 && !stop) {
        window.scrollTo(0, document.documentElement.scrollHeight);
        await sleep(CFG.scrollWait);
        scan();
        same = channels.size === last ? same + 1 : 0;
        last = channels.size;
        say(`Loading... ${last}`);
      }
    } finally { running = false; }
    refresh();
  }

  function exportCsv() {
    const q = s => `"${(/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""')}"`;
    const rows = [...channels.values()].map(c => [c.name, c.url, c.done ? 'unsubscribed' : 'subscribed'].map(q).join(','));
    const a = el('a');
    a.href = URL.createObjectURL(new Blob(['\ufeffname,url,status\n' + rows.join('\n')], { type: 'text/csv' }));
    a.download = `youtube-subscriptions-${Date.now()}.csv`;
    a.click();
  }

  const closePopups = () => document.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));

  async function unsubscribe(c) {
    if (!c.row.isConnected) throw new Error('row no longer on page, click Load all');
    c.row.scrollIntoView({ block: 'center' });
    await sleep(300);
    await dismissDialog(); // left over from an earlier run
    if (findText(c.row, 'button', /^subscribe$/i)) return; // already unsubscribed
    const btn = findText(c.row, 'button', /^subscribed$/i);
    if (!btn) throw new Error('"Subscribed" button not found');
    btn.click();

    // YouTube has two layouts: "Subscribed" opens the popup directly, or a menu first.
    const isDone = () => findText(c.row, 'button', /^subscribe$/i);
    const menuItem = () => findText(document, MENU_ITEM, /^unsubscribe$/i);
    const next = await waitFor(() => isDone() || findDialog() || menuItem(), CFG.stepTimeout);
    if (!next) throw new Error('neither popup nor menu appeared');
    if (!isDone() && !findDialog()) menuItem()?.click();

    const dialog = await waitFor(() => isDone() ? 'done' : findDialog(), CFG.dialogWait);
    if (dialog && dialog !== 'done') {
      await sleep(400); // clicks during the opening animation can be ignored
      for (let i = 0; i < 3; i++) {
        const d = findDialog();
        if (!d) break;
        // Refuse to confirm if the popup names some other channel.
        const same = norm(c.name) ? norm(d.title).includes('unsubscribefrom' + norm(c.name)) : d.title.includes(c.name);
        if (!same) {
          await dismissDialog();
          throw new Error(`popup did not match this channel, cancelled: ${d.title}`);
        }
        d.yes.click();
        await waitFor(() => !findDialog(), 1500);
      }
    }
    if (!await waitFor(isDone, CFG.stepTimeout)) throw new Error('could not verify the result');
  }

  async function run() {
    if (running) return;
    const todo = picked();
    if (!todo.length) return say('Nothing selected');
    if (!confirm(`Unsubscribe from ${todo.length} of ${channels.size} channels? There is no bulk undo.`)) return;
    running = true; stop = false;
    let ok = 0, failed = 0, streak = 0, why = 'Finished';
    try {
      for (const [i, c] of todo.entries()) {
        if (stop) { why = 'Stopped'; break; }
        say(`${i + 1}/${todo.length}: ${c.name}`);
        try {
          await unsubscribe(c);
          c.done = true; c.box.checked = false; c.box.disabled = true;
          c.line.style.color = ''; c.line.style.opacity = '.45';
          ok++; streak = 0;
        } catch (e) {
          failed++; streak++;
          c.line.style.color = '#c00';
          c.line.title = e.message;
          console.warn(`[unsubscribe] ${c.name}: ${e.message}`);
          await dismissDialog();
          closePopups();
          if (streak >= CFG.maxFailsInRow) { why = `Aborted after ${streak} failures in a row`; break; }
        }
        if (i < todo.length - 1)
          await sleep(CFG.minDelay + Math.random() * (CFG.maxDelay - CFG.minDelay));
      }
    } finally { running = false; }
    say(`${why}: ${ok} unsubscribed, ${failed} failed`);
  }

  button('Load all', loadAll);
  button('Export CSV', exportCsv);
  const selAll = button('Select all', () => setShown(true));
  const selNone = button('Clear all', () => setShown(false));
  button('Invert', () => {
    for (const c of channels.values())
      if (c.line.style.display !== 'none' && !c.done) c.box.checked = !c.box.checked;
    refresh();
  });
  button('Unsubscribe', run).style.color = '#c00';
  button('Stop', () => { stop = true; });
  button('Close', () => { stop = true; panel.remove(); });
  panel.append(status, filter, list, bar);
  document.body.append(panel);
  scan();
  refresh();
})();
