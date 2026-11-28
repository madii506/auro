// The hour coin: AURO's gold coin turning inside sixty minute marks. Marks light up as the real UTC hour passes,
// the second pip runs round the outside, and at :00 the coin pays out in a burst. Click it and it pays out anyway.
import { fit, reduced } from './util.js';
import { now } from './core.js';

const sheet = new Image(); sheet.src = '/img/spin.webp';
const bits = ['/img/coin1.webp', '/img/coin2.webp', '/img/coin0.webp'].map(s => { const i = new Image(); i.src = s; return i; });
const FR = 36, COLS = 6, CELL = 300;

export function hourCoin(host, o = {}) {
  const cv = host.querySelector('canvas'); if (!cv) return null;
  const opt = Object.assign({ coin: 1, labels: true, glints: true, scale: 1.2, intro: false, orbit: 0 }, o);
  let orbA = 0, landed = false;
  const parts = []; let speed = 1, phase = 0, lastT = 0, vis = true, glints = [], born = 0;
  const burst = (n = 46) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = .35 + Math.random() * .75;
      parts.push({ x: 0, y: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v - .35, r: Math.random() * 6, vr: (Math.random() - .5) * 10, t: 0, life: 1.2 + Math.random() * .9, img: Math.random() < .55 ? bits[Math.random() * 3 | 0] : null, s: .045 + Math.random() * .05 });
    }
    speed = 7;
  };
  host.addEventListener('click', () => burst(28));
  addEventListener('auro:payout', () => burst(70));
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis) requestAnimationFrame(draw); }, { rootMargin: '60px' }).observe(host);

  function draw(T) {
    if (!vis) return; if (!reduced) requestAnimationFrame(draw);
    const dt = Math.min(.05, lastT ? (T - lastT) / 1000 : .016); lastT = T;
    const [c, w, h] = fit(cv, 2); c.clearRect(0, 0, w, h);
    const S = Math.min(w, h) / opt.scale, cx = w / 2, cy = h / 2;
    const ms = now() % 3600000, min = Math.floor(ms / 60000), sec = (ms % 60000) / 1000;
    if (!born) born = T; const ik = opt.intro && !reduced ? Math.min(1, (T - born) / 1500) : 1;   // the marks sweep in on arrival
    const drop = opt.intro && !reduced && !landed ? Math.min(1, Math.max(0, (T - born - 250) / 900)) : 1;
    const ro = S * .47, px = Math.max(2, Math.round(S * .0135));
    // sixty marks: each a short column of pixel squares
    for (let m = 0; m < 60; m++) {
      const ang = m / 60 * Math.PI * 2, big = m % 5 === 0, n = big ? 4 : 3;
      let col;
      if (m >= ik * 61) col = 'rgba(244,236,218,.05)';
      else if (m < min) col = big ? '#ffe39a' : '#f6c453';
      else if (m === min) col = (Math.floor(sec * 2) % 2) ? '#fff4d6' : '#f6c453';
      else col = big ? 'rgba(244,236,218,.22)' : 'rgba(244,236,218,.11)';
      c.save(); c.translate(cx, cy); c.rotate(ang); c.fillStyle = col;
      for (let k = 0; k < n; k++) c.fillRect(-px / 2, -ro + k * (px + 1), px, px);
      c.restore();
    }
    // quarter labels outside the ring
    if (opt.labels) {
      c.fillStyle = 'rgba(244,236,218,.32)'; c.font = `${Math.round(S * .05)}px Jersey, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      [['00', 0], ['15', .25], ['30', .5], ['45', .75]].forEach(([s, f]) => { const a = f * Math.PI * 2 - Math.PI / 2, r = ro + S * .075; c.fillText(s, cx + Math.cos(a) * r, cy + Math.sin(a) * r); });
    }
    // the second pip
    { const a = sec / 60 * Math.PI * 2 - Math.PI / 2, r = ro + S * .028, s = px + 1; c.fillStyle = '#f6c453'; c.fillRect(Math.round(cx + Math.cos(a) * r - s / 2), Math.round(cy + Math.sin(a) * r - s / 2), s, s); }
    // glints: a few pixel sparkles that wink on and off round the ring
    if (opt.glints) {
      if (glints.length < 5 && Math.random() < .05) glints.push({ a: Math.random() * Math.PI * 2, r: ro * (.72 + Math.random() * .5), t: 0 });
      glints = glints.filter(g => (g.t += dt) < .9);
      for (const g of glints) { const k = Math.sin(g.t / .9 * Math.PI), s = Math.max(1, Math.round(px * k)), x = Math.round(cx + Math.cos(g.a) * g.r), y = Math.round(cy + Math.sin(g.a) * g.r); c.fillStyle = `rgba(255,227,154,${(k * .9).toFixed(2)})`; c.fillRect(x - s / 2, y - s * 1.5, s, s * 3); c.fillRect(x - s * 1.5, y - s / 2, s * 3, s); }
    }
    // the coin, turning; faster for a moment after a payout
    speed += (1 - speed) * Math.min(1, dt * 1.4); phase += dt * 12 * speed;
    // coins on a tilted orbit: the far half is drawn before the big coin, the near half after
    orbA += dt * .55;
    const okk = landed ? 1 - Math.pow(1 - Math.min(1, (T - born) / 1100), 3) : 1;   // handed over from the way in: the orbit comes in after the coin
    const orbit = front => { if (!opt.orbit) return; for (let i = 0; i < opt.orbit; i++) {
      const a = orbA + i / opt.orbit * Math.PI * 2, dz = Math.sin(a); if ((dz >= 0) !== front) continue;
      const im = bits[i % 3]; if (!im.complete || !im.naturalWidth) continue;
      const k = .62 + .38 * (dz + 1) / 2, rx = S * .6, ry = S * .17, tl = -.32, ox = Math.cos(a) * rx, oy = dz * ry;
      const x = cx + ox * Math.cos(tl) - oy * Math.sin(tl), y = cy + ox * Math.sin(tl) + oy * Math.cos(tl), sz = S * .085 * k * Math.min(1, drop * 1.4) * okk;
      c.globalAlpha = (.45 + .55 * (dz + 1) / 2) * Math.min(1, drop * 2) * okk; c.save(); c.translate(x, y); c.rotate(a * .6);
      c.drawImage(im, -sz / 2, -sz / 2 * im.naturalHeight / im.naturalWidth, sz, sz * im.naturalHeight / im.naturalWidth); c.restore(); c.globalAlpha = 1; } };
    orbit(false);
    if (opt.coin && sheet.complete && sheet.naturalWidth) {
      const bk = 1.70158, e = drop >= 1 ? 1 : 1 + (bk + 1) * Math.pow(drop - 1, 3) + bk * Math.pow(drop - 1, 2);   // drops in with a little bounce
      const f = Math.floor(phase) % FR, sz = S * .64 * opt.coin * Math.max(0, e), dy = (1 - Math.min(1, drop * 1.3)) * -S * .35;
      c.imageSmoothingQuality = 'high'; c.globalAlpha = Math.min(1, drop * 2.5);
      if (sz > 1) c.drawImage(sheet, (f % COLS) * CELL, Math.floor(f / COLS) * CELL, CELL, CELL, cx - sz / 2, cy - sz / 2 + dy, sz, sz);
      c.globalAlpha = 1;
    }
    orbit(true);
    // payout burst
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.t += dt; if (p.t > p.life) { parts.splice(i, 1); continue; }
      p.x += p.vx * dt * S * .9; p.y += p.vy * dt * S * .9; p.vy += dt * 1.1; p.r += p.vr * dt;
      const a = 1 - Math.max(0, (p.t - p.life * .6) / (p.life * .4));
      c.save(); c.globalAlpha = a; c.translate(cx + p.x, cy + p.y); c.rotate(p.r);
      if (p.img && p.img.complete && p.img.naturalWidth) { const s = S * p.s * 1.6; c.drawImage(p.img, -s / 2, -s / 2 * p.img.naturalHeight / p.img.naturalWidth, s, s * p.img.naturalHeight / p.img.naturalWidth); }
      else { const s = Math.max(2, px * 1.2); c.fillStyle = Math.random() < .5 ? '#f6c453' : '#ffe39a'; c.fillRect(-s / 2, -s / 2, s, s); }
      c.restore();
    }
  }
  requestAnimationFrame(draw);
  return { burst, restart(handed) { born = 0; landed = !!handed; phase = 0; speed = 1; } };
}
