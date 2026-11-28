// The app: the next payout, every coin on AURO, and your pay.
import { $, $$, esc, short, toast } from './util.js';
import { boot, api, solPrice, wallet } from './core.js';
import { hourCoin } from './hour.js';
boot();
hourCoin($('#appRing'), { coin: .9, labels: false, glints: false, scale: 1.05 });
solPrice().then(p => { $('#stSol').textContent = p ? '$' + p.toFixed(2) : '—'; });

const sol = x => x == null ? '—' : (+x).toFixed(x >= 100 ? 0 : x >= 1 ? 2 : 3);
let coins = [], sortBy = 'paid', q = '';
function card(k) {
  const dev = k.devHolds == null ? '—' : k.devHolds >= .999 ? 'On payroll' : k.devHolds > 0 ? 'Holding ' + Math.round(k.devHolds * 100) + '%' : 'Sold';
  return `<a class="coincard" href="/coin?m=${encodeURIComponent(k.mint)}"><div class="cc-top"><img src="${esc(k.image || '/img/coin0.webp')}" alt="" loading="lazy" onerror="this.src='/img/coin0.webp'"><div><b>$${esc(k.ticker)}</b><span>${esc(k.name)}</span></div></div><div class="cc-row"><span>This hour's pot</span><b class="au">${sol(k.pot)} SOL</b></div><div class="cc-row"><span>Paid out</span><b>${sol(k.paid)} SOL</b></div><div class="cc-row"><span>Dev</span><b>${esc(dev)}</b></div></a>`;
}
function draw() {
  const b = $('#aBoard'); let list = coins.slice();
  if (q) { const s = q.toLowerCase(); list = list.filter(k => (k.ticker || '').toLowerCase().includes(s) || (k.name || '').toLowerCase().includes(s)); }
  list.sort((a, c) => sortBy === 'new' ? (c.created || 0) - (a.created || 0) : sortBy === 'pot' ? (c.pot || 0) - (a.pot || 0) : (c.paid || 0) - (a.paid || 0));
  if (!coins.length) { b.innerHTML = `<div class="empty"><img src="/img/stack.webp" alt=""><div><h3>No coins yet.</h3><p>Every coin launched on AURO shows up here with its pot for the hour, what it has paid out and whether its dev still holds.</p></div><a class="btn au lg" href="/launch">Launch the first <span>→</span></a></div>`; return; }
  b.innerHTML = list.length ? list.map(card).join('') : `<div class="empty"><div><h3>No match.</h3><p>No coin on AURO matches "${esc(q)}".</p></div></div>`;
}
api('coins').then(j => {
  if (j && j.ok) { coins = j.coins || []; $('#stCoins').textContent = coins.length; $('#stCoinsE').textContent = coins.length === 1 ? 'one coin, paying hourly' : coins.length ? 'paying every hour' : 'the first could be yours'; $('#stPaid').textContent = sol(j.paid || 0); }
  else { $('#stCoinsE').textContent = 'the registry is offline'; }
  draw();
});
$$('.atabs button').forEach(b => b.addEventListener('click', () => { $$('.atabs button').forEach(x => x.classList.toggle('on', x === b)); sortBy = b.dataset.f; draw(); }));
$('#aSearch').addEventListener('input', e => { q = e.target.value.trim(); draw(); });

// your pay
const enc = new TextEncoder();
const b64 = u8 => btoa(String.fromCharCode(...u8));
async function pay(st) {
  const body = $('#payBody');
  if (!st.address) {
    body.innerHTML = `<div class="paybig">0.000</div><p class="paysub">Connect a wallet to see what you can claim from every AURO coin you hold.</p><button class="btn au" type="button" id="payConnect">Connect a wallet</button>`;
    $('#payConnect').onclick = () => wallet.open(); return;
  }
  body.innerHTML = `<div class="paybig">…</div><p class="paysub">Reading your pay for ${esc(short(st.address))}</p>`;
  const j = await api('pay', { w: st.address });
  if (!j || !j.ok) { body.innerHTML = `<div class="paybig">—</div><p class="paysub">Couldn't read your pay right now. ${esc((j && j.error) || '')}</p><button class="btn ghost" type="button" id="payRetry">Try again</button>`; $('#payRetry').onclick = () => pay(st); return; }
  const c = +j.claimable || 0;
  body.innerHTML = `<div class="paybig">${sol(c)}</div><p class="paysub">SOL ready to claim · ${esc(short(st.address))}</p>
    ${(j.coins || []).length ? `<div class="paylist">${j.coins.map(k => `<div><span>$${esc(k.ticker)}</span><b>${sol(k.amount)} SOL</b></div>`).join('')}</div>` : `<p class="paysub" style="margin-top:10px">Nothing to claim yet. Hold an AURO coin through a full hour and your share lands here at :00.</p>`}
    <button class="btn au" type="button" id="payClaim" ${c > 0 ? '' : 'disabled'}>Claim ${sol(c)} SOL</button>`;
  $('#payClaim').onclick = async () => {
    const btn = $('#payClaim'); btn.disabled = true; btn.textContent = 'Sign in your wallet…';
    try {
      const msg = `AURO claim\n${st.address}\n${Date.now()}`;
      const sig = await wallet.signMsg(enc.encode(msg));
      const r = await api('claim', {}, { body: { w: st.address, msg, sig: b64(sig) } });
      if (!r.ok) throw new Error(r.error || 'The claim did not go through.');
      toast('Claimed. ' + sol(r.amount) + ' SOL is on its way.'); pay(st);
    } catch (e) { toast((e && e.message ? e.message : 'Cancelled').slice(0, 90)); btn.disabled = false; btn.textContent = `Claim ${sol(c)} SOL`; }
  };
}
wallet.on(pay);

// the next six payouts, in UTC and your own time
{
  const box = $('#sched'), pad = n => String(n).padStart(2, '0');
  const draw = () => {
    if (!box) return; const t = Date.now(), first = Math.floor(t / 3600000) * 3600000 + 3600000;
    box.innerHTML = Array.from({ length: 6 }, (_, i) => { const d = new Date(first + i * 3600000), left = first + i * 3600000 - t, m = Math.floor(left / 60000);
      return `<div><i>${pad(d.getUTCHours())}:00</i><span>UTC · ${pad(d.getHours())}:${pad(d.getMinutes())} your time</span><b>${i ? 'in ' + (m >= 60 ? Math.floor(m / 60) + 'h ' : '') + (m % 60) + 'm' : 'next'}</b></div>`; }).join('');
  };
  draw(); setInterval(draw, 20000);
}
// the latest payslips across every coin
api('slips').then(j => {
  const b = $('#slBody'); if (!b) return;
  const list = (j && j.ok && j.slips) || [];
  b.innerHTML = list.length
    ? `<table class="tbl"><thead><tr><th>Hour</th><th>Coin</th><th class="num">Pot</th><th class="num">Holders</th><th class="num">Dev</th></tr></thead><tbody>${list.slice(0, 12).map(s => `<tr><td>${esc(s.hour)}</td><td>$${esc(s.ticker)}</td><td class="num">${sol(s.pot)}</td><td class="num">${sol(s.holders)}</td><td class="num">${sol(s.dev)}</td></tr>`).join('')}</tbody></table>`
    : `<p class="paysub">No payslips yet. The first is written at :00 after the first coin's first full hour, and every one after it lands here.</p>`;
});
// coins you launched
wallet.on(st => {
  const b = $('#mineBody'); if (!b) return;
  if (!st.address) { b.innerHTML = `<p class="paysub" style="margin-top:10px">Connect to see the coins you launched and whether you're on payroll.</p>`; return; }
  const mine = coins.filter(k => k.dev === st.address);
  b.innerHTML = mine.length ? `<div class="minel">${mine.map(k => `<a href="/coin?m=${encodeURIComponent(k.mint)}"><span>$${esc(k.ticker)}</span><b>${k.devHolds >= .999 ? 'On payroll' : k.devHolds > 0 ? Math.round(k.devHolds * 100) + '% pay' : 'Off payroll'}</b></a>`).join('')}</div>`
    : `<p class="paysub" style="margin-top:10px">You haven't launched on AURO yet.</p><a class="btn ghost" href="/launch">Launch your first <span>→</span></a>`;
});
