// The home page: the hour coin, the rules marquee, and one working animation per section.
import { $, $$, esc, fit, reduced, whileVisible } from './util.js';
import { boot, api, solPrice, now } from './core.js';
import { hourCoin } from './hour.js';

import { gate } from './gate.js';
boot();
const heroCoin = hourCoin($('#hourCoin'), { intro: true, orbit: 7 });
gate(() => { heroCoin && heroCoin.restart(true); dispatchEvent(new Event('auro:enter')); });
const mini = $('#miniRing'); if (mini) hourCoin(mini, { coin: .9, labels: false, glints: false, scale: 1.05 });

// ---------- the rules, running ----------
{
  const items = ['<b>BLOCK 0</b> LAUNCHES', '<b>70%</b> TO HOLDERS', '<b>20%</b> TO THE DEV', '<b>10%</b> TO $AURO', 'PAID <b>EVERY HOUR</b>', '<b>ANTI-VAMP</b>', 'SNIPERS <b>EARN NOTHING</b>', 'CLAIM <b>ANY TIME</b>'];
  const one = items.map(t => `<span>${t}<img src="/img/fav-64.png" alt="" width="26" height="26"></span>`).join('');
  const mq = $('#mq'); if (mq) mq.innerHTML = one + one;
}

// a random-looking wallet, for the diagrams (never shown as a real wallet)
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const fakeAddr = () => { let a = '', b = ''; for (let i = 0; i < 4; i++) { a += B58[Math.random() * 58 | 0]; b += B58[Math.random() * 58 | 0]; } return a + '…' + b; };
const wait = ms => new Promise(r => setTimeout(r, ms));
// run an async loop only while its section is on screen
function looping(el, fn) {
  let on = false, running = false;
  const go = async () => { if (running) return; running = true; while (on) { await fn(); } running = false; };
  new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on) go(); }, { threshold: .25 }).observe(el);
}

// ---------- 01 block 0: one transaction, then the blocks roll on ----------
{
  const st = $('#txStage'), chain = $('#chain');
  if (st && chain) {
    const ix = $$('.ix', st), stamp = $('.stamp', st);
    const build = () => {
      chain.innerHTML = Array.from({ length: 12 }, (_, i) => `<div class="blk${i ? '' : ' zero'}"><h5>Block ${i}</h5><div class="bw"></div></div>`).join('');
      chain.style.transition = 'none'; chain.style.transform = 'translateX(0)';
    };
    looping(st, async () => {
      ix.forEach(r => r.classList.remove('in', 'lock')); stamp.classList.remove('hit'); build(); await wait(350);
      for (const r of ix) { r.classList.add('in'); await wait(260); }
      await wait(250); ix.forEach(r => r.classList.add('lock')); stamp.classList.add('hit'); await wait(450);
      const bw = $$('.bw', chain);
      bw[0].innerHTML = '<i class="d">DEV</i>'; await wait(500);
      chain.style.transition = 'transform 7s linear'; chain.style.transform = `translateX(-${116 * 5}px)`;
      for (let i = 1; i < bw.length; i++) { bw[i].innerHTML = '<i></i>'.repeat(1 + (Math.random() * 6 | 0)); await wait(420); }
      await wait(1400);
    });
  }
}

// ---------- 02 protection: the roll call ----------
{
  const st = $('#roll');
  if (st) {
    const rows = $('.rows', st), line = $('.scanline', st);
    const R = [['block 0', 'DEV', 'au', 1], ['block 0', 'SNIPER', 'red', 0], ['block 0', 'SNIPER', 'red', 0], ['block 2', 'DEV-FUNDED', 'red', 0], ['block 6', 'HOLDER', 'ghost', .62], ['block 19', 'HOLDER', 'ghost', .34], ['block 41', 'HOLDER', 'ghost', .85]];
    looping(st, async () => {
      rows.innerHTML = R.map(([when, tag, cls, pay]) => `<div class="rr${pay ? '' : ' cut'}"><code>${fakeAddr()}</code><span class="when">${when}</span><span><span class="tag ${cls}">${tag}</span></span><span class="pay"><span class="bar"><i></i></span><b>${pay ? 'PAID' : '0'}</b></span></div>`).join('');
      const rr = $$('.rr', rows); line.style.opacity = 1;
      for (let i = 0; i < rr.length; i++) {
        line.style.transform = `translateY(${rr[i].offsetTop - 44}px)`; await wait(380);
        rr[i].classList.add('in'); const p = R[i][3]; if (p) $('.bar i', rr[i]).style.width = (p * 100) + '%';
        await wait(260);
      }
      line.style.opacity = 0; await wait(3800);
    });
  }
}

// ---------- 03 the pot: an hour of trades in eight seconds, then the split ----------
{
  const cv = $('#potCv');
  if (cv) {
    const nums = $$('.split3 .sp b');
    let parts = [], trades = [], level = 0, pour = 0, t0 = 0, lastSpawn = 0, counted = false, loopN = -1;
    const LOOP = 9.5, FILL = 6.6;
    const count = () => nums.forEach(b => { const to = +b.dataset.to, s = performance.now(); const f = () => { const k = Math.min(1, (performance.now() - s) / 900); b.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))) + '%'; if (k < 1) requestAnimationFrame(f); }; f(); });
    whileVisible(cv, (T) => {
      const [c, w, h] = fit(cv, 2); c.clearRect(0, 0, w, h);
      if (!t0) t0 = T; const t = (T - t0) % LOOP, n = Math.floor((T - t0) / LOOP);
      if (n !== loopN) { loopN = n; parts = []; trades = []; level = 0; pour = 0; counted = false; lastSpawn = 0; }
      const px = Math.max(3, Math.round(w / 260)), potX = w * .5, potY = h * .38, potW = Math.min(300, w * .32), potH = potW * .62;
      // the clock above the pot
      const min = Math.min(59, Math.floor(t / FILL * 60));
      c.font = `${Math.round(h * .13)}px Jersey, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      c.fillStyle = t < FILL ? '#f4ecda' : '#f6c453'; c.fillText(t < FILL ? ':' + String(min).padStart(2, '0') : ':00', potX, potY - potH * .62);
      c.font = `${Math.round(h * .036)}px Mono, monospace`; c.fillStyle = 'rgba(244,236,218,.45)'; c.fillText(t < FILL ? 'THE POT FILLS' : 'THE POT SPLITS', potX, potY - potH * .62 + h * .06);
      // trades come in from the left and become gold
      if (t < FILL && T - lastSpawn > .26) { lastSpawn = T; trades.push({ x: -60, y: h * (.25 + Math.random() * .5), s: Math.random() < .55 ? 'BUY' : 'SELL', v: w * (.16 + Math.random() * .08) }); }
      c.font = `500 ${Math.round(h * .032)}px Mono, monospace`;
      for (let i = trades.length - 1; i >= 0; i--) {
        const r = trades[i]; r.x += r.v / 60; const tw = 46, th = 22;
        if (r.x > w * .24) { trades.splice(i, 1); for (let k = 0; k < 3; k++) parts.push({ x: r.x, y: r.y, tx: potX + (Math.random() - .5) * potW * .6, ty: potY, k: 0, sp: .9 + Math.random() * .5, kind: 'in' }); continue; }
        c.fillStyle = r.s === 'BUY' ? 'rgba(246,196,83,.16)' : 'rgba(244,236,218,.08)'; c.fillRect(r.x, r.y - th / 2, tw, th);
        c.fillStyle = r.s === 'BUY' ? '#f6c453' : '#cfc5b0'; c.textAlign = 'center'; c.fillText(r.s, r.x + tw / 2, r.y + 4);
      }
      // the pot: a pixel vessel that fills
      if (t < FILL) level = Math.min(1, level + 0.0024); else { pour = Math.min(1, (t - FILL) / 1.6); }
      const lv = level * (1 - pour);
      const x0 = Math.round(potX - potW / 2), y0 = Math.round(potY - potH / 2);
      c.fillStyle = 'rgba(244,236,218,.06)'; c.fillRect(x0, y0, potW, potH);
      c.fillStyle = '#f6c453'; const fh = Math.round(potH * lv / px) * px; c.fillRect(x0, y0 + potH - fh, potW, fh);
      c.fillStyle = '#ffe39a'; if (fh > px) c.fillRect(x0, y0 + potH - fh, potW, px);
      c.fillStyle = 'rgba(244,236,218,.55)';
      for (let x = x0 - px; x <= x0 + potW; x += px) { c.fillRect(x, y0 + potH, px, px); }
      for (let y = y0 - px * 2; y <= y0 + potH; y += px) { c.fillRect(x0 - px, y, px, px); c.fillRect(x0 + potW, y, px, px); }
      // the split: three streams down to the three numbers
      if (t >= FILL && t < FILL + 1.6) {
        if (!counted) { counted = true; count(); }
        const cols = [[.35, 70], [.8, 20], [.95, 10]];
        cols.forEach(([fx, pc]) => { if (Math.random() < pc / 70 * .9) for (let k = 0; k < Math.ceil(pc / 18); k++) parts.push({ x: potX + (Math.random() - .5) * potW * .5, y: y0 + potH, tx: w * fx + (Math.random() - .5) * 30, ty: h + 6, k: 0, sp: .8 + Math.random() * .5, kind: 'out' }); });
      }
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.k += .016 * p.sp * (p.kind === 'in' ? 1.6 : 1.2); if (p.k >= 1) { parts.splice(i, 1); continue; }
        const e = p.k * p.k, x = p.x + (p.tx - p.x) * p.k, y = p.y + (p.ty - p.y) * (p.kind === 'out' ? e : p.k) - (p.kind === 'in' ? Math.sin(p.k * Math.PI) * h * .12 : 0);
        c.fillStyle = Math.random() < .7 ? '#f6c453' : '#ffe39a'; c.fillRect(Math.round(x), Math.round(y), px, px);
      }
      // labels at the bottom where the streams land
      c.font = `500 ${Math.round(h * .032)}px Mono, monospace`; c.fillStyle = 'rgba(244,236,218,.38)'; c.textAlign = 'center';
      [['HOLDERS', .35], ['DEV', .8], ['$AURO', .95]].forEach(([s, fx]) => c.fillText(s, w * fx, h - 10));
    });
  }
}

// ---------- 04 earn: two calculators that work ----------
{
  const vol = v => Math.pow(10, 4 + 3 * v / 100);                      // $10K .. $10M a day
  const usd = n => n >= 1e6 ? '$' + (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M' : n >= 1e3 ? '$' + Math.round(n / 1e3) + 'K' : '$' + Math.round(n);
  const share = v => Math.pow(10, -1.3 + 2.3 * v / 100);               // 0.05% .. 10% of the holders' tokens
  const shareTxt = s => (s >= 1 ? s.toFixed(s >= 10 ? 0 : 1) : s.toFixed(2)).replace(/\.0+$/, '').replace(/(\.\d*[1-9])0+$/, '$1') + '%';
  let price = null, hold = 1;
  const sol = (usdAmt) => price ? usdAmt / price : null;
  const usd2 = n => n < 1000 ? '$' + n.toFixed(n < 10 ? 2 : 0) : usd(n);
  const fmtSol = (x, d) => x == null ? '—' : x < .001 ? '<0.001' : x.toFixed(x < 1 ? 3 : x < 100 ? 2 : 0);
  const fee = () => { const f = parseFloat(($('#feeRate') || {}).value); return isFinite(f) && f >= 0 && f <= 5 ? f / 100 : .003; };
  const paint = el => { if (el) el.style.setProperty('--p', el.value + '%'); };
  function calc() {
    const dv = $('#devVol'), tv = $('#trVol'), tb = $('#trBag'); if (!dv || !tv || !tb) return;
    [dv, tv, tb].forEach(paint);
    const dV = vol(+dv.value), tV = vol(+tv.value), s = share(+tb.value), f = fee();
    $('#devVolV').textContent = usd(dV); $('#trVolV').textContent = usd(tV); $('#trBagV').textContent = shareTxt(s);
    const devHrUsd = dV * f / 24 * .2 * hold, trHrUsd = tV * f / 24 * .7 * s / 100;
    const put = (id, idd, u) => { const x = sol(u); $(id).textContent = x == null ? usd2(u) : fmtSol(x) + ' SOL'; $(idd).textContent = x == null ? usd2(u * 24) + ' a day' : fmtSol(x * 24) + ' SOL a day · ' + usd2(u * 24); };
    put('#devHr', '#devDay', devHrUsd); put('#trHr', '#trDay', trHrUsd);
    $('#devShare').textContent = Math.round(20 * hold) + '%'; $('#devFwd').textContent = Math.round(20 * (1 - hold)) + '%';
    $('#bagFill').style.width = hold * 100 + '%'; $('#bagSold').style.width = (1 - hold) * 100 + '%'; $('#bagPct').textContent = Math.round(hold * 100) + '%';
    const pr = $('#payroll'); pr.textContent = hold > 0 ? (hold < 1 ? 'HALF PAY' : 'ON PAYROLL') : 'OFF PAYROLL'; pr.classList.toggle('off', hold === 0);
  }
  $$('#devCard .seg button').forEach(b => b.addEventListener('click', () => { $$('#devCard .seg button').forEach(x => x.classList.toggle('on', x === b)); hold = +b.dataset.hold; calc(); }));
  ['#devVol', '#trVol', '#trBag', '#feeRate'].forEach(s => { const el = $(s); el && el.addEventListener('input', calc); });
  calc(); solPrice().then(p => { price = p; calc(); });
  // the trader's stack: one coin an hour
  const sv = $('#stackViz');
  if (sv) {
    const img = '/img/coin2.webp'; let n = 0; const hrs = $('#stackHrs');
    looping(sv, async () => {
      if (n >= 24) { await wait(900); $$('img', sv).forEach(i => i.remove()); n = 0; }
      const col = Math.floor(n / 8), row = n % 8, el = document.createElement('img'); el.src = img; el.alt = '';
      const x = 70 + col * 52 + (Math.random() * 4 - 2), yEnd = sv.clientHeight - 26 - row * 8;
      el.style.left = x + 'px'; el.style.top = '-30px'; el.style.transition = 'top .5s cubic-bezier(.5,0,.75,0)'; sv.appendChild(el);
      requestAnimationFrame(() => requestAnimationFrame(() => { el.style.top = yEnd + 'px'; }));
      n++; hrs.textContent = 'Hour ' + n; await wait(800);
    });
  }
}

// ---------- 05 anti-vamp: the touchstone, and a check that asks the server ----------
{
  const belt = $('#belt');
  const icon = (seed, el) => {                                           // a little 8x8 pixel icon per coin
    const c = el.getContext('2d'); el.width = el.height = 8; let s = seed;
    const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const pal = [['#f6c453', '#8a5a14'], ['#e8806a', '#5a2418'], ['#9fc7e8', '#1f3d5a'], ['#c9e08a', '#3d4a17'], ['#d7b0ef', '#3e2458']][Math.floor(r() * 5)];
    c.fillStyle = '#211e16'; c.fillRect(0, 0, 8, 8);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) if (r() < .55) { c.fillStyle = pal[r() < .7 ? 0 : 1]; c.fillRect(x, y, 1, 1); c.fillRect(7 - x, y, 1, 1); }
  };
  const SEQ = [['$GLINT', 11, 0], ['$GLINT', 11, 1], ['$ORE', 23, 0], ['$0RE', 23, 1], ['$TALLY', 37, 0], ['$NUGGET', 51, 0], ['$NUGG3T', 51, 1], ['$MINTED', 64, 0]];
  if (belt) {
    let i = 0;
    looping(belt, async () => {
      const [tk, seed, vamp] = SEQ[i++ % SEQ.length];
      const el = document.createElement('div'); el.className = 'vcard'; el.innerHTML = `<b class="vst">${vamp ? 'VAMP' : 'MINTED'}</b><canvas></canvas><b>${esc(tk)}</b>`;
      icon(seed, el.querySelector('canvas')); el.style.left = '-12%'; belt.appendChild(el);
      el.animate([{ left: '-12%' }, { left: '50%' }], { duration: 1500, easing: 'cubic-bezier(.3,.6,.4,1)', fill: 'forwards' });
      await wait(1550); el.classList.add(vamp ? 'vamp' : 'pass'); await wait(650);
      if (vamp) el.animate([{ left: '50%', transform: 'translate(-50%,-50%) rotate(0)', opacity: 1 }, { left: '58%', transform: 'translate(-50%,180%) rotate(28deg)', opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.5,0,.8,.5)', fill: 'forwards' });
      else el.animate([{ left: '50%' }, { left: '115%' }], { duration: 1500, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'forwards' });
      setTimeout(() => el.remove(), 1600); await wait(500);
    });
  }
  const form = $('#vForm'), inp = $('#vIn'), out = $('#vRes');
  if (form) {
    inp.addEventListener('input', () => { inp.value = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
    form.addEventListener('submit', async e => {
      e.preventDefault(); const t = inp.value.trim(); if (!t) { inp.focus(); return; }
      out.innerHTML = '<div class="vr"><b>…</b><div>Checking $' + esc(t) + '</div></div>';
      const j = await api('check', { t });
      if (!j || !j.ok) { out.innerHTML = `<div class="vr bad"><b>OFFLINE</b><div>The check couldn't run right now.<small>${esc((j && j.error) || '')}</small></div></div>`; return; }
      const hit = j.match;
      out.innerHTML = hit
        ? `<div class="vr bad"><b>VAMP</b><div>$${esc(t)} reads as $${esc(hit.ticker)}, already ${hit.where === 'auro' ? 'live on AURO' : 'moving on pump.fun'}${hit.name ? ' (' + esc(hit.name) + ')' : ''}. AURO would refuse this launch.<small>Checked: ${esc((j.checked || []).join(', '))}</small></div></div>`
        : `<div class="vr good"><b>FREE</b><div>No coin on ${esc((j.checked || ['AURO']).join(' or '))} reads as $${esc(t)}. You could launch it.<small>Lookalikes count: 0 is O, 1 is I, 3 is E, 5 is S.</small></div></div>`;
    });
  }
}

// ---------- 06 proof: the memo types itself ----------
{
  const memo = $('#memo');
  if (memo) {
    const F = ['auro', 'h', 'HOUR', 'MINT', 'POT', 'HOLDERS', 'DEV', 'AURO'];
    looping(memo, async () => {
      let html = '';
      for (let i = 0; i < F.length; i++) {
        const part = (i ? ':' : '') + F[i], key = i > 1;
        for (const ch of part) { html += ch === ':' ? ':' : key ? `<span class="k">${ch}</span>` : ch; memo.innerHTML = html + '<span class="cur"></span>'; await wait(reduced ? 0 : 55); }
      }
      await wait(4200); memo.innerHTML = '<span class="cur"></span>'; await wait(500);
    });
  }
}

// ---------- 07 live: the board, from the API ----------
{
  const board = $('#board');
  if (board) {
    const empty = () => { board.innerHTML = `<div class="empty"><img src="/img/stack.webp" alt=""><div><h3>No coins yet.</h3><p>The board fills as coins launch on AURO. The first one pays its holders from its first full hour.</p></div><a class="btn au lg" href="/launch">Launch the first coin <span>→</span></a></div>`; };
    empty();
    api('coins').then(j => {
      if (!j || !j.ok || !j.coins || !j.coins.length) return empty();
      board.innerHTML = j.coins.slice(0, 9).map(k => `<a class="coincard" href="/coin?m=${encodeURIComponent(k.mint)}"><div class="cc-top"><img src="${esc(k.image || '/img/coin0.webp')}" alt="" loading="lazy" onerror="this.src='/img/coin0.webp'"><div><b>$${esc(k.ticker)}</b><span>${esc(k.name)}</span></div></div><div class="cc-row"><span>Paid out so far</span><b class="au">${k.paid != null ? (+k.paid).toFixed(3) + ' SOL' : '—'}</b></div><div class="cc-row"><span>Dev</span><b>${k.devHolds == null ? '—' : k.devHolds >= .999 ? 'On payroll' : k.devHolds > 0 ? 'Holding ' + Math.round(k.devHolds * 100) + '%' : 'Sold'}</b></div></a>`).join('');
    });
  }
}

// ---------- the close: it rains gold ----------
{
  const cv = $('#rain');
  if (cv && !reduced) {
    const imgs = ['/img/coin0.webp', '/img/coin1.webp', '/img/coin2.webp'].map(s => { const i = new Image(); i.src = s; return i; });
    let P = [], pile = [], last = 0, fade = 1;
    whileVisible(cv, (t, T) => {
      const [c, w, h] = fit(cv, 1.5); const dt = Math.min(.05, last ? (T - last) / 1000 : .016); last = T;
      if (pile.length !== Math.ceil(w / 24)) pile = new Array(Math.ceil(w / 24)).fill(0);
      c.clearRect(0, 0, w, h);
      if (P.length < 70 && Math.random() < .35) P.push({ x: Math.random() * w, y: -40, vy: 120 + Math.random() * 160, r: Math.random() * 6, vr: (Math.random() - .5) * 6, s: 22 + Math.random() * 22, img: imgs[Math.random() * 3 | 0], rest: false });
      const full = pile.reduce((a, b) => a + b, 0) / pile.length > h * .16;
      if (full) fade = Math.max(0, fade - dt * .5); else fade = Math.min(1, fade + dt);
      if (full && fade <= 0) { P = []; pile.fill(0); }
      c.globalAlpha = fade;
      for (const p of P) {
        const col = Math.max(0, Math.min(pile.length - 1, Math.floor(p.x / 24))), floor = h - pile[col] - p.s * .3;
        if (!p.rest) { p.y += p.vy * dt; p.vy += 400 * dt; p.r += p.vr * dt; if (p.y >= floor) { p.y = floor; p.rest = true; pile[col] += p.s * .32; if (col > 0) pile[col - 1] += p.s * .1; if (col < pile.length - 1) pile[col + 1] += p.s * .1; } }
        if (!p.img.complete || !p.img.naturalWidth) continue;
        const ar = p.img.naturalHeight / p.img.naturalWidth;
        c.save(); c.translate(p.x, p.y); c.rotate(p.rest ? p.r * .1 : p.r); c.drawImage(p.img, -p.s / 2, -p.s * ar / 2, p.s, p.s * ar); c.restore();
      }
      if (P.length > 400) P = P.filter(p => !p.rest).concat(P.filter(p => p.rest).slice(-300));
      c.globalAlpha = 1;
    });
  }
}

// =================== polish 2 ===================
import { now as clockNow, nextPayout } from './core.js';
const pad2 = n => String(n).padStart(2, '0');

// the hero follows the mouse: the coin tilts, the gold floats at different depths
{
  const hero = $('.hero'), hr = $('#heroR'), coin = $('#hourCoin');
  if (hero && hr && !reduced && matchMedia('(pointer:fine)').matches) {
    hero.addEventListener('pointermove', e => {
      const r = hero.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      hr.style.setProperty('--mx', x.toFixed(3)); hr.style.setProperty('--my', y.toFixed(3));
      coin.style.setProperty('--ry', (x * 14).toFixed(2) + 'deg'); coin.style.setProperty('--rx', (-y * 12).toFixed(2) + 'deg');
    });
    hero.addEventListener('pointerleave', () => { ['--mx', '--my'].forEach(k => hr.style.setProperty(k, 0)); coin.style.setProperty('--rx', '0deg'); coin.style.setProperty('--ry', '0deg'); });
  }
}

// headings arrive word by word
$$('.sec h2.rv').forEach(h => {
  let i = 0;
  const walk = node => [...node.childNodes].forEach(n => {
    if (n.nodeType === 3) { const frag = document.createDocumentFragment(); n.textContent.split(/(\s+)/).forEach(w => { if (!w) return; if (/^\s+$/.test(w)) frag.appendChild(document.createTextNode(w)); else { const sp = document.createElement('span'); sp.className = 'wd'; sp.style.setProperty('--w', i++); sp.textContent = w; frag.appendChild(sp); } }); n.replaceWith(frag); }
    else if (n.nodeType === 1) walk(n);
  });
  walk(h);
});

// cards lean toward the pointer
if (!reduced && matchMedia('(pointer:fine)').matches) {
  $$('.ecard, .txcard, .slip, .belt, .roll').forEach(el => {
    el.setAttribute('data-tilt', '');
    el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; el.style.setProperty('--ty', (x * 5).toFixed(2) + 'deg'); el.style.setProperty('--tx', (-y * 5).toFixed(2) + 'deg'); });
    el.addEventListener('pointerleave', () => { el.style.setProperty('--tx', '0deg'); el.style.setProperty('--ty', '0deg'); });
  });
}

// the live strip: all real, all ticking
{
  const u = $('#sUtc'), nx = $('#sNext'), lo = $('#sLocal'), num = $('#sNum');
  const tick = () => {
    const d = new Date(clockNow()), n = new Date(nextPayout());
    if (u) u.textContent = pad2(d.getUTCHours()) + ':' + pad2(d.getUTCMinutes()) + ':' + pad2(d.getUTCSeconds());
    if (nx) nx.textContent = pad2(n.getUTCHours()) + ':00';
    if (lo) lo.textContent = pad2(n.getHours()) + ':' + pad2(n.getMinutes());
    if (num) num.textContent = '#' + (d.getUTCHours() + 1);
  };
  tick(); setInterval(tick, 500);
}

// a day on AURO: 24 cells, today in UTC
{
  const g = $('#dayG');
  if (g) {
    g.innerHTML = Array.from({ length: 24 }, (_, h) => `<div class="dcell" data-h="${h}" title="${pad2(h)}:00 to ${pad2((h + 1) % 24)}:00 UTC"><i></i><img src="/img/coin1.webp" alt=""><b>${pad2(h)}</b></div>`).join('');
    const cells = $$('.dcell', g);
    const paint = () => { const d = new Date(clockNow()), cur = d.getUTCHours(), f = (d.getUTCMinutes() * 60 + d.getUTCSeconds()) / 3600;
      cells.forEach((c, h) => { c.classList.toggle('past', h < cur); c.classList.toggle('now', h === cur); const i = c.querySelector('i'); i.style.height = h < cur ? '100%' : h === cur ? (f * 100).toFixed(1) + '%' : '0'; });
      const left = $('#dayLeft'); if (left) left.textContent = 24 - cur; };
    let shown = false;
    new IntersectionObserver(([e]) => { if (!e.isIntersecting || shown) return; shown = true; cells.forEach((c, i) => setTimeout(() => c.classList.add('in'), reduced ? 0 : i * 45)); setTimeout(paint, reduced ? 0 : 500); }, { threshold: .2 }).observe(g);
    setInterval(() => shown && paint(), 5000);
  }
}

// numbers count up when they arrive
{
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; io.unobserve(e.target); const b = e.target, to = +b.dataset.count, s = performance.now();
    const f = () => { const k = Math.min(1, (performance.now() - s) / 1300), v = Math.round(to * (1 - Math.pow(1 - k, 3))); b.textContent = v.toLocaleString('en-US'); if (k < 1) requestAnimationFrame(f); };
    reduced ? (b.textContent = to.toLocaleString('en-US')) : f();
  }), { threshold: .5 });
  $$('[data-count]').forEach(b => io.observe(b));
}

// compare: the checks land row by row
$$('#cmp .cr').forEach((r, i) => r.style.setProperty('--r', i));

// a coin's life: the coin rolls along the track as you scroll
{
  const box = $('#lifeT'), coin = $('#lifeCoin'), fill = $('#lifeFill'), stops = $$('.ls', box || document);
  stops.forEach(s => { const p = document.createElement('span'); p.className = 'pays'; p.textContent = 'Pays every hour'; s.appendChild(p); });
  if (box && coin) {
    let raf = 0;
    const upd = () => { raf = 0; const r = box.getBoundingClientRect(), p = Math.min(1, Math.max(0, (innerHeight * .78 - r.top) / (r.height + innerHeight * .25)));
      const w = box.clientWidth, x = p * (w - 40) + 20; coin.style.left = x + 'px'; coin.style.setProperty('--rot', (p * 720).toFixed(1) + 'deg'); fill.style.width = (p * 100).toFixed(2) + '%';
      stops.forEach((s, i) => s.classList.toggle('on', p >= i / 4 + .02)); };
    addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(upd); }, { passive: true }); addEventListener('resize', upd); upd();
  }
}

// =================== round 4: more motion ===================
// the second marquee row runs the other way
{ const a = $('#mq'), b = $('#mq2'); if (a && b) b.innerHTML = a.innerHTML; }

// gold dust falls from the pointer
if (!reduced && matchMedia('(pointer:fine)').matches) {
  const cv = document.createElement('canvas'); cv.id = 'trail'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv);
  const c = cv.getContext('2d'); let w = 0, h = 0, d = 1, P = [], lx = null, ly = null, run = false;
  const size = () => { d = Math.min(1.5, devicePixelRatio || 1); w = innerWidth; h = innerHeight; cv.width = w * d; cv.height = h * d; c.setTransform(d, 0, 0, d, 0, 0); };
  size(); addEventListener('resize', size);
  addEventListener('pointermove', e => {
    if (lx != null) { const dist = Math.hypot(e.clientX - lx, e.clientY - ly), n = Math.min(4, Math.floor(dist / 9)); for (let i = 0; i < n; i++) P.push({ x: e.clientX + (Math.random() - .5) * 6, y: e.clientY + (Math.random() - .5) * 6, vx: (Math.random() - .5) * 30, vy: -10 - Math.random() * 30, t: 0, life: .6 + Math.random() * .6, s: Math.random() < .25 ? 3 : 2 }); }
    lx = e.clientX; ly = e.clientY; if (!run) { run = true; requestAnimationFrame(loop); }
  }, { passive: true });
  let last = 0;
  function loop(T) {
    const dt = Math.min(.05, last ? (T - last) / 1000 : .016); last = T; c.clearRect(0, 0, w, h);
    P = P.filter(p => (p.t += dt) < p.life); if (P.length > 160) P.splice(0, P.length - 160);
    for (const p of P) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; const a = 1 - p.t / p.life; c.fillStyle = `rgba(${a > .6 ? '255,227,154' : '246,196,83'},${(a * .9).toFixed(2)})`; c.fillRect(p.x | 0, p.y | 0, p.s, p.s); }
    if (P.length) requestAnimationFrame(loop); else { run = false; last = 0; }
  }
}

// a gold line runs along the top of each section as it arrives
{ const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('seen'); io.unobserve(e.target); } }), { threshold: .12 }); $$('.sec').forEach(s => io.observe(s)); }

// gold drifts past in the margins, at its own depth
if (!reduced) {
  const LOT = { block0: [['coin1', 'l', 18, .25, 64], ['spark', 'r', 70, -.18, 34]], hour: [['bar', 'r', 12, .3, 130, 1], ['coin2', 'l', 64, -.22, 60]], earn: [['stack', 'l', 22, .2, 96, 1], ['coin1', 'r', 76, -.3, 56]], vamp: [['spark', 'l', 16, .35, 30], ['coin0', 'r', 58, -.2, 70]], compare: [['bar', 'l', 70, .25, 110, 1], ['spark', 'r', 20, -.25, 28]], proof: [['coin2', 'r', 16, .3, 62], ['stack', 'l', 74, -.18, 84, 1]], live: [['coin0', 'l', 30, .22, 58]] };
  const items = [];
  Object.entries(LOT).forEach(([id, list]) => { const sec = document.getElementById(id); if (!sec) return; list.forEach(([img, side, top, sp, wd, soft]) => {
    const el = document.createElement('img'); el.src = '/img/' + img + '.webp'; el.alt = ''; el.className = 'drift' + (soft ? ' soft' : ''); el.style.width = wd + 'px'; el.style.top = top + '%'; el.style[side === 'l' ? 'left' : 'right'] = '2.5%';
    sec.appendChild(el); items.push({ el, sec, sp, r: (Math.random() - .5) * 30 }); }); });
  let raf = 0;
  const upd = () => { raf = 0; const vh = innerHeight; for (const it of items) { const r = it.sec.getBoundingClientRect(); if (r.bottom < -200 || r.top > vh + 200) continue; const k = (r.top + r.height / 2 - vh / 2); it.el.style.transform = `translateY(${(k * it.sp).toFixed(1)}px) rotate(${(it.r + k * .03).toFixed(1)}deg)`; } };
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(upd); }, { passive: true }); upd();
}

// =================== round 5 ===================
// the pinned story: scroll and an hour plays out around the coin
{
  const story = $('#story'), cv = $('#storyCv'), steps = $$('#story .st'), bar = $('#sBar');
  if (story && cv) {
    const sheet = new Image(); sheet.src = '/img/spin.webp';
    const bits = ['/img/coin1.webp', '/img/coin2.webp', '/img/coin0.webp'].map(s => { const i = new Image(); i.src = s; return i; });
    const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
    let p = 0, target = 0, parts = [], armed = true, step = -1, last = 0, vis = false, raf = 0;
    const measure = () => { const nav = ($('#nav') || {}).offsetHeight || 64, r = story.getBoundingClientRect(), span = story.offsetHeight - (innerHeight - nav); target = clamp((nav - r.top) / span); };
    addEventListener('scroll', measure, { passive: true }); addEventListener('resize', measure); measure();
    new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis && !raf) raf = requestAnimationFrame(draw); }, { rootMargin: '100px' }).observe(story);
    function draw(T) {
      raf = vis ? requestAnimationFrame(draw) : 0; if (!vis) return;
      const dt = Math.min(.05, last ? (T - last) / 1000 : .016); last = T;
      p += (target - p) * Math.min(1, dt * 7);
      const [c, w, h] = fit(cv, 2); c.clearRect(0, 0, w, h);
      const S = Math.min(w, h) * .94, cx = w / 2, cy = h / 2, ro = S * .46, px = Math.max(2, Math.round(S * .013));
      // the hour: marks light up as the story runs
      const lit = Math.min(60, Math.floor(p / .78 * 60));
      for (let m = 0; m < 60; m++) { const a = m / 60 * Math.PI * 2, big = m % 5 === 0, n = big ? 4 : 3;
        c.save(); c.translate(cx, cy); c.rotate(a); c.fillStyle = m < lit ? (big ? '#ffe39a' : '#f6c453') : m === lit ? '#fff4d6' : (big ? 'rgba(244,236,218,.2)' : 'rgba(244,236,218,.1)');
        for (let k = 0; k < n; k++) c.fillRect(-px / 2, -ro + k * (px + 1), px, px); c.restore(); }
      // trades pour in from both sides while the pot fills; snipers bounce off the ring
      if (p > .22 && p < .8 && Math.random() < .7) for (let k = 0; k < 2; k++) { const side = Math.random() < .5 ? -1 : 1; parts.push({ x: cx + side * w * .55, y: cy + (Math.random() - .5) * h * .8, tx: cx + (Math.random() - .5) * S * .2, ty: cy + (Math.random() - .5) * S * .2, k: 0, sp: .9 + Math.random() * .6, kind: 'in' }); }
      if (p > .55 && p < .8 && Math.random() < .12) { const a = Math.random() * Math.PI * 2; parts.push({ x: cx + Math.cos(a) * S * .75, y: cy + Math.sin(a) * S * .75, a, k: 0, sp: 1, kind: 'red' }); }
      // the coin turns twice over the hour, and grows a little as the pot fills
      const f = Math.floor(p * 72) % 36, sz = S * (.5 + p * .1);
      if (sheet.complete && sheet.naturalWidth) c.drawImage(sheet, (f % 6) * 300, Math.floor(f / 6) * 300, 300, 300, cx - sz / 2, cy - sz / 2, sz, sz);
      // payday: it bursts once you scroll past :59, and arms again if you scroll back
      if (p > .8 && armed) { armed = false; for (let i = 0; i < 80; i++) { const a = Math.random() * Math.PI * 2, v = .35 + Math.random() * .8; parts.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - .3, r: Math.random() * 6, vr: (Math.random() - .5) * 9, t: 0, life: 1.4 + Math.random(), img: Math.random() < .6 ? bits[i % 3] : null, kind: 'out' }); } }
      if (p < .74) armed = true;
      for (let i = parts.length - 1; i >= 0; i--) {
        const q = parts[i];
        if (q.kind === 'in') { q.k += dt * q.sp * 1.4; if (q.k >= 1) { parts.splice(i, 1); continue; } const e = q.k * q.k; c.fillStyle = Math.random() < .7 ? '#f6c453' : '#ffe39a'; c.fillRect(q.x + (q.tx - q.x) * e | 0, q.y + (q.ty - q.y) * e - Math.sin(q.k * Math.PI) * 30 | 0, px + 1, px + 1); }
        else if (q.kind === 'red') { q.k += dt * 1.1; if (q.k >= 1) { parts.splice(i, 1); continue; } const d = q.k < .5 ? .75 - q.k * .6 : .45 + (q.k - .5) * 1.2, x = cx + Math.cos(q.a) * S * d, y = cy + Math.sin(q.a) * S * d; c.fillStyle = `rgba(236,91,67,${(1 - q.k).toFixed(2)})`; c.fillRect(x | 0, y | 0, px + 2, px + 2); }
        else { q.t += dt; if (q.t > q.life) { parts.splice(i, 1); continue; } q.x += q.vx * dt * S * .8; q.y += q.vy * dt * S * .8; q.vy += dt * 1.1; q.r += q.vr * dt;
          c.save(); c.globalAlpha = 1 - Math.max(0, (q.t - q.life * .6) / (q.life * .4)); c.translate(q.x, q.y); c.rotate(q.r);
          if (q.img && q.img.complete && q.img.naturalWidth) { const s2 = S * .07; c.drawImage(q.img, -s2 / 2, -s2 / 2, s2, s2 * q.img.naturalHeight / q.img.naturalWidth); } else { c.fillStyle = '#ffe39a'; c.fillRect(-px, -px, px * 2, px * 2); }
          c.restore(); }
      }
      if (parts.length > 900) parts.splice(0, parts.length - 900);
      // the minute, under the coin
      c.font = `${Math.round(S * .075)}px Jersey, sans-serif`; c.textAlign = 'center'; c.fillStyle = 'rgba(244,236,218,.85)';
      c.textBaseline = 'alphabetic'; c.fillText(p >= .8 ? ':00' : ':' + String(Math.min(59, Math.floor(p / .8 * 60))).padStart(2, '0'), cx, Math.min(h - 8, cy + ro + S * .075));
      const s = p < .22 ? 0 : p < .55 ? 1 : p < .8 ? 2 : 3;
      if (s !== step) { step = s; steps.forEach((el, i) => { el.classList.toggle('on', i === s); el.classList.toggle('past', i < s); }); }
      if (bar) bar.style.width = (p * 100).toFixed(1) + '%';
    }
  }
}

// the gold band: numbers roll in like a slot machine
{
  const rolls = $$('.slot');
  rolls.forEach(el => { const to = el.dataset.to; el.innerHTML = [...to].map(ch => `<span class="dg">${Array.from({ length: 20 }, (_, i) => `<i>${i % 10}</i>`).join('')}<i>${ch}</i></span>`).join(''); el.setAttribute('aria-label', Number(to).toLocaleString('en-US')); });
  const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; io.unobserve(e.target); $$('.dg', e.target).forEach((d, i) => { d.style.transitionDelay = (i * .12) + 's'; d.style.transform = 'translateY(-16em)'; }); }), { threshold: .4 });
  rolls.forEach(r => io.observe(r));
}

// =================== round 6: a living background ===================
// A field of gold pixels behind the whole page. Slow waves of light roll through it and move with your scroll,
// the field lights up around the pointer, single grains flash at random, and a few coins drift down through it.
(() => {
  const cv = document.createElement('canvas'); cv.id = 'field'; cv.setAttribute('aria-hidden', 'true'); const dustEl = document.getElementById('dust'); dustEl ? dustEl.before(cv) : document.body.prepend(cv);
  const c = cv.getContext('2d'), coins = ['/img/coin0.webp', '/img/coin1.webp', '/img/coin2.webp'].map(s => { const i = new Image(); i.src = s; return i; });
  let w = 0, h = 0, d = 1, gap = 22, cols = 0, rows = 0, mx = -9999, my = -9999, pmx = -9999, pmy = -9999, run = !document.hidden, last = 0, flash = [], drops = [], nextDrop = 0;
  const B = 12, buckets = Array.from({ length: B }, () => []);
  const size = () => { d = Math.min(1.5, devicePixelRatio || 1); w = innerWidth; h = innerHeight; gap = w < 700 ? 24 : 22; cols = Math.ceil(w / gap) + 1; rows = Math.ceil(h / gap) + 2; cv.width = w * d; cv.height = h * d; c.setTransform(d, 0, 0, d, 0, 0); };
  size(); addEventListener('resize', size);
  addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; }, { passive: true });
  document.addEventListener('pointerleave', () => { mx = my = -9999; });
  document.addEventListener('visibilitychange', () => { run = !document.hidden; if (run) requestAnimationFrame(loop); });
  function loop(T) {
    if (!run) return; if (!reduced) requestAnimationFrame(loop);
    if (T - last < 40 && !reduced) return; const dt = Math.min(.1, last ? (T - last) / 1000 : .04); last = T;
    const t = T / 1000, sy = scrollY * .4, off = sy % gap, sweep = ((t % 7.5) / 5) * (w * .7 + h * .3 + 700) - 350;
    pmx += (mx - pmx) * .25; pmy += (my - pmy) * .25;
    c.clearRect(0, 0, w, h); buckets.forEach(b => b.length = 0);
    for (let j = 0; j < rows; j++) {
      const y = j * gap - off, Y = y + sy;
      for (let i = 0; i < cols; i++) {
        const x = i * gap + (j & 1 ? gap / 2 : 0);
        // two travelling waves and a slow diagonal swell: bright bands of gold that roll across the page
        let v = Math.sin(x * .0105 + t * .7) * Math.cos(Y * .0085 - t * .55) + Math.sin((x + Y) * .0055 - t * .85) * .9 + Math.sin(Y * .02 + x * .004 + t * 1.6) * .25;
        v = (v + 2.15) / 4.3; let b = .055 + .68 * Math.pow(Math.max(0, v), 2.6);
        const q = x * .7 + y * .3 - sweep; if (q > -260 && q < 260) b += .45 * Math.exp(-(q * q) / 16200);   // a light that sweeps the grid
        const dx = x - pmx, dy = y - pmy, dd = dx * dx + dy * dy;
        if (dd < 40000) { const k = 1 - Math.sqrt(dd) / 200; b += .6 * k * k; }
        if (b < .035) continue;
        buckets[Math.min(B - 1, Math.floor(b * B / .75))].push(x, y);
      }
    }
    for (let k = 0; k < B; k++) {
      const arr = buckets[k]; if (!arr.length) continue; const a = (k + .5) / B * .75, s = a > .45 ? 3 : 2;
      c.fillStyle = `rgba(246,196,83,${a.toFixed(3)})`; c.beginPath();
      for (let n = 0; n < arr.length; n += 2) c.rect(arr[n] - s / 2, arr[n + 1] - s / 2, s, s); c.fill();
    }
    // churn: single grains flash white-gold for a moment
    if (!reduced) for (let n = 0; n < 5; n++) if (Math.random() < .6) flash.push({ x: (Math.random() * cols | 0) * gap, y: (Math.random() * rows | 0) * gap - off, t: 0 });
    flash = flash.filter(f => (f.t += dt) < .45);
    for (const f of flash) { const k = Math.sin(f.t / .45 * Math.PI); c.fillStyle = `rgba(255,240,200,${(k * .85).toFixed(2)})`; c.fillRect(f.x - 1.5, f.y - 1.5, 3, 3); if (k > .7) { c.fillRect(f.x - 4, f.y - .5, 8, 1); c.fillRect(f.x - .5, f.y - 4, 1, 8); } }
    // a few coins drifting down through the field
    if (!reduced && t > nextDrop && drops.length < 9) { nextDrop = t + .9 + Math.random() * 1.4; drops.push({ x: Math.random() * w, y: -40, v: 22 + Math.random() * 40, sw: Math.random() * 6.28, r: Math.random() * 6, vr: (Math.random() - .5) * 1.6, s: 16 + Math.random() * 26, img: coins[Math.random() * 3 | 0], a: .22 + Math.random() * .25 }); }
    drops = drops.filter(q => q.y < h + 60);
    for (const q of drops) {
      q.y += q.v * dt; q.sw += dt; q.r += q.vr * dt; if (!q.img.complete || !q.img.naturalWidth) continue;
      const ar = q.img.naturalHeight / q.img.naturalWidth; c.save(); c.globalAlpha = q.a; c.translate(q.x + Math.sin(q.sw) * 14, q.y); c.rotate(q.r); c.drawImage(q.img, -q.s / 2, -q.s * ar / 2, q.s, q.s * ar); c.restore();
    }
  }
  requestAnimationFrame(loop);
})();

// =================== round 7: colour behind the page ===================
// A pixel glow rises from the bottom of the screen, dithered like the voxel art (no soft gradients), and its colour
// follows the section you're reading: amber, emerald, indigo, crimson, teal. Big soft coins drift through it.
(() => {
  const cv = document.createElement('canvas'); cv.id = 'glow'; cv.setAttribute('aria-hidden', 'true'); const fieldEl = document.getElementById('field'); fieldEl ? fieldEl.before(cv) : document.body.prepend(cv);
  const c = cv.getContext('2d'), low = document.createElement('canvas'), lc = low.getContext('2d');
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const PAL = {                                                         // five steps from the page's black to the hue
    amber: ['#0d0c0a', '#1c1306', '#2e1f07', '#47300a', '#66440d'], emerald: ['#0d0c0a', '#08170f', '#0b2618', '#0f3824', '#134b30'],
    indigo: ['#0d0c0a', '#0f1024', '#16193a', '#1e2353', '#29306f'], crimson: ['#0d0c0a', '#1c0b09', '#2d100e', '#431612', '#5c1c16'],
    teal: ['#0d0c0a', '#081719', '#0b2629', '#0f383b', '#134b4f'], gold: ['#0d0c0a', '#211705', '#3a2806', '#5a3d08', '#80580c'],
  };
  Object.keys(PAL).forEach(k => PAL[k] = PAL[k].map(hex));
  const ORDER = [['top', 'amber'], ['story', 'gold'], ['block0', 'emerald'], ['hour', 'amber'], ['payday', 'gold'], ['earn', 'indigo'], ['vamp', 'crimson'], ['compare', 'teal'], ['proof', 'amber'], ['live', 'emerald'], ['close', 'gold']];
  // big soft coins for depth: blurred once, then just moved
  const soft = [];
  ['/img/coin0.webp', '/img/coin1.webp', '/img/stack.webp', '/img/coin2.webp'].forEach((src, i) => { const im = new Image(); im.onload = () => { const s = 260, o = document.createElement('canvas'); o.width = o.height = s; const x = o.getContext('2d'); x.filter = 'blur(7px)'; const r = Math.min((s - 40) / im.naturalWidth, (s - 40) / im.naturalHeight); x.drawImage(im, (s - im.naturalWidth * r) / 2, (s - im.naturalHeight * r) / 2, im.naturalWidth * r, im.naturalHeight * r); soft[i] = o; }; im.src = src; });
  let w = 0, h = 0, d = 1, lw = 0, lh = 0, run = !document.hidden, last = 0, img = null, big = [];
  const size = () => { d = Math.min(1.5, devicePixelRatio || 1); w = innerWidth; h = innerHeight; cv.width = w * d; cv.height = h * d; c.setTransform(d, 0, 0, d, 0, 0); lw = Math.ceil(w / 5); lh = Math.ceil(h / 5); low.width = lw; low.height = lh; img = lc.createImageData(lw, lh); };
  size(); addEventListener('resize', size);
  document.addEventListener('visibilitychange', () => { run = !document.hidden; if (run) requestAnimationFrame(loop); });
  const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  function palette() {
    const y = scrollY + innerHeight * .55, list = ORDER.map(([id, p]) => { const el = document.getElementById(id); return el ? [el.getBoundingClientRect().top + scrollY, p] : null; }).filter(Boolean);
    let i = 0; while (i < list.length - 1 && list[i + 1][0] <= y) i++;
    const cur = PAL[list[i][1]], nxt = list[i + 1] ? PAL[list[i + 1][1]] : cur, edge = list[i + 1] ? list[i + 1][0] : Infinity;
    const k = Math.max(0, Math.min(1, (y - (edge - 320)) / 320));
    return cur.map((col, j) => mix(col, nxt[j], k * k * (3 - 2 * k)));
  }
  function loop(T) {
    if (!run) return; if (!reduced) requestAnimationFrame(loop);
    if (T - last < 50 && !reduced) return; const dt = Math.min(.1, last ? (T - last) / 1000 : .05); last = T;
    const t = T / 1000, P = palette(), data = img.data;
    const bx = lw * (.5 + .28 * Math.sin(t * .11)), bx2 = lw * (.5 - .34 * Math.sin(t * .07 + 1)), breathe = .05 * Math.sin(t * .8);
    for (let y = 0; y < lh; y++) {
      const fy = y / lh;
      for (let x = 0; x < lw; x++) {
        // a swell from the bottom, two slow pools of light, and a faint crown at the top right
        const dx = (x - bx) / (lw * .62), dy = (lh * 1.08 - y) / (lh * .78), dx2 = (x - bx2) / (lw * .45), dy2 = (lh * 1.15 - y) / (lh * .5);
        let I = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy)) * 1.05 + Math.max(0, 1 - Math.sqrt(dx2 * dx2 + dy2 * dy2)) * .55 + Math.pow(fy, 2.4) * .35;
        const cx3 = (x - lw * .92) / (lw * .35), cy3 = (y + lh * .1) / (lh * .45); I += Math.max(0, 1 - Math.sqrt(cx3 * cx3 + cy3 * cy3)) * .3;
        I = Math.min(1, I * (1 + breathe));
        const lv = Math.max(0, Math.min(4, Math.floor(I * 4.6 + BAYER[(y & 3) * 4 + (x & 3)] / 16 - .3)));
        const col = P[lv], o = (y * lw + x) * 4; data[o] = col[0]; data[o + 1] = col[1]; data[o + 2] = col[2]; data[o + 3] = 255;
      }
    }
    lc.putImageData(img, 0, 0); c.imageSmoothingEnabled = false; c.drawImage(low, 0, 0, lw * 5, lh * 5);
    // big soft coins drifting up slowly through the colour
    if (!reduced && big.length < 5 && Math.random() < .02) big.push({ i: Math.random() * 4 | 0, x: Math.random() * w, y: h + 160, v: 10 + Math.random() * 16, s: 140 + Math.random() * 170, r: Math.random() * 6, vr: (Math.random() - .5) * .3, a: .18 + Math.random() * .22, sw: Math.random() * 6 });
    big = big.filter(b => b.y > -260);
    for (const b of big) { b.y -= b.v * dt; b.r += b.vr * dt; b.sw += dt * .4; const im = soft[b.i]; if (!im) continue; c.save(); c.globalAlpha = b.a; c.translate(b.x + Math.sin(b.sw) * 40, b.y); c.rotate(b.r); c.drawImage(im, -b.s / 2, -b.s / 2, b.s, b.s); c.restore(); }
  }
  requestAnimationFrame(loop);
})();
