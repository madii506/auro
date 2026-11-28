// Shared by every page: the API, the hour clock, the nav (active link, menu, the hour along its edge),
// the gold dust behind everything, and the reveal-on-scroll.
import { $, $$, reduced } from './util.js';
import { wallet } from './wallet.js';

// ---------- the API ----------
export async function api(op, params = {}, opts = {}) {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== '')).toString();
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), opts.timeout || 12000);
  try {
    const r = await fetch('/api/' + op + (q ? '?' + q : ''), { method: opts.body ? 'POST' : 'GET', headers: opts.body ? { 'content-type': 'application/json' } : undefined, body: opts.body ? JSON.stringify(opts.body) : undefined, signal: ctl.signal, cache: 'no-store' });
    const j = await r.json().catch(() => ({ ok: false, error: 'The server sent something unreadable.' }));
    if (!r.ok && j.ok !== false) j.ok = false;
    return j;
  } catch (e) { return { ok: false, error: e.name === 'AbortError' ? 'The server took too long to answer.' : 'Could not reach the server.' }; }
  finally { clearTimeout(t); }
}

// ---------- the hour: every payout lands at :00 UTC ----------
let skew = 0;                                                    // server time minus ours, once /api/clock answers
export const now = () => Date.now() + skew;
export const nextPayout = () => { const t = now(); return Math.floor(t / 3600000) * 3600000 + 3600000; };
export const hourFrac = () => (now() % 3600000) / 3600000;
export const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), m = Math.floor(s / 60) % 60; return String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
let lastHour = Math.floor(now() / 3600000);
function tick() {
  const left = nextPayout() - now(), txt = left >= 3600000 - 1000 ? '60:00' : mmss(left);
  $$('[data-cd]').forEach(el => { if (el.textContent !== txt) el.textContent = txt; });
  const hl = $('.hourline i'); if (hl) hl.style.width = (hourFrac() * 100).toFixed(3) + '%';
  const h = Math.floor(now() / 3600000);
  if (h !== lastHour) { lastHour = h; dispatchEvent(new CustomEvent('auro:payout', { detail: { hour: h } })); }
}
api('clock').then(j => { if (j && j.ok && j.now) { const d = j.now - Date.now(); if (Math.abs(d) > 1500) skew = d; } });

// ---------- SOL price, once per page, shared ----------
let solP = null;
export const solPrice = () => (solP = solP || api('sol').then(j => (j && j.ok && j.price > 0 ? j.price : null)));

// ---------- nav ----------
function nav() {
  const path = location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
  const links = $$('.links a');
  links.forEach(a => { const u = new URL(a.href, location.href); if (!u.hash && (u.pathname.replace(/\/$/, '') || '/') === path && path !== '/') a.classList.add('on'); });
  if (path === '/') {                                            // on the home page the link follows the section you're reading
    const map = links.map(a => [a, new URL(a.href, location.href).hash]).filter(([, h]) => h).map(([a, h]) => [a, $(h)]).filter(([, s]) => s);
    const spy = () => { let cur = null; for (const [a, s] of map) { const r = s.getBoundingClientRect(); if (r.top < innerHeight * .45 && r.bottom > innerHeight * .3) cur = a; } links.forEach(a => a.classList.toggle('on', a === cur)); };
    addEventListener('scroll', spy, { passive: true }); spy();
  }
  const btn = $('#menuBtn'), sheet = $('#sheet');
  if (btn && sheet) {
    const set = o => { btn.setAttribute('aria-expanded', o ? 'true' : 'false'); sheet.hidden = !o; };
    btn.addEventListener('click', () => set(sheet.hidden));
    sheet.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
  }
  $$('[data-connect]').forEach(b => b.addEventListener('click', () => wallet.open()));
}

// ---------- gold dust: rising pixel sparks that flicker, ~24 fps, still when hidden or under reduced motion ----------
function dust() {
  const cv = $('#dust'); if (!cv || reduced) return;
  const c = cv.getContext('2d'); let w = 0, h = 0, d = 1, P = [], last = 0, run = true;
  const size = () => { d = Math.min(1.5, devicePixelRatio || 1); w = innerWidth; h = innerHeight; cv.width = w * d; cv.height = h * d; c.setTransform(d, 0, 0, d, 0, 0); const n = Math.round(Math.min(90, w * h / 16000)); while (P.length < n) P.push(spark(true)); P.length = n; };
  const spark = any => ({ x: Math.random() * w, y: any ? Math.random() * h : h + 10, v: 6 + Math.random() * 22, s: Math.random() < .12 ? 3 : 2, a: .08 + Math.random() * .32, f: Math.random() * 6, k: Math.random() < .08 });
  size(); addEventListener('resize', size);
  document.addEventListener('visibilitychange', () => { run = !document.hidden; if (run) requestAnimationFrame(loop); });
  const boost = document.body.classList.contains('home') ? 1.7 : 1;      // the home page runs hotter
  const T = [], trail = () => ({ x: Math.round(Math.random() * w / 6) * 6, y: -Math.random() * h, v: 40 + Math.random() * 140, n: 5 + (Math.random() * 14 | 0), a: (.08 + Math.random() * .16) * boost });
  function loop(t) {
    if (!run) return; requestAnimationFrame(loop);
    if (t - last < 41) return; const dt = Math.min(.1, (t - last) / 1000); last = t;
    c.clearRect(0, 0, w, h);
    while (T.length < Math.round(Math.min(18 * boost, w / 90 * boost))) T.push(trail());
    for (const r of T) {                                                 // trails: a bright head, a fading tail
      r.y += r.v * dt; if (r.y - r.n * 7 > h) Object.assign(r, trail(), { y: -10 });
      for (let k = 0; k < r.n; k++) { const y = Math.round(r.y - k * 7); if (y < -4 || y > h + 4) continue; const al = r.a * (1 - k / r.n) * (k === 0 ? 2.2 : 1) * (Math.random() < .04 ? .2 : 1);
        c.fillStyle = k === 0 ? `rgba(255,236,180,${Math.min(.6, al).toFixed(3)})` : `rgba(246,196,83,${al.toFixed(3)})`; c.fillRect(r.x, y, 3, 3); }
    }
    for (const p of P) {
      p.y -= p.v * dt; p.x += Math.sin((p.y + p.f * 40) / 60) * .18; p.f += dt;
      if (p.y < -10) Object.assign(p, spark(false));
      const fl = p.k ? (Math.sin(p.f * 9) > .6 ? 1 : .25) : .7 + .3 * Math.sin(p.f * 3);   // churn: some sparks blink hard
      c.fillStyle = `rgba(246,196,83,${(p.a * fl).toFixed(3)})`; const s = p.k && fl > .9 ? p.s + 1 : p.s;
      c.fillRect(Math.round(p.x), Math.round(p.y), s, s);
    }
  }
  requestAnimationFrame(loop);
}

// ---------- reveal on scroll ----------
function reveal() {
  const els = $$('.rv'); if (!els.length) return;
  if (reduced || !('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('vis')); return; }
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('vis'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  els.forEach(e => io.observe(e));
  setTimeout(() => els.forEach(e => { const r = e.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) e.classList.add('vis'); }), 2500);   // backstop
}

// ---------- the nav's live bits: SOL, your wallet, X once it exists ----------
function chips() {
  let last = null;
  const put = p => { if (!(p > 0)) return; $$('[data-sol]').forEach(b => { b.textContent = '$' + p.toFixed(2); b.classList.toggle('up', last != null && p > last); b.classList.toggle('dn', last != null && p < last); }); last = p; };
  solPrice().then(put);
  setInterval(() => api('sol').then(j => j && j.ok && put(j.price)), 60000);
  const nc = $('#navConn');
  if (nc) wallet.on(st => { nc.classList.toggle('on', !!st.address); nc.querySelector('span').textContent = st.address ? st.address.slice(0, 4) + '…' + st.address.slice(-4) : 'Connect'; nc.title = st.address ? 'Connected: ' + st.address : 'Connect a wallet'; });
  api('config').then(j => { const x = $('#xLink'); if (x && j && j.ok && j.x) { x.href = j.x; x.hidden = false; } });
}

// ---------- search: pages, rules, docs and every coin, from the keyboard ----------
const PAGES = [
  ['/', 'Home', 'The launchpad that pays every hour', 'A'], ['/app', 'Coins', 'Every coin on AURO and your pay', 'C'], ['/launch', 'Launch a coin', 'Block-0 launch on pump.fun', 'L'], ['/docs', 'Docs', 'How every part works', 'D'],
  ['/#block0', 'Block 0', 'The dev buys first, in the same transaction', '0'], ['/#protect', 'Block 0 protection', 'Snipers and dev-funded wallets earn nothing', '!'], ['/#hour', 'Every hour', 'The pot splits 70 / 20 / 10 at :00 UTC', 'H'],
  ['/#day', 'A day on AURO', '24 payouts a day', '24'], ['/#earn', 'Earn calculators', 'Developer and trader pay', '$'], ['/#vamp', 'Anti-vamp', 'Copies and lookalikes are refused', 'V'], ['/#compare', 'Compare', 'AURO next to a normal launch', '≠'],
  ['/#life', 'A coin\'s life', 'From block 0 to PumpSwap, paying all the way', '→'], ['/#proof', 'Payslips', 'One memo per coin per hour', '#'], ['/docs#claim', 'Claiming', 'Sign a message, get your SOL', 'S'], ['/docs#fees', 'Fees', 'What launching and trading cost', '%'], ['/docs#risk', 'Risks', 'Read this before you buy anything', '?'],
];
function palette() {
  const pal = $('#pal'), inp = $('#palIn'), res = $('#palRes'); if (!pal) return;
  let coins = null, items = [], sel = 0, back = null;
  const score = (q, t, d) => { t = t.toLowerCase(); d = d.toLowerCase(); if (!q) return 1; if (t === q) return 100; if (t.startsWith(q)) return 80; if (t.split(/\W+/).some(w => w.startsWith(q))) return 60; if (t.includes(q)) return 40; if (d.includes(q)) return 20; return 0; };
  function render() {
    const q = inp.value.trim().toLowerCase().replace(/^\$/, '');
    const all = PAGES.map(([h, t, d, i]) => ({ h, t, d, i, k: 'page' })).concat((coins || []).map(k => ({ h: '/coin?m=' + encodeURIComponent(k.mint), t: '$' + k.ticker, d: k.name, i: '●', k: 'coin', tk: k.ticker })));
    items = all.map(x => ({ x, s: Math.max(score(q, x.t.replace(/^\$/, ''), x.d), x.tk ? score(q, x.tk, '') : 0) })).filter(o => o.s > 0).sort((a, b) => b.s - a.s).slice(0, 9).map(o => o.x);
    sel = Math.min(sel, Math.max(0, items.length - 1));
    res.innerHTML = items.length ? items.map((x, i) => `<a href="${x.h}" role="option" class="${i === sel ? 'on' : ''}" data-i="${i}"><i>${x.i}</i><span><b>${x.t.replace(/[<>&]/g, '')}</b><small>${x.d.replace(/[<>&]/g, '')}</small></span><em>${x.k === 'coin' ? 'coin' : x.h.includes('#') ? 'section' : 'page'}</em></a>`).join('') : `<div class="pnone">Nothing on AURO matches that.</div>`;
  }
  const open = () => { back = document.activeElement; pal.hidden = false; inp.value = ''; sel = 0; render(); setTimeout(() => inp.focus(), 10); if (!coins) api('coins').then(j => { coins = (j && j.ok && j.coins) || []; if (!pal.hidden) render(); }); };
  const close = () => { pal.hidden = true; back && back.focus && back.focus(); };
  const go = i => { const x = items[i]; if (!x) return; close(); location.href = x.h; };
  inp.addEventListener('input', () => { sel = 0; render(); });
  inp.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { sel = Math.min(items.length - 1, sel + 1); render(); e.preventDefault(); } else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); render(); e.preventDefault(); } else if (e.key === 'Enter') { go(sel); e.preventDefault(); } });
  res.addEventListener('mousemove', e => { const a = e.target.closest('[data-i]'); if (a && +a.dataset.i !== sel) { sel = +a.dataset.i; $$('a', res).forEach((x, i) => x.classList.toggle('on', i === sel)); } });
  pal.addEventListener('click', e => { if (e.target === pal) close(); if (e.target.closest('a')) setTimeout(close, 0); });
  $$('#srch, [data-search]').forEach(b => b.addEventListener('click', () => { const s = $('#sheet'); if (s) s.hidden = true; open(); }));
  addEventListener('keydown', e => {
    const typing = /input|textarea|select/i.test((e.target && e.target.tagName) || '') || (e.target && e.target.isContentEditable);
    if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) { e.preventDefault(); pal.hidden ? open() : close(); }
    else if (e.key === '/' && !typing && pal.hidden) { e.preventDefault(); open(); }
    else if (e.key === 'Escape' && !pal.hidden) close();
  });
  if (!/Mac|iPhone|iPad/.test(navigator.platform || '')) $$('.srch kbd').forEach(k => { k.textContent = 'Ctrl K'; });
}

export function boot() { nav(); dust(); reveal(); chips(); palette(); tick(); setInterval(tick, 250); }
export { wallet };
