// Dexter Quotes: vanilla ES module, no dependencies.
// Quotes live in data/quotes.json. Each has a stable `id`, which is used for
// deep links (#12), favourites and the "seen" counter.

const SITE_URL = 'https://pavan-98.github.io/dexterquotes/';
const LONG_QUOTE = 220;
const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(`dq:${key}`)) ?? fallback; } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(`dq:${key}`, JSON.stringify(value)); } catch { /* private mode */ }
  },
};

const $ = (sel, root = document) => root.querySelector(sel);
const el = {
  card: $('#quote'),
  text: $('#quote-text'),
  author: $('#quote-author'),
  source: $('#quote-source'),
  count: $('#quote-count'),
  badge: $('#quote-badge'),
  drip: $('.drip'),
  prev: $('[data-action="prev"]'),
  fav: $('[data-action="fav"]'),
  speak: $('[data-action="speak"]'),
  tweet: $('#tweet'),
  stats: $('#stats'),
  toast: $('#toast'),
  dialog: $('#browser'),
  search: $('#search'),
  results: $('#results'),
  resultCount: $('#result-count'),
};

const state = {
  quotes: [],
  byId: new Map(),
  bag: [],            // shuffled ids not yet shown in this round
  history: [],        // ids shown, for the Back button
  current: null,
  favs: new Set(store.get('favs', [])),
  seen: new Set(store.get('seen', [])),
};

/* ---------------- Utilities ---------------- */

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function quoteOfTheDay(date = new Date()) {
  // Same quote for everyone on the same calendar day (local time).
  const key = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
  let h = 2166136261;
  for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return state.quotes[(h >>> 0) % state.quotes.length];
}

function permalink(q) { return `${SITE_URL}#${q.id}`; }
function plain(q) { return `“${q.text.replace(/^[“"]|[”"]$/g, '')}” — ${q.author}`; }

let toastTimer;
function toast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('show'), 2200);
}

function withTransition(update) {
  if (!document.startViewTransition || reducedMotion.matches) return update();
  // Rapid presses skip the previous transition; that rejection is expected.
  document.startViewTransition(update).ready.catch(() => {});
}

/* ---------------- Rendering ---------------- */

function render(q, { isToday = false } = {}) {
  const paint = () => {
    el.text.replaceChildren(Object.assign(document.createElement('p'), { textContent: q.text }));
    el.text.classList.toggle('long', q.text.length > LONG_QUOTE);
    el.author.textContent = q.author;
    el.source.textContent = q.source ?? '';
    el.source.hidden = !q.source;
    el.count.textContent = `Case file #${String(q.id).padStart(3, '0')} / ${state.quotes.length}`;
    el.badge.hidden = !isToday;
  };
  withTransition(paint);

  state.current = q;
  el.card.removeAttribute('aria-busy');
  el.prev.disabled = state.history.length < 2;
  el.fav.setAttribute('aria-pressed', state.favs.has(q.id));
  el.fav.title = state.favs.has(q.id) ? 'Remove from slide box (F)' : 'Save to slide box (F)';

  const tweet = new URL('https://x.com/intent/post');
  tweet.searchParams.set('text', plain(q));
  tweet.searchParams.set('url', permalink(q));
  tweet.searchParams.set('hashtags', 'Dexter');
  el.tweet.href = tweet;

  history.replaceState(null, '', `#${q.id}`);
  document.title = `“${q.text.slice(0, 50).trim()}…” — Dexter Quotes`;

  state.seen.add(q.id);
  store.set('seen', [...state.seen]);
  renderStats();
  stopSpeaking();

  if (!reducedMotion.matches) {
    el.drip.classList.remove('falling');
    void el.drip.offsetWidth; // restart the animation
    el.drip.classList.add('falling');
  }
}

function renderStats() {
  const seen = state.seen.size;
  const total = state.quotes.length;
  const favs = state.favs.size;
  const parts = [`${seen} of ${total} read`];
  if (favs) parts.push(`${favs} in your slide box`);
  if (seen >= total) parts.push('every case closed');
  el.stats.textContent = parts.join(' · ');
}

/* ---------------- Navigation ---------------- */

function show(q, opts) {
  if (!q) return;
  if (state.history.at(-1) !== q.id) state.history.push(q.id);
  render(q, opts);
}

function next() {
  if (!state.bag.length) {
    // New round: every quote once before any repeats, never the same twice in a row.
    state.bag = shuffle(state.quotes.map((q) => q.id));
    if (state.bag.at(-1) === state.current?.id) state.bag.unshift(state.bag.pop());
  }
  show(state.byId.get(state.bag.pop()));
}

function prev() {
  if (state.history.length < 2) return;
  state.history.pop();
  render(state.byId.get(state.history.at(-1)));
}

function today() {
  show(quoteOfTheDay(), { isToday: true });
}

function idFromHash() {
  const n = Number(location.hash.slice(1));
  return Number.isInteger(n) ? state.byId.get(n) : undefined;
}

/* ---------------- Actions ---------------- */

function toggleFav() {
  const { id } = state.current;
  if (state.favs.has(id)) {
    state.favs.delete(id);
    toast('Removed from your slide box');
  } else {
    state.favs.add(id);
    toast('Saved to your slide box 🩸');
  }
  store.set('favs', [...state.favs]);
  el.fav.setAttribute('aria-pressed', state.favs.has(id));
  renderStats();
  if (el.dialog.open) renderResults();
}

async function copy() {
  try {
    await navigator.clipboard.writeText(`${plain(state.current)}\n${permalink(state.current)}`);
    toast('Copied. Every contact leaves a trace.');
  } catch {
    toast('Copy failed. Your browser blocked the clipboard.');
  }
}

async function share() {
  const q = state.current;
  const data = { title: 'Dexter Quotes', text: plain(q), url: permalink(q) };
  if (navigator.share) {
    try { await navigator.share(data); } catch (err) { if (err.name !== 'AbortError') copy(); }
  } else {
    copy();
  }
}

/* Draws the current quote onto a 1080×1350 canvas (good for Instagram/Stories). */
async function downloadImage() {
  const q = state.current;
  const W = 1080, H = 1350, PAD = 110;
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = canvas.getContext('2d');
  const serif = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';
  const sans = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#141418');
  bg.addColorStop(1, '#070708');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W * .85, 0, 0, W * .85, 0, W * .9);
  glow.addColorStop(0, 'rgba(208,20,43,.35)');
  glow.addColorStop(1, 'rgba(208,20,43,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Slide strip + drop
  ctx.fillStyle = '#d0142b';
  ctx.fillRect(PAD, 0, W - PAD * 2, 8);
  drawDrop(ctx, PAD + 40, 150, 34);

  // Fit the quote: shrink the font until it fits the space.
  const text = q.text;
  const maxW = W - PAD * 2;
  const top = 260, bottom = H - 260;
  let size = 88, lines;
  do {
    ctx.font = `500 ${size}px ${serif}`;
    lines = wrap(ctx, text, maxW);
    size -= 2;
  } while (lines.length * size * 1.4 > bottom - top && size > 28);
  size += 2;
  const lh = size * 1.4;
  ctx.fillStyle = '#ece8e4';
  ctx.textBaseline = 'top';
  const blockH = lines.length * lh;
  let y = top + (bottom - top - blockH) / 2;
  for (const line of lines) { ctx.fillText(line, PAD, y); y += lh; }

  ctx.font = `600 36px ${sans}`;
  ctx.fillStyle = '#d0142b';
  const authorY = Math.min(y + 40, H - 230);
  ctx.fillText(`— ${q.author}`, PAD, authorY);
  if (q.source) {
    ctx.font = `italic 400 28px ${serif}`;
    ctx.fillStyle = '#9a938e';
    ctx.fillText(q.source, PAD, authorY + 52);
  }

  ctx.font = `500 26px ${sans}`;
  ctx.fillStyle = '#9a938e';
  ctx.fillText(`dexterquotes · case #${q.id}`, PAD, H - 120);

  const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
  const file = new File([blob], `dexter-quote-${q.id}.png`, { type: 'image/png' });

  if (matchMedia('(hover: none)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Dexter Quotes' }); return; } catch { /* fall through */ }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: file.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('Image saved');
}

function wrap(ctx, text, maxW) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = word; }
    else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function drawDrop(ctx, x, y, r) {
  ctx.save();
  ctx.fillStyle = '#d0142b';
  ctx.shadowColor = 'rgba(208,20,43,.6)';
  ctx.shadowBlur = 30;
  ctx.beginPath();
  ctx.moveTo(x, y - r * 2.2);
  ctx.bezierCurveTo(x + r * .3, y - r * 1.4, x + r, y - r * .6, x + r, y);
  ctx.arc(x, y, r, 0, Math.PI);
  ctx.bezierCurveTo(x - r, y - r * .6, x - r * .3, y - r * 1.4, x, y - r * 2.2);
  ctx.fill();
  ctx.restore();
}

/* Read aloud with the Web Speech API, in the calmest voice we can find. */
function speak() {
  if (speechSynthesis.speaking) return stopSpeaking();
  const u = new SpeechSynthesisUtterance(`${state.current.text} — ${state.current.author}`);
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.startsWith('en'));
  u.voice = voices.find((v) => /daniel|alex|aaron|guy|male/i.test(v.name)) ?? voices[0] ?? null;
  u.rate = .92;
  u.pitch = .8;
  u.onend = u.onerror = () => el.speak.setAttribute('aria-pressed', 'false');
  el.speak.setAttribute('aria-pressed', 'true');
  speechSynthesis.speak(u);
}

function stopSpeaking() {
  if ('speechSynthesis' in window && speechSynthesis.speaking) speechSynthesis.cancel();
  el.speak?.setAttribute('aria-pressed', 'false');
}

function toggleTheme() {
  const root = document.documentElement;
  const current = root.dataset.theme ?? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
  const nextTheme = current === 'dark' ? 'light' : 'dark';
  withTransition(() => { root.dataset.theme = nextTheme; });
  store.set('theme', nextTheme);
}

/* ---------------- Browse / search dialog ---------------- */

function openBrowser() {
  renderResults();
  el.dialog.showModal();
  el.search.focus();
  el.search.select();
}

function highlight(text, term) {
  const frag = document.createDocumentFragment();
  if (!term) { frag.append(text); return frag; }
  const lower = text.toLowerCase();
  let i = 0, hit;
  while ((hit = lower.indexOf(term, i)) !== -1) {
    frag.append(text.slice(i, hit), Object.assign(document.createElement('mark'), { textContent: text.slice(hit, hit + term.length) }));
    i = hit + term.length;
  }
  frag.append(text.slice(i));
  return frag;
}

function renderResults() {
  const term = el.search.value.trim().toLowerCase();
  const onlyFavs = el.dialog.querySelector('input[name="filter"]:checked').value === 'fav';
  const list = state.quotes.filter((q) =>
    (!onlyFavs || state.favs.has(q.id)) &&
    (!term || [q.text, q.author, q.source ?? ''].some((s) => s.toLowerCase().includes(term))));

  el.resultCount.textContent = `${list.length} ${list.length === 1 ? 'quote' : 'quotes'}`;
  if (!list.length) {
    const li = Object.assign(document.createElement('li'), { className: 'empty' });
    li.textContent = onlyFavs && !state.favs.size
      ? 'Your slide box is empty. Press the drop on a quote to keep it.'
      : 'Nothing here. Clean kill, no evidence.';
    el.results.replaceChildren(li);
    return;
  }

  el.results.replaceChildren(...list.map((q) => {
    const li = document.createElement('li');
    const btn = Object.assign(document.createElement('button'), { type: 'button' });
    btn.dataset.id = q.id;
    const num = Object.assign(document.createElement('span'), { className: 'num', textContent: `#${q.id}` });
    const txt = Object.assign(document.createElement('span'), { className: 'txt' });
    txt.append(highlight(q.text, term));
    const who = Object.assign(document.createElement('span'), { className: 'who' });
    who.append(highlight([q.author, q.source].filter(Boolean).join(' · '), term));
    txt.append(who);
    btn.append(num, txt);
    if (state.favs.has(q.id)) {
      btn.insertAdjacentHTML('beforeend', '<svg class="saved" aria-label="In slide box"><use href="#i-drop"/></svg>');
    }
    li.append(btn);
    return li;
  }));
}

/* ---------------- Wiring ---------------- */

const actions = {
  next, prev, today, copy, share,
  fav: toggleFav,
  image: downloadImage,
  speak,
  theme: toggleTheme,
  browse: openBrowser,
};

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (btn && actions[btn.dataset.action] && (state.current || btn.dataset.action === 'theme')) {
    actions[btn.dataset.action]();
  }
});

el.results.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-id]');
  if (!btn) return;
  el.dialog.close();
  show(state.byId.get(Number(btn.dataset.id)));
});
el.search.addEventListener('input', renderResults);
// Chrome's search inputs eat the first Escape to clear the text; close the dialog instead.
el.search.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); el.dialog.close(); } });
el.dialog.addEventListener('change', (e) => { if (e.target.name === 'filter') renderResults(); });
el.dialog.addEventListener('click', (e) => { if (e.target === el.dialog) el.dialog.close(); }); // backdrop click

const keys = {
  n: next, ' ': next, arrowright: next,
  arrowleft: prev, backspace: prev,
  f: toggleFav, c: copy, s: share, i: downloadImage, r: speak, t: today,
  '/': openBrowser, k: openBrowser,
};

document.addEventListener('keydown', (e) => {
  if (!state.current || el.dialog.open || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.target.closest('input, textarea, select, [contenteditable]')) return;
  // Let Space/Enter press a focused button normally.
  if (e.key === ' ' && e.target.closest('button, a')) return;
  const fn = keys[e.key.toLowerCase()];
  if (!fn) return;
  if (fn === speak && !('speechSynthesis' in window)) return;
  e.preventDefault();
  fn();
});

addEventListener('hashchange', () => {
  const q = idFromHash();
  if (q && q !== state.current) show(q);
});

/* ---------------- Boot ---------------- */

async function init() {
  const res = await fetch('data/quotes.json');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  state.quotes = await res.json();
  state.byId = new Map(state.quotes.map((q) => [q.id, q]));

  if ('speechSynthesis' in window) el.speak.hidden = false;

  const linked = idFromHash();
  if (linked) show(linked);
  else if (new URLSearchParams(location.search).has('today')) today();
  else if (!store.get('visited', false)) { store.set('visited', true); today(); }
  else next();
}

init().catch((err) => {
  console.error(err);
  el.text.replaceChildren(Object.assign(document.createElement('p'), {
    textContent: 'The Dark Passenger is out for the night. Could not load quotes. Try reloading.',
  }));
  el.card.removeAttribute('aria-busy');
});

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
