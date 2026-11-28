// The way in. The page's own living background shows through. In front of it gold dust gathers into the coin, the
// coin spins in and lands facing you with a flash, and light breaks out behind it in slow dithered rays. It turns to
// follow your pointer (on a phone it sways by itself), flips when you click it or now and then on its own, and throws
// a few coins. Two buttons under it: Enter, or Connect (which goes in by itself once a wallet is connected). On the
// way in the rays fold away, the coin takes one turn in the air and lands on its place in the hero while the page
// comes up around it. Plays on a fresh visit, not when you come back home from inside the site.
import { reduced } from './util.js';
import { wallet } from './wallet.js';

const img = s => { const i = new Image(); i.decoding = 'async'; i.src = s; return i; };
const sheet = img('/img/spin.webp');                          // the whole turn, 36 frames in 300px cells: for fast turns
const near = img('/img/coin-near.webp');                      // the seven frames nearest the front at 600px: for slow turns
const front = img('/img/coin-front.webp');                    // the coin at rest, until the strip has loaded
const bits = ['/img/coin1.webp', '/img/coin2.webp', '/img/coin0.webp'].map(img);
const FR = 36, COLS = 6, CELL = 300, NC = 600, NEAR = { 0: 0, 1: 1, 2: 2, 3: 3, 33: 4, 34: 5, 35: 6 };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
// the rays' five steps of gold, each packed as one RGBA word for the pixel buffer
const LV = [[0, 0, 0, 0], [240, 172, 52, .08], [246, 190, 70, .13], [250, 204, 96, .19], [255, 220, 128, .26], [255, 236, 172, .34]]
  .map(([r, g, b, a]) => ((Math.round(a * 255) << 24) | (b << 16) | (g << 8) | r) >>> 0);
const SETTLE = 2.25;                                          // when the coin lands facing you

export function gate(onEnter) {
  const box = document.getElementById('gate'), html = document.documentElement;
  if (!box || !html.classList.contains('gating')) { onEnter && onEnter(); return; }
  try { history.scrollRestoration = 'manual'; } catch { /* old browsers */ }
  scrollTo(0, 0);
  const cv = box.querySelector('canvas'), c = cv.getContext('2d'), go = document.getElementById('gEnter'), con = document.getElementById('gConnect');
  const oc = document.createElement('canvas'), o = oc.getContext('2d');      // the coin is drawn here first, so light lands on its pixels only
  const rb = document.createElement('canvas'), rc = rb.getContext('2d');     // the rays, one cell per RS px, scaled up hard-edged
  let W = 0, H = 0, d = 1, S = 0, cx = 0, cy = 0, RS = 4, RW = 0, RH = 0, rimg = null, r32 = null, ang = null, rad = null, thr = null, P = [];
  let t0 = 0, last = 0, done = false, handed = false, frame = 0, look = 0, flip = 0, mx = null, moved = 0, nextShower = 7, nextShine = SETTLE + 1.1, shineAt = -9;
  let out = 0, outAt = 0, from = null, to = null, base = 0, look0 = 0, landed = false, hot = 0, hotK = 0, pulse = 0, rot1 = 0, rot2 = 0, tick = 0, bobNow = 0, szNow = 0;
  let glints = [], shower = [], sparks = [], trail = [];
  const ease = x => 1 - Math.pow(1 - x, 3), eio = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;

  function layout() {
    d = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0);
    S = Math.min(W * .78, H * .58, 540); cx = W / 2; cy = H * .42;
    box.style.setProperty('--below', (cy + S * .38 + 34) + 'px');
    oc.width = oc.height = Math.ceil(S * d * 1.02) + 2;
    P = Array.from({ length: Math.round(Math.min(560, S * 1.4)) }, () => {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * S * .4, fa = Math.random() * Math.PI * 2, far = Math.max(W, H) * (.5 + Math.random() * .5);
      return { tx: cx + Math.cos(a) * r, ty: cy + Math.sin(a) * r, x0: cx + Math.cos(fa) * far, y0: cy + Math.sin(fa) * far, delay: Math.random() * .5, dur: .7 + Math.random() * .45, s: Math.random() < .2 ? 3 : 2 };
    });
    // the ray field: each cell's angle, distance and dither threshold, worked out once
    RS = Math.max(4, Math.ceil(Math.sqrt(W * H / 90000))); RW = Math.ceil(W / RS); RH = Math.ceil(H / RS); rb.width = RW; rb.height = RH;
    rimg = rc.createImageData(RW, RH); r32 = new Uint32Array(rimg.data.buffer);
    ang = new Float32Array(RW * RH); rad = new Float32Array(RW * RH); thr = new Float32Array(RW * RH);
    for (let j = 0; j < RH; j++) for (let i = 0; i < RW; i++) {
      const k = j * RW + i, dx = (i + .5) * RS - cx, dy = (j + .5) * RS - cy;
      ang[k] = Math.atan2(dy, dx); rad[k] = Math.hypot(dx, dy); thr[k] = BAYER[(j & 3) * 4 + (i & 3)];
    }
  }
  layout(); addEventListener('resize', layout);

  // light breaking out behind the coin, drawn like pixel art: twelve hard-edged wedges and seven thin rays turning
  // against them, stepping down in bands as they leave the coin, with a little dither only at each step's seam.
  // Light pulses travel outward along them.
  function rays(k, reach, t) {
    const n = RW * RH, R0 = S * .04, R1 = Math.max(R0 + 1, Math.hypot(W, H) * .41 * reach), span = R1 - R0;
    for (let q = 0; q < n; q++) {
      const r = rad[q];
      if (r < R0 || r > R1) { r32[q] = 0; continue; }
      const a = ang[q], c1 = Math.cos(12 * (a - rot1)), c2 = Math.cos(7 * (a + rot2));
      const m = (c1 > .45 ? 2 : c1 > .1 ? 1 : 0) + (c2 > .82 ? 1 : 0);
      if (!m) { r32[q] = 0; continue; }
      const f = 1 - (r - R0) / span, st = Math.max(0, Math.min(3, (f * 3.35 + .3 * Math.sin(r * .03 - t * 2.6) + (thr[q] - .5) * .55) | 0));
      r32[q] = LV[Math.min(5, Math.round(m / 3 * st / 3 * 5 * k))];
    }
    rc.putImageData(rimg, 0, 0);
  }

  const onCoin = (x, y) => { const dx = x - cx, dy = y - cy - bobNow; return dx * dx + dy * dy < (S * .3) ** 2; };
  addEventListener('pointermove', e => { mx = e.clientX; moved = performance.now(); if (!out) cv.style.cursor = onCoin(e.clientX, e.clientY) ? 'pointer' : ''; }, { passive: true });
  const throwCoins = (n = 14) => { for (let i = 0; i < n; i++) shower.push({ x: cx + (Math.random() - .5) * S * .2, y: cy - S * .05, vx: (Math.random() - .5) * S * 1.1, vy: -S * (.9 + Math.random() * .7), r: Math.random() * 6, vr: (Math.random() - .5) * 10, s: S * (.07 + Math.random() * .05), img: bits[i % 3] }); };
  const spark = (n, r0) => { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = S * (.45 + Math.random() * 1.1); sparks.push({ x: cx + Math.cos(a) * r0, y: cy + Math.sin(a) * r0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: .4 + Math.random() * .55, s: Math.random() < .35 ? 3 : 2, w: Math.random() < .5 }); } };
  cv.addEventListener('pointerdown', e => { if (out || !landed || !onCoin(e.clientX, e.clientY)) return; flip = 1; pulse = Math.max(pulse, .45); throwCoins(18); });

  function coinSrc(f) {
    const ni = NEAR[f];
    if (ni !== undefined && near.complete && near.naturalWidth) return [near, ni * NC, 0, NC, NC];
    if (f === 0 && front.complete && front.naturalWidth) return [front, 0, 0, front.naturalWidth, front.naturalHeight];
    if (sheet.complete && sheet.naturalWidth) return [sheet, (f % COLS) * CELL, Math.floor(f / COLS) * CELL, CELL, CELL];
    return null;
  }

  function draw(T) {
    if (done) return; requestAnimationFrame(draw);
    if (!t0) t0 = T; const t = (T - t0) / 1000, dt = Math.min(.05, last ? (T - last) / 1000 : .016); last = T;
    c.clearRect(0, 0, W, H);
    const e = out ? (T - outAt) / 1000 : 0, fk = out ? clamp((e - .1) / .9) : 0, fly = eio(fk), ant = out ? Math.sin(clamp(e / .12) * Math.PI) * (1 - fk) : 0;
    if (!landed && (t >= SETTLE || reduced)) { landed = true; if (!reduced) { pulse = .7; spark(30, S * .26); } }

    // the rays: off until the coin lands, then they shoot out; hovering Enter brightens and quickens them; on the way in they fold away
    hotK += (hot - hotK) * Math.min(1, dt * 5); pulse = Math.max(0, pulse - dt * 1.1);
    if (!reduced) { rot1 += dt * (.05 + hotK * .16 + pulse * .25); rot2 += dt * (.03 + hotK * .08); }
    const grow = reduced ? 1 : ease(clamp((t - SETTLE) / .75)), fold = out ? clamp(e / .42) : 0;
    const k = grow * (1 - fold) * ((reduced ? 1 : .9 + .1 * Math.sin(t * 1.15)) + pulse * .6 + hotK * .35);
    if (k > .002 && !handed) {
      if (reduced ? !tick++ : (tick++ & 1) === 0 || out) rays(k, Math.max(.05, (.28 + .72 * grow) * (1 - fold * .7)), t);
      c.imageSmoothingEnabled = false; c.drawImage(rb, 0, 0, RW * RS, RH * RS); c.imageSmoothingEnabled = true;
    }

    // the grains gather, then hand over to the coin
    const handover = clamp((t - 1.05) / .45);
    if (!reduced && handover < 1) for (const p of P) {
      const q = ease(clamp((t - p.delay) / p.dur)), x = p.x0 + (p.tx - p.x0) * q, y = p.y0 + (p.ty - p.y0) * q;
      c.fillStyle = `rgba(${q > .95 ? '255,227,154' : '246,196,83'},${((.25 + .75 * q) * (1 - handover)).toFixed(3)})`; c.fillRect(x | 0, y | 0, p.s, p.s);
    }

    // the coin's turn: spin in and land facing you, then follow the pointer (or sway on its own); a click or a timer flips it
    if (!reduced && !handed) {
      if (out) frame = base + look0 * (1 - fly) + FR * fly;
      else if (t < SETTLE) frame = FR * 3 * ease(t / SETTLE);                     // three turns, slowing to a stop exactly facing you
      else if (flip > 0) { frame += 50 * dt; flip -= dt / .72; if (flip <= 0) { flip = 0; frame = Math.round(frame / FR) * FR; } }
      else {
        if (t > nextShower) { nextShower = t + 6 + Math.random() * 4; flip = 1; pulse = Math.max(pulse, .35); throwCoins(); }
        const idle = mx == null || T - moved > 4000, want = (idle ? Math.sin(t * .8) * 1.7 * clamp((t - SETTLE - 1.2) / 1.5) : clamp((mx - cx) / (W * .42), -1, 1) * 3.4 * clamp((t - SETTLE - .5) / .8));
        look += (want - look) * Math.min(1, dt * 6); frame = Math.round(frame / FR) * FR + look;
      }
    }
    const ck = reduced ? 1 : clamp((t - .9) / .7);
    bobNow = out ? 0 : Math.sin(t * 1.6) * S * .016 * clamp(t - SETTLE);
    let x = cx, y = cy + bobNow, sz = S * (.86 + .14 * ease(ck));
    if (out && from && to) {
      x = from.x + (to.x - from.x) * fly; y = from.y + (to.y - from.y) * fly - Math.sin(fly * Math.PI) * S * .14 + ant * S * .02;
      sz = (from.s + (to.s - from.s) * fly) * (1 - ant * .05);
      if (fk > .04 && fk < .97) for (let i = 0; i < 3; i++) { const a = Math.random() * Math.PI * 2, r = Math.random() * sz * .22; trail.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, vx: (Math.random() - .5) * 40, vy: 20 + Math.random() * 50, t: 0, life: .35 + Math.random() * .35, s: Math.random() < .3 ? 3 : 2 }); }
    }
    szNow = sz;

    // coins thrown from behind it
    shower = shower.filter(q => q.y < H + 60);
    for (const q of shower) { q.vy += S * 2.4 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.r += q.vr * dt; if (!q.img.complete || !q.img.naturalWidth) continue; const ar = q.img.naturalHeight / q.img.naturalWidth; c.save(); c.globalAlpha = 1 - fly; c.translate(q.x, q.y); c.rotate(q.r); c.drawImage(q.img, -q.s / 2, -q.s * ar / 2, q.s, q.s * ar); c.restore(); }
    // gold dust shed on the way in
    trail = trail.filter(p => (p.t += dt) < p.life);
    for (const p of trail) { p.x += p.vx * dt; p.y += p.vy * dt; const a = 1 - p.t / p.life; c.fillStyle = `rgba(255,${p.s > 2 ? '236,190' : '214,120'},${(a * .9).toFixed(2)})`; c.fillRect(p.x | 0, p.y | 0, p.s, p.s); }

    // the coin: drawn on its own canvas first, so the landing flash and the shine touch only its pixels
    const f = ((Math.round(frame) % FR) + FR) % FR, src = !handed && ck > 0 ? coinSrc(f) : null;
    if (src) {
      const n = Math.min(oc.width, Math.ceil(sz * d)); o.clearRect(0, 0, oc.width, oc.height); o.globalCompositeOperation = 'source-over'; o.imageSmoothingQuality = 'high';
      o.drawImage(src[0], src[1], src[2], src[3], src[4], 0, 0, n, n);
      const flash = reduced ? 0 : clamp(1 - (t - SETTLE) / .4) * (t >= SETTLE ? 1 : 0);
      if (!reduced && !out && !flip && t > nextShine) { shineAt = t; nextShine = t + 4.6 + Math.random() * 2; }
      const sh = (t - shineAt) / .85;
      if (flash > 0 || (sh >= 0 && sh <= 1)) {
        o.save(); o.globalCompositeOperation = 'source-atop';
        if (flash > 0) { o.fillStyle = `rgba(255,250,232,${(flash * .7).toFixed(3)})`; o.fillRect(0, 0, n, n); }
        if (sh >= 0 && sh <= 1) {
          o.translate(n / 2, n / 2); o.rotate(.55); const p = (-.75 + 1.5 * eio(sh)) * n * .62;
          o.fillStyle = 'rgba(255,248,226,.36)'; o.fillRect(p - n * .07, -n, n * .14, n * 2);
          o.fillStyle = 'rgba(255,248,226,.28)'; o.fillRect(p + n * .1, -n, n * .035, n * 2);
        }
        o.restore();
      }
      c.globalAlpha = ease(ck); c.drawImage(oc, 0, 0, n, n, x - sz / 2, y - sz / 2, sz, sz); c.globalAlpha = 1;
    }

    // the landing sparks, and glints on the rim while it waits
    sparks = sparks.filter(p => (p.t += dt) < p.life);
    for (const p of sparks) {
      const dr = Math.pow(.06, dt); p.vx *= dr; p.vy *= dr; p.x += p.vx * dt; p.y += p.vy * dt;
      const a = 1 - p.t / p.life, s = p.s; c.fillStyle = p.w ? `rgba(255,244,214,${a.toFixed(2)})` : `rgba(246,196,83,${a.toFixed(2)})`;
      c.fillRect(p.x - s / 2 | 0, p.y - s * 1.5 | 0, s, s * 3); c.fillRect(p.x - s * 1.5 | 0, p.y - s / 2 | 0, s * 3, s);
    }
    if (!reduced && landed && !out) {
      if (glints.length < 3 && Math.random() < .035) { const a = -Math.PI * (.15 + Math.random() * .7); glints.push({ x: cx + Math.cos(a) * S * .3, y: cy + Math.sin(a) * S * .3, t: 0 }); }
      glints = glints.filter(g => (g.t += dt) < .8);
      for (const g of glints) { const q = Math.sin(g.t / .8 * Math.PI), s = Math.max(1, Math.round(3 * q)); c.fillStyle = `rgba(255,244,214,${(q * .95).toFixed(2)})`; c.fillRect(g.x - s / 2, g.y + bobNow - s * 2, s, s * 4); c.fillRect(g.x - s * 2, g.y + bobNow - s / 2, s * 4, s); }
    }
    if (out && !handed && e > 1.02) finish();
  }
  requestAnimationFrame(draw);
  setTimeout(() => box.classList.add('ready'), reduced ? 0 : (SETTLE + .2) * 1000);

  function enter() {
    if (out) return;
    const hc = document.getElementById('hourCoin');
    html.classList.add('entering'); box.classList.add('out'); cv.style.cursor = '';
    const r = hc ? hc.getBoundingClientRect() : null;
    from = { x: cx, y: cy + bobNow, s: szNow || S };
    to = r && r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2, s: r.width * .64 } : { x: cx, y: cy - H, s: S };
    base = Math.round(frame / FR) * FR; look0 = frame - base; if (look0 > FR / 2) look0 -= FR;
    out = 1; outAt = performance.now();
    if (reduced) finish();
  }
  function finish() {
    if (handed) return; handed = true;
    html.classList.remove('gating', 'entering');
    onEnter && onEnter();
    setTimeout(() => { done = true; box.remove(); removeEventListener('resize', layout); }, reduced ? 0 : 700);   // let the last dust fade first
  }
  go.addEventListener('click', enter);
  for (const [el, v] of [[go, 1], [con, .5]]) { el.addEventListener('pointerenter', () => { hot = v; }); el.addEventListener('pointerleave', () => { hot = 0; }); }
  let asked = false;
  con.addEventListener('click', () => { if (wallet.address) return enter(); asked = true; wallet.open(); });
  wallet.on(st => {
    const lbl = con.querySelector('span'); if (lbl) lbl.textContent = st.address ? st.address.slice(0, 4) + '…' + st.address.slice(-4) : 'Connect';
    con.classList.toggle('on', !!st.address);
    if (st.address && asked && !out) setTimeout(enter, 650);
  });
  addEventListener('keydown', e => { if (!out && e.key === 'Enter' && performance.now() - (t0 || performance.now()) > 900 && document.activeElement !== con && (document.getElementById('wModal') || {}).hidden !== false) { e.preventDefault(); enter(); } });
}
