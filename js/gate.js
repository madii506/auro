// The way in: gold dust gathers into the coin, the coin turns and settles facing you, and two buttons wait under it:
// Enter, or Connect (which goes in by itself once your wallet is connected). On the way in the coin lifts and the
// page comes up underneath. Plays on a fresh visit, not when you come back home from inside the site.
import { reduced } from './util.js';
import { wallet } from './wallet.js';

const sheet = new Image(); sheet.src = '/img/spin.webp';
const front = new Image(); front.src = '/img/coin-front.webp';                // the coin at rest, sharp
const FR = 36, COLS = 6, CELL = 300;

export function gate(onEnter) {
  const box = document.getElementById('gate'), html = document.documentElement;
  if (!box || !html.classList.contains('gating')) { onEnter && onEnter(); return; }
  const cv = box.querySelector('canvas'), c = cv.getContext('2d'), go = document.getElementById('gEnter'), con = document.getElementById('gConnect');
  let W = 0, H = 0, d = 1, S = 0, cx = 0, cy = 0, P = [], dust = [], glints = [], t0 = 0, out = 0, outAt = 0, done = false, last = 0;
  let frame = 0, spinV = 0, nextFlip = 4.2;
  const ease = x => 1 - Math.pow(1 - x, 3), clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  function layout() {
    d = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0);
    S = Math.min(W * .78, H * .58, 540); cx = W / 2; cy = H * .43;
    box.style.setProperty('--below', (cy + S * .34 + 28) + 'px');
    // grains of gold that fly in from every side and become the coin
    P = Array.from({ length: Math.round(Math.min(520, S * 1.4)) }, () => {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * S * .4, fa = Math.random() * Math.PI * 2, far = Math.max(W, H) * (.5 + Math.random() * .5);
      return { tx: cx + Math.cos(a) * r, ty: cy + Math.sin(a) * r, x0: cx + Math.cos(fa) * far, y0: cy + Math.sin(fa) * far, delay: Math.random() * .5, dur: .7 + Math.random() * .45, s: Math.random() < .2 ? 3 : 2 };
    });
    dust = Array.from({ length: Math.round(W * H / 15000) }, () => ({ x: Math.random() * W, y: Math.random() * H, v: 5 + Math.random() * 16, a: .05 + Math.random() * .28, f: Math.random() * 6 }));
  }
  layout(); addEventListener('resize', layout);

  function draw(T) {
    if (done) return; requestAnimationFrame(draw);
    if (!t0) t0 = T; const t = (T - t0) / 1000, dt = Math.min(.05, last ? (T - last) / 1000 : .016); last = T;
    const o = out ? ease(clamp((T - outAt) / 900)) : 0;
    c.clearRect(0, 0, W, H);
    for (const p of dust) { p.y -= p.v * dt * (1 + o * 8); p.f += dt; if (p.y < -4) { p.y = H + 4; p.x = Math.random() * W; } c.fillStyle = `rgba(246,196,83,${(p.a * (.7 + .3 * Math.sin(p.f * 3)) * (1 - o)).toFixed(3)})`; c.fillRect(p.x | 0, p.y | 0, 2, 2); }
    // the grains gather, then hand over to the coin
    const handover = clamp((t - 1.05) / .45);
    if (!reduced && handover < 1) for (const p of P) {
      const k = ease(clamp((t - p.delay) / p.dur)), x = p.x0 + (p.tx - p.x0) * k, y = p.y0 + (p.ty - p.y0) * k;
      c.fillStyle = `rgba(${k > .95 ? '255,227,154' : '246,196,83'},${((.25 + .75 * k) * (1 - handover)).toFixed(3)})`; c.fillRect(x | 0, y | 0, p.s, p.s);
    }
    // the coin: arrives spinning, slows, settles facing you; now and then it turns once more
    const ck = reduced ? 1 : clamp((t - .9) / .7);
    if (!reduced) {
      if (t < 2.4) { spinV = 40 * (1 - clamp((t - .9) / 1.5)) + 2; frame += spinV * dt; if (t > 2.25) frame = Math.round(frame / FR) * FR; }
      else if (t > nextFlip && t < nextFlip + .85) frame += 42 * dt;
      else if (t >= nextFlip + .85) { frame = Math.round(frame / FR) * FR; nextFlip = t + 3.8 + Math.random() * 2; }
    }
    if (ck > 0 && sheet.complete && sheet.naturalWidth) {
      const bob = Math.sin(t * 1.6) * S * .018 * clamp(t - 2), sz = S * (.86 + .14 * ease(ck)) * (1 + o * .35), f = ((Math.floor(frame) % FR) + FR) % FR;
      c.globalAlpha = ease(ck) * Math.max(0, 1 - o * 1.6); c.imageSmoothingQuality = 'high';
      const y = cy - sz / 2 + bob - o * S * .25;
      if (f === 0 && front.complete && front.naturalWidth) c.drawImage(front, cx - sz / 2, y, sz, sz);
      else c.drawImage(sheet, (f % COLS) * CELL, Math.floor(f / COLS) * CELL, CELL, CELL, cx - sz / 2, y, sz, sz);
      c.globalAlpha = 1;
    }
    // glints on the rim once it has landed
    if (!reduced && t > 2.2 && !out) {
      if (glints.length < 3 && Math.random() < .035) { const a = -Math.PI * (.15 + Math.random() * .7); glints.push({ x: cx + Math.cos(a) * S * .44, y: cy + Math.sin(a) * S * .44, t: 0 }); }
      glints = glints.filter(g => (g.t += dt) < .8);
      for (const g of glints) { const k = Math.sin(g.t / .8 * Math.PI), s = Math.max(1, Math.round(3 * k)); c.fillStyle = `rgba(255,244,214,${(k * .95).toFixed(2)})`; c.fillRect(g.x - s / 2, g.y - s * 2, s, s * 4); c.fillRect(g.x - s * 2, g.y - s / 2, s * 4, s); }
    }
    if (out && T - outAt > 950) finish();
  }
  requestAnimationFrame(draw);
  setTimeout(() => box.classList.add('ready'), reduced ? 0 : 2100);

  function enter() {
    if (out) return; out = 1; outAt = performance.now();
    box.classList.add('out'); html.classList.remove('gating');
    onEnter && setTimeout(onEnter, 320);
  }
  function finish() { if (done) return; done = true; box.remove(); removeEventListener('resize', layout); }
  go.addEventListener('click', enter);
  // Connect: the wallet picker opens over the intro, and once a wallet is connected you're in
  let asked = false;
  con.addEventListener('click', () => { if (wallet.address) return enter(); asked = true; wallet.open(); });
  wallet.on(st => {
    const lbl = con.querySelector('span'); if (lbl) lbl.textContent = st.address ? st.address.slice(0, 4) + '…' + st.address.slice(-4) : 'Connect';
    con.classList.toggle('on', !!st.address);
    if (st.address && asked && !out) setTimeout(enter, 650);
  });
  addEventListener('keydown', e => { if (!out && box.classList.contains('ready') && e.key === 'Enter' && document.activeElement !== con) { e.preventDefault(); enter(); } });
  setTimeout(() => go.focus({ preventScroll: true }), 2200);
}
