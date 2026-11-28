// Launch: the form, a live preview of the coin, the anti-vamp check as you type, and the block-0 launch.
import { $, $$, esc, toast, reduced } from './util.js';
import { boot, api, wallet } from './core.js';
boot();

const F = { name: $('#lName'), tick: $('#lTick'), desc: $('#lDesc'), x: $('#lX'), web: $('#lWeb'), buy: $('#lBuy'), img: $('#lImg') };
const prev = $('#lPrev'), pctx = prev.getContext('2d'), go = $('#lGo'), note = $('#lNote');
let picture = null, hash = null, verdict = null, cfg = { open: false };
api('config').then(j => { if (j && j.ok) cfg = j; label(); });

// ---------- the picture: redrawn here (nothing hidden rides along), plus a shape hash for the copy check ----------
function drawPreview() {
  pctx.fillStyle = '#211e16'; pctx.fillRect(0, 0, 256, 256);
  if (!picture) { pctx.fillStyle = 'rgba(244,236,218,.25)'; pctx.font = '96px Jersey'; pctx.textAlign = 'center'; pctx.textBaseline = 'middle'; pctx.fillText('+', 128, 136); return; }
  const s = Math.max(256 / picture.width, 256 / picture.height), w = picture.width * s, h = picture.height * s;
  pctx.drawImage(picture, (256 - w) / 2, (256 - h) / 2, w, h);
}
function dhash() {                                                     // 9x8 greyscale, one bit per left/right step
  const c = document.createElement('canvas'); c.width = 9; c.height = 8; const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(prev, 0, 0, 9, 8); const d = x.getImageData(0, 0, 9, 8).data; let bits = '';
  for (let y = 0; y < 8; y++) for (let i = 0; i < 8; i++) { const a = (y * 9 + i) * 4, b = a + 4; bits += (d[a] * .3 + d[a + 1] * .59 + d[a + 2] * .11) > (d[b] * .3 + d[b + 1] * .59 + d[b + 2] * .11) ? '1' : '0'; }
  return BigInt('0b' + bits).toString(16).padStart(16, '0');
}
function take(file) {
  if (!file || !/^image\//.test(file.type)) return toast('Pick a PNG, JPG, WebP or GIF.');
  if (file.size > 8e6) return toast('That picture is over 8 MB.');
  const url = URL.createObjectURL(file), im = new Image();
  im.onload = () => { picture = im; drawPreview(); hash = dhash(); URL.revokeObjectURL(url); check(); };
  im.onerror = () => toast('That file did not open as a picture.'); im.src = url;
}
const drop = $('#drop');
F.img.addEventListener('change', () => take(F.img.files[0]));
['dragenter', 'dragover'].forEach(e => drop.addEventListener(e, ev => { ev.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach(e => drop.addEventListener(e, ev => { ev.preventDefault(); drop.classList.remove('over'); }));
drop.addEventListener('drop', ev => take(ev.dataTransfer.files[0]));
drawPreview();

// ---------- the coin preview: your picture struck into the gold coin ----------
const sheet = new Image(); sheet.src = '/img/spin.webp';
const pc = $('#pressCv');
function press(t) {
  if (!reduced) requestAnimationFrame(press);
  const r = pc.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
  if (pc.width !== Math.round(r.width * d)) { pc.width = Math.round(r.width * d); pc.height = Math.round(r.height * d); }
  const c = pc.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); const w = r.width, h = r.height; c.clearRect(0, 0, w, h);
  const sz = Math.min(w, h) * .62, cx = w / 2, cy = h * .44 + Math.sin((t || 0) / 700) * 5;
  if (sheet.complete && sheet.naturalWidth) c.drawImage(sheet, 0, 0, 300, 300, cx - sz / 2, cy - sz / 2, sz, sz);
  if (picture) {                                                       // the picture, pixelated, inside the coin's face
    const fr = sz * .3, px = 28, tmp = press.tmp || (press.tmp = document.createElement('canvas')); tmp.width = tmp.height = px;
    tmp.getContext('2d').drawImage(prev, 0, 0, px, px);
    c.save(); c.beginPath(); c.arc(cx, cy, fr, 0, Math.PI * 2); c.clip(); c.imageSmoothingEnabled = false; c.drawImage(tmp, cx - fr, cy - fr, fr * 2, fr * 2); c.restore();
    c.strokeStyle = '#8a5a14'; c.lineWidth = Math.max(2, sz * .02); c.beginPath(); c.arc(cx, cy, fr, 0, Math.PI * 2); c.stroke();
  }
  const tk = (F.tick.value || 'TICKER').toUpperCase();
  c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.font = `${Math.round(h * .12)}px Jersey, sans-serif`;
  c.fillStyle = '#8a5a14'; c.fillText('$' + tk, cx, h * .9 + 4); c.fillStyle = '#f6c453'; c.fillText('$' + tk, cx, h * .9);
}
requestAnimationFrame(press);

// ---------- the copy check, as you type ----------
let tmr = 0, seq = 0;
async function check() {
  const t = F.tick.value.trim(), n = F.name.value.trim(), st = $('#pState'), out = $('#lVamp');
  if (!t && !n && !hash) { st.textContent = 'Not checked yet'; st.className = 'pst tag ghost'; out.innerHTML = ''; verdict = null; label(); return; }
  const my = ++seq; st.textContent = 'Checking'; st.className = 'pst tag ghost';
  const j = await api('check', { t, n, h: hash });
  if (my !== seq) return;
  if (!j || !j.ok) { verdict = null; st.textContent = 'Check offline'; out.innerHTML = `<div class="vr bad"><b>OFFLINE</b><div>The copy check couldn't run. ${esc((j && j.error) || '')}</div></div>`; label(); return; }
  verdict = j.match ? 'vamp' : 'free';
  st.textContent = j.match ? 'Copy · refused' : 'Original'; st.className = 'pst tag ' + (j.match ? 'red' : 'au');
  out.innerHTML = j.match
    ? `<div class="vr bad"><b>VAMP</b><div>This reads as $${esc(j.match.ticker)}${j.match.name ? ' (' + esc(j.match.name) + ')' : ''}, already ${j.match.where === 'auro' ? 'on AURO' : 'moving on pump.fun'}${j.match.by ? ', by its ' + esc(j.match.by) : ''}. Change it to launch.<small>Checked: ${esc((j.checked || []).join(', '))}</small></div></div>`
    : `<div class="vr good"><b>ORIGINAL</b><div>No coin on ${esc((j.checked || ['AURO']).join(' or '))} matches it.<small>Ticker, name${hash ? ' and picture' : ''} checked.</small></div></div>`;
  label();
}
const later = () => { clearTimeout(tmr); tmr = setTimeout(check, 450); };
F.tick.addEventListener('input', () => { F.tick.value = F.tick.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); $('#txTick').textContent = '$' + (F.tick.value || 'TICKER'); later(); });
F.name.addEventListener('input', later);

// ---------- the buy ----------
const buyVal = () => { const v = parseFloat(String(F.buy.value).replace(',', '.')); return isFinite(v) && v > 0 ? v : 0; };
const syncBuy = () => { $('#txBuy').textContent = (buyVal() || 0) + ' SOL'; $$('#lChips button').forEach(b => b.classList.toggle('on', +b.dataset.b === buyVal())); };
$$('#lChips button').forEach(b => b.addEventListener('click', () => { F.buy.value = b.dataset.b; syncBuy(); }));
F.buy.addEventListener('input', syncBuy); syncBuy();

// ---------- the button ----------
function label() {
  const t = F.tick.value.trim();
  if (!wallet.address) { go.textContent = 'Connect a wallet'; go.disabled = false; return; }
  go.textContent = verdict === 'vamp' ? 'Copies can\'t launch' : `Launch ${t ? '$' + t : 'your coin'} at block 0`;
  go.disabled = verdict === 'vamp';
}
wallet.on(label);
const say = (m, bad) => { note.textContent = m; note.classList.toggle('bad', !!bad); };
$('#lForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (!wallet.address) return wallet.open();
  const name = F.name.value.trim(), ticker = F.tick.value.trim(), buy = buyVal();
  if (!picture) return say('Add a picture first.', true);
  if (!name) return F.name.focus(), say('Give your coin a name.', true);
  if (!ticker) return F.tick.focus(), say('Give your coin a ticker.', true);
  if (!(buy >= .01 && buy <= 50)) return F.buy.focus(), say('Your block-0 buy is between 0.01 and 50 SOL.', true);
  if (verdict === 'vamp') return say('That coin reads as a copy. Change the ticker, name or picture.', true);
  if (!cfg.open) return say('AURO isn\'t taking launches yet. Everything above is checked and ready for the day it opens.', false);
  go.disabled = true; say('Building your launch…');
  try {
    const j = await api('launch', {}, { body: { wallet: wallet.address, name, ticker, desc: F.desc.value.trim(), x: F.x.value.trim(), web: F.web.value.trim(), buy, hash, image: prev.toDataURL('image/png') }, timeout: 40000 });
    if (!j.ok) throw new Error(j.error || 'The launch could not be built.');
    say('Sign in your wallet. It shows the coin and your buy before you approve.');
    const bin = Uint8Array.from(atob(j.tx), ch => ch.charCodeAt(0));
    const signed = await wallet.signTx(bin);
    say('Sending…');
    const s = await api('send', {}, { body: { id: j.id, tx: btoa(String.fromCharCode(...signed)) }, timeout: 60000 });
    if (!s.ok) throw new Error(s.error || 'The launch did not land.');
    say('Launched at block 0. Opening your coin…'); location.href = '/coin?m=' + encodeURIComponent(j.mint);
  } catch (err) { say((err && err.message ? err.message : 'Cancelled. Nothing was sent.').slice(0, 160), true); go.disabled = false; label(); }
});
