// The way in: gold dust gathers into the sixty minute marks, the coin arrives turning, the name rises, and one
// word lets you in. On Enter the ring opens past you and the page is underneath. Plays on a fresh visit, not when
// you come back to the home page from inside the site (the inline script in <head> decides).
import { reduced } from './util.js';

const sheet = new Image(); sheet.src = '/img/spin.webp';
const FR = 36, COLS = 6, CELL = 300;

export function gate(onEnter) {
  const box = document.getElementById('gate'), html = document.documentElement;
  if (!box || !html.classList.contains('gating')) { onEnter && onEnter(); return; }
  const cv = box.querySelector('canvas'), c = cv.getContext('2d'), btn = document.getElementById('gEnter');
  let W = 0, H = 0, d = 1, S = 0, cx = 0, cy = 0, P = [], dust = [], t0 = 0, out = 0, outAt = 0, phase = 0, done = false, last = 0;
  const ease = x => 1 - Math.pow(1 - x, 3), back = x => { const k = 1.70158; return 1 + (k + 1) * Math.pow(x - 1, 3) + k * Math.pow(x - 1, 2); };
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  function layout() {
    d = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0);
    S = Math.min(W, H * .82) * (W < 700 ? .86 : .62); cx = W / 2; cy = H * (W < 700 ? .38 : .4);
    // every mark is a short column of pixel squares; every square is a grain of dust that flies home
    const ro = S * .47, px = Math.max(2, Math.round(S * .0135)); P = [];
    for (let m = 0; m < 60; m++) {
      const a = m / 60 * Math.PI * 2, n = m % 5 ? 3 : 4;
      for (let k = 0; k < n; k++) {
        const r = ro - k * (px + 1), far = Math.max(W, H) * (.55 + Math.random() * .5), fa = Math.random() * Math.PI * 2;
        P.push({ m, a, r, px, x0: cx + Math.cos(fa) * far, y0: cy + Math.sin(fa) * far, delay: Math.random() * .55 + (m / 60) * .35, dur: .85 + Math.random() * .4, big: !(m % 5) });
      }
    }
    dust = Array.from({ length: Math.round(W * H / 14000) }, () => ({ x: Math.random() * W, y: Math.random() * H, v: 5 + Math.random() * 18, a: .06 + Math.random() * .3, f: Math.random() * 6 }));
  }
  layout(); addEventListener('resize', layout);

  function frame(T) {
    if (done) return; requestAnimationFrame(frame);
    if (!t0) t0 = T; const t = (T - t0) / 1000, dt = Math.min(.05, last ? (T - last) / 1000 : .016); last = T;
    const o = out ? ease(clamp((T - outAt) / 1000)) : 0;
    c.clearRect(0, 0, W, H);
    // dust, always drifting up
    for (const p of dust) { p.y -= p.v * dt * (1 + o * 6); p.f += dt; if (p.y < -4) { p.y = H + 4; p.x = Math.random() * W; } c.fillStyle = `rgba(246,196,83,${(p.a * (.7 + .3 * Math.sin(p.f * 3)) * (1 - o)).toFixed(3)})`; c.fillRect(p.x | 0, p.y | 0, 2, 2); }
    // the marks gather, then a light runs round them once, then they breathe
    const sweep = clamp((t - 1.55) / 1.1);
    for (const p of P) {
      const k = reduced ? 1 : ease(clamp((t - p.delay) / p.dur));
      const R = p.r * (1 + o * 2.6), tx = cx + Math.cos(p.a - Math.PI / 2) * R, ty = cy + Math.sin(p.a - Math.PI / 2) * R;
      const x = p.x0 + (tx - p.x0) * k, y = p.y0 + (ty - p.y0) * k;
      const lit = sweep * 60 > p.m, head = Math.abs(sweep * 60 - p.m) < 1.5 && sweep < 1;
      const al = (k < 1 ? .35 + .65 * k : 1) * (1 - o);
      c.fillStyle = head ? `rgba(255,244,214,${al})` : lit ? (p.big ? `rgba(255,227,154,${al})` : `rgba(246,196,83,${al})`) : `rgba(244,236,218,${(al * .22).toFixed(3)})`;
      c.save(); c.translate(x, y); c.rotate(p.a); c.fillRect(-p.px / 2, -p.px / 2, p.px, p.px); c.restore();
    }
    // the coin, arriving with a little bounce and turning
    const ck = reduced ? 1 : clamp((t - .75) / .95);
    if (ck > 0 && sheet.complete && sheet.naturalWidth) {
      phase += dt * 12 * (1 + o * 3); const f = Math.floor(phase) % FR, sz = S * .62 * Math.max(0, back(ck)) * (1 + o * .7);
      c.globalAlpha = clamp(ck * 2) * Math.max(0, 1 - o * 2.4); c.imageSmoothingQuality = 'high';
      c.drawImage(sheet, (f % COLS) * CELL, Math.floor(f / COLS) * CELL, CELL, CELL, cx - sz / 2, cy - sz / 2, sz, sz); c.globalAlpha = 1;
    }
    if (out && T - outAt > 1050) finish();
  }
  requestAnimationFrame(frame);
  setTimeout(() => box.classList.add('ready'), reduced ? 0 : 2300);           // the name rises, then the way in

  function enter() {
    if (out) return; out = 1; outAt = performance.now();
    box.classList.add('out'); html.classList.remove('gating');
    try { sessionStorage.setItem('auro:in', '1'); } catch { /* private mode */ }
    onEnter && setTimeout(onEnter, 380);
  }
  function finish() { if (done) return; done = true; box.remove(); removeEventListener('resize', layout); }
  btn.addEventListener('click', enter);
  addEventListener('keydown', e => { if (!out && box.classList.contains('ready') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); enter(); } });
  setTimeout(() => btn.focus({ preventScroll: true }), 2400);
}
