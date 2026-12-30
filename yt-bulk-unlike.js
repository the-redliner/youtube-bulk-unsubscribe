/*
 * YouTube bulk unlike (v2)
 * By The ZRedliner
 * 1. Open https://www.youtube.com/playlist?list=LL (UI language: English)
 * 2. DevTools > Console, paste this whole file, press Enter
 * 3. Load all > Export CSV > Select all, or tick / shift-click a range > Unlike
 * Nothing is unliked until you tick videos and confirm.
 */
(() => {
  'use strict';

  const CFG = {
    minDelay: 1000,        // ms between videos, randomised
    maxDelay: 2500,
    stepTimeout: 8000,     // ms to wait for the menu, YouTube's reply, or the next page of videos
    maxFailsInRow: 3,      // stop if YouTube throttles or changes its layout
  };

  if (new URLSearchParams(location.search).get('list') !== 'LL') {
    console.error('Open https://www.youtube.com/playlist?list=LL first, then rerun.');
    return;
  }
  document.getElementById('ytul-panel')?.remove();

  const ROW = 'yt-lockup-view-model';
  const MENU_ITEM = 'button[role="menuitem"]';
  const REMOVE = /^remove from liked videos$/i;

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const visible = el => !!el && el.getClientRects().length > 0;
  const text = el => (el?.textContent || '').replace(/\s+/g, ' ').trim();
  async function waitFor(fn, timeout) {
    const end = Date.now() + timeout;
    for (;;) {
      const v = fn();
      if (v) return v;
      if (Date.now() > end) return null;
      await sleep(100);
    }
  }

  // Always look rows up by video ID: YouTube can reuse row elements as the list shrinks.
  const rowId = row => row.querySelector('a[href*="/watch"]')?.href.match(/[?&]v=([\w-]{11})/)?.[1];
  const rowFor = id => [...document.querySelectorAll(`${ROW} a[href*="v=${id}"]`)].map(a => a.closest(ROW)).find(visible);
  const menuItems = () => [...document.querySelectorAll(MENU_ITEM)].filter(visible);

  const videos = new Map(); // id -> { id, title, channel, box, line, done }
  let running = false, stop = false, lastBox = null;

  // ---------- UI (no innerHTML: YouTube enforces Trusted Types) ----------
  const el = (tag, css = '', txt = '') => {
    const e = document.createElement(tag);
    e.style.cssText = css;
    if (txt) e.textContent = txt;
    return e;
  };
  const panel = el('div', 'position:fixed;top:70px;right:16px;width:400px;max-height:80vh;z-index:99999;' +
    'display:flex;flex-direction:column;gap:8px;padding:12px;background:#fff;color:#111;' +
    'border:1px solid #999;border-radius:8px;font:13px Arial;box-shadow:0 4px 20px rgba(0,0,0,.4)');
  panel.id = 'ytul-panel';
  const status = el('div', 'font-weight:bold', 'Ready');
  const filter = el('input', 'padding:6px;border:1px solid #999;background:#fff;color:#111');
  filter.placeholder = 'Filter by title or channel';
  const list = el('div', 'overflow:auto;flex:1;min-height:120px;border:1px solid #ccc;padding:4px');
  const bar = el('div', 'display:flex;flex-wrap:wrap;gap:6px');
  const button = (label, fn) => {
    const b = el('button', 'padding:6px 8px;cursor:pointer', label);
    b.onclick = fn;
    bar.append(b);
    return b;
  };
  const say = m => { status.textContent = m; };
  const all = () => [...videos.values()];
  const picked = () => all().filter(v => v.box.checked && !v.done);
  const shown = () => all().filter(v => v.line.style.display !== 'none' && !v.done);
  const refresh = () => { if (!running) say(`v2: ${videos.size} videos loaded, ${picked().length} selected`); };

  function scan() {
    for (const row of document.querySelectorAll(ROW)) {
      const id = visible(row) && rowId(row);
      if (!id || videos.has(id)) continue;
      const title = text(row.querySelector('h3')) || id;
      const channel = text(row.querySelector('yt-content-metadata-view-model a'));
      const line = el('label', 'display:flex;gap:6px;padding:3px;cursor:pointer');
      const box = el('input');
      box.type = 'checkbox';
      box.onclick = e => {
        const vs = shown();
        const now = vs.findIndex(v => v.box === box), from = vs.findIndex(v => v.box === lastBox);
        if (e.shiftKey && from >= 0)
          for (const v of vs.slice(Math.min(now, from), Math.max(now, from) + 1)) v.box.checked = box.checked;
        lastBox = box;
        refresh();
      };
      line.append(box, el('span', '', channel ? `${title} (${channel})` : title));
      list.append(line);
      videos.set(id, { id, title, channel, box, line, done: false });
    }
    applyFilter();
  }
  function applyFilter() {
    const q = filter.value.toLowerCase();
    for (const v of videos.values())
      v.line.style.display = `${v.title} ${v.channel}`.toLowerCase().includes(q) ? 'flex' : 'none';
  }

  async function loadAll() {
    if (running) return;
    running = true; stop = false;
    try {
      for (let misses = 0; misses < 2 && !stop;) {
        const before = videos.size;
        window.scrollTo(0, 0); // move away and back so the page notices the scroll
        await sleep(150);
        window.scrollTo(0, document.documentElement.scrollHeight);
        await waitFor(() => { scan(); return stop || videos.size > before; }, CFG.stepTimeout);
        misses = videos.size > before ? 0 : misses + 1;
        say(`Loading... ${videos.size}`);
      }
    } finally { running = false; }
    window.scrollTo(0, 0);
    refresh();
  }

  function exportCsv() {
    const q = s => `"${(/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""')}"`;
    const rows = all().map(v => [v.title, v.channel, `https://www.youtube.com/watch?v=${v.id}`, v.done ? 'unliked' : 'liked'].map(q).join(','));
    const a = el('a');
    a.href = URL.createObjectURL(new Blob(['\ufefftitle,channel,url,status\n' + rows.join('\n')], { type: 'text/csv' }));
    a.download = `youtube-liked-videos-${Date.now()}.csv`;
    a.click();
  }

  async function closeMenu() {
    if (!menuItems().length) return;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
    if (!await waitFor(() => !menuItems().length, 2000)) throw new Error('an open menu would not close');
  }

  // YouTube leaves the row on screen after an unlike, so success is read from its own
  // like/removelike request. This only observes that request; it does not send any.
  async function clickAndConfirm(item) {
    const original = window.fetch;
    let reply = null;
    const watcher = async function (...args) {
      const url = args[0] instanceof Request ? args[0].url : String(args[0]);
      const mine = url.includes('/like/removelike');
      try {
        const res = await original.apply(this, args);
        if (mine) reply = { ok: res.ok, status: `HTTP ${res.status}` };
        return res;
      } catch (e) {
        if (mine) reply = { ok: false, status: 'network error' };
        throw e;
      }
    };
    window.fetch = watcher;
    try {
      item.click();
      await waitFor(() => reply, CFG.stepTimeout);
    } finally {
      if (window.fetch === watcher) window.fetch = original;
    }
    if (!reply) throw new Error('clicked, but no reply from YouTube was seen; reload to check');
    if (!reply.ok) throw new Error(`YouTube refused the unlike (${reply.status})`);
  }

  async function unlike(v) {
    await closeMenu(); // a menu left open could belong to another video
    let row = rowFor(v.id);
    if (!row) throw new Error('video is not on the page, reload and click Load all');
    row.scrollIntoView({ block: 'center' });
    await sleep(300);
    row = rowFor(v.id);
    const more = row?.querySelector('button[aria-label="More actions"]');
    if (!more) throw new Error('"More actions" button not found');
    more.click();
    const item = await waitFor(() => menuItems().find(m => REMOVE.test(text(m))), CFG.stepTimeout);
    if (!item) throw new Error('"Remove from Liked videos" not found in the menu');
    await clickAndConfirm(item);
    const done = rowFor(v.id);
    if (done) done.style.display = 'none'; // unliked, but YouTube keeps showing it
  }

  async function run() {
    if (running) return;
    const todo = picked();
    if (!todo.length) return say('Nothing selected');
    if (!confirm(`Unlike ${todo.length} of ${videos.size} videos? There is no bulk undo.`)) return;
    running = true; stop = false;
    let ok = 0, failed = 0, streak = 0, why = 'Finished';
    try {
      for (const [i, v] of todo.entries()) {
        if (stop) { why = 'Stopped'; break; }
        say(`${i + 1}/${todo.length}: ${v.title}`);
        try {
          await unlike(v);
          v.done = true; v.box.checked = false; v.box.disabled = true;
          v.line.style.color = ''; v.line.style.opacity = '.45';
          ok++; streak = 0;
        } catch (e) {
          failed++; streak++;
          v.line.style.color = '#c00';
          v.line.title = e.message;
          console.warn(`[unlike] ${v.title}: ${e.message}`);
          if (streak >= CFG.maxFailsInRow) { why = `Aborted after ${streak} failures in a row`; break; }
        }
        if (i < todo.length - 1)
          await sleep(CFG.minDelay + Math.random() * (CFG.maxDelay - CFG.minDelay));
      }
    } finally { running = false; }
    say(`${why}: ${ok} unliked, ${failed} failed`);
  }

  const setShown = on => { for (const v of shown()) v.box.checked = on; refresh(); };
  button('Load all', loadAll);
  button('Export CSV', exportCsv);
  const selAll = button('Select all', () => setShown(true));
  const selNone = button('Clear all', () => setShown(false));
  button('Invert', () => { for (const v of shown()) v.box.checked = !v.box.checked; refresh(); });
  button('Unlike', run).style.color = '#c00';
  button('Stop', () => { stop = true; });
  button('Close', () => { stop = true; panel.remove(); });
  filter.oninput = () => {
    applyFilter();
    selAll.textContent = filter.value ? 'Select matching' : 'Select all';
    selNone.textContent = filter.value ? 'Clear matching' : 'Clear all';
  };
  panel.append(status, filter, list, bar);
  document.body.append(panel);
  scan();
  refresh();
})();
