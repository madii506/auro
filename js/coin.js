// One coin: its pot this hour, what it has paid, its dev, its holders and its payslips.
import { $, esc, short, copy, isAddr } from './util.js';
import { boot, api } from './core.js';
boot();
const box = $('#coinP'), m = new URLSearchParams(location.search).get('m');
const sol = x => x == null ? '—' : (+x).toFixed(x >= 100 ? 0 : x >= 1 ? 2 : 3);
const none = (h, p) => { box.innerHTML = `<div class="nocoin"><img src="/img/coin0.webp" alt=""><h2>${h}</h2><p>${p}</p><div class="ctas" style="opacity:1;animation:none;justify-content:center"><a class="btn au lg" href="/app">Every coin on AURO <span>→</span></a><a class="btn ghost lg" href="/launch">Launch one</a></div></div>`; };
if (!isAddr(m || '')) none('No coin picked.', 'Open a coin from the app to see its pot, its holders and every hour it has paid.');
else api('coin', { m }).then(j => {
  if (!j || !j.ok) return none('Coin offline.', 'This coin could not be read right now. ' + esc((j && j.error) || ''));
  const k = j.coin; if (!k) return none('Not on AURO.', `${esc(short(m, 6))} wasn't launched on AURO, so it has no hourly pot here.`);
  document.title = 'AURO · $' + k.ticker;
  const dev = k.devHolds == null ? '—' : k.devHolds >= .999 ? 'On payroll' : k.devHolds > 0 ? Math.round(k.devHolds * 100) + '% held' : 'Sold';
  box.innerHTML = `
    <div class="chead"><img src="${esc(k.image || '/img/coin0.webp')}" alt="" onerror="this.src='/img/coin0.webp'"><div><h1>$${esc(k.ticker)}</h1><p class="cname">${esc(k.name)}</p></div>
      <div class="cact"><button class="ca" type="button" id="cCopy">${esc(short(k.mint, 5))} · copy</button><a class="ca" href="https://pump.fun/coin/${encodeURIComponent(k.mint)}" target="_blank" rel="noopener">pump.fun ↗</a>${k.vault ? `<a class="ca" href="https://solscan.io/account/${encodeURIComponent(k.vault)}" target="_blank" rel="noopener">Vault ↗</a>` : ''}</div></div>
    <div class="cstats"><div class="card"><span>This hour's pot</span><b class="au">${sol(k.pot)} SOL</b></div><div class="card"><span>Paid out</span><b>${sol(k.paid)} SOL</b></div><div class="card"><span>Holders paid</span><b>${k.holdersPaid ?? '—'}</b></div><div class="card"><span>Dev</span><b>${esc(dev)}</b></div></div>
    <div class="card"><h3 style="font:400 32px/1 var(--disp);margin-bottom:16px">Payslips</h3>${(j.slips || []).length ? `<table class="tbl"><thead><tr><th>Hour (UTC)</th><th class="num">Pot</th><th class="num">Holders</th><th class="num">Dev</th><th class="num">$AURO</th></tr></thead><tbody>${j.slips.map(s => `<tr><td>${esc(s.hour)}</td><td class="num">${sol(s.pot)}</td><td class="num">${sol(s.holders)}</td><td class="num">${sol(s.dev)}</td><td class="num">${s.sig ? `<a href="https://solscan.io/tx/${encodeURIComponent(s.sig)}" target="_blank" rel="noopener">${sol(s.auro)} ↗</a>` : sol(s.auro)}</td></tr>`).join('')}</tbody></table>` : '<p class="paysub">No payslips yet. The first one is written at the end of this coin\'s first full hour.</p>'}</div>
    ${(j.marked || []).length ? `<div class="card"><h3 style="font:400 32px/1 var(--disp);margin-bottom:16px">Marked at launch</h3><table class="tbl"><thead><tr><th>Wallet</th><th>Why</th></tr></thead><tbody>${j.marked.map(w => `<tr><td><code>${esc(short(w.wallet, 6))}</code></td><td>${esc(w.why)}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
  $('#cCopy').onclick = () => copy(k.mint, 'Contract address copied');
});
