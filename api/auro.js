// AURO API. No keys in the code; anything secret lives in Vercel's environment settings.
//   GET  /api/config        public settings: whether launches are open, $AURO's address and X once they exist
//   GET  /api/clock         server time, so every countdown agrees on :00 UTC
//   GET  /api/sol           SOL in USD, from Jupiter
//   GET  /api/coins         every coin launched on AURO (the registry)
//   GET  /api/coin?m=       one coin with its payslips and the wallets marked at launch
//   GET  /api/check?t=&n=&h= the anti-vamp check: ticker, name and picture against AURO and pump.fun
//   GET  /api/pay?w=        what a wallet can claim
//   POST /api/launch, /api/send, /api/claim   open once the payout engine is switched on (AURO_OPEN=1)
let blob = null; try { blob = require('@vercel/blob'); } catch { /* not installed locally */ }
const TOKEN = process.env.BLOB_READ_WRITE_TOKEN;
const OPEN = process.env.AURO_OPEN === '1' && !!process.env.RPC_URL && !!TOKEN;

const out = (res, code, body, cache) => { res.statusCode = code; res.setHeader('content-type', 'application/json; charset=utf-8'); res.setHeader('cache-control', cache || 'no-store'); res.end(JSON.stringify(body)); };
async function get(url, ms = 4000, headers = {}) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(url, { signal: ctl.signal, headers: Object.assign({ accept: 'application/json', 'user-agent': 'Mozilla/5.0 (AURO)' }, headers) }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}

// ---------- the registry ----------
let reg = { at: 0, coins: [] };
async function registry() {
  if (!blob || !TOKEN) return [];
  if (Date.now() - reg.at < 30000) return reg.coins;
  const { blobs } = await blob.list({ prefix: 'auro/coins/', limit: 1000, token: TOKEN });
  const coins = (await Promise.all(blobs.map(b => get(b.url, 4000).catch(() => null)))).filter(Boolean);
  reg = { at: Date.now(), coins }; return coins;
}

// ---------- anti-vamp ----------
const FOLD = { 0: 'O', 1: 'I', 3: 'E', 4: 'A', 5: 'S', 7: 'T', 8: 'B' };
const foldT = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/[0134578]/g, c => FOLD[c]);
const foldN = s => foldT(String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, ''));
const ham = (a, b) => { try { let x = BigInt('0x' + a) ^ BigInt('0x' + b), n = 0; while (x) { n += Number(x & 1n); x >>= 1n; } return n; } catch { return 99; } };
async function pumpMoving(t) {                                          // coins on pump.fun with this ticker that are actually trading
  const q = encodeURIComponent(t);
  const urls = [`https://frontend-api-v3.pump.fun/coins/search?offset=0&limit=50&sort=market_cap&order=DESC&includeNsfw=false&searchTerm=${q}`,
    `https://frontend-api-v3.pump.fun/coins?offset=0&limit=50&sort=market_cap&order=DESC&includeNsfw=false&searchTerm=${q}`];
  for (const u of urls) {
    try { const j = await get(u, 3500, { origin: 'https://pump.fun', referer: 'https://pump.fun/' }); const list = Array.isArray(j) ? j : (j && (j.coins || j.data)) || []; return list; } catch { /* try the next */ }
  }
  return null;
}
async function check(q) {
  const t = foldT(q.t), n = foldN(q.n), h = /^[0-9a-f]{16}$/.test(q.h || '') ? q.h : null;
  if (!t && !n && !h) return { ok: false, error: 'Give a ticker, a name or a picture.' };
  if (q.t && !/^[A-Za-z0-9]{1,10}$/.test(q.t)) return { ok: false, error: 'Tickers are 1 to 10 letters or digits.' };
  const checked = [];
  let coins = []; try { coins = await registry(); checked.push('AURO'); } catch { /* registry offline */ }
  for (const k of coins) {
    if (t && foldT(k.ticker) === t) return { ok: true, match: { ticker: k.ticker, name: k.name, where: 'auro', by: 'ticker', mint: k.mint }, checked };
    if (n && n.length > 2 && foldN(k.name) === n) return { ok: true, match: { ticker: k.ticker, name: k.name, where: 'auro', by: 'name', mint: k.mint }, checked };
    if (h && k.hash && ham(h, k.hash) <= 6) return { ok: true, match: { ticker: k.ticker, name: k.name, where: 'auro', by: 'picture', mint: k.mint }, checked };
  }
  if (t) {
    const list = await pumpMoving(q.t);
    if (list) {
      checked.push('pump.fun');
      const hit = list.find(c => foldT(c.symbol) === t && (+c.usd_market_cap >= 15000 || c.complete));
      if (hit) return { ok: true, match: { ticker: String(hit.symbol).trim().toUpperCase(), name: String(hit.name || '').trim(), where: 'pump', by: 'ticker', mint: hit.mint }, checked };
    }
  }
  if (!checked.length) return { ok: false, error: 'Neither AURO nor pump.fun answered.' };
  return { ok: true, match: null, checked };
}

// ---------- prices ----------
let solC = { at: 0, p: null };
async function sol() {
  if (Date.now() - solC.at < 30000 && solC.p) return { ok: true, price: solC.p, source: 'jupiter' };
  const id = 'So11111111111111111111111111111111111111112';
  const j = await get('https://lite-api.jup.ag/price/v3?ids=' + id, 4000);
  const p = j && j[id] && +j[id].usdPrice; if (!(p > 0)) throw new Error('No SOL price from Jupiter.');
  solC = { at: Date.now(), p }; return { ok: true, price: p, source: 'jupiter' };
}

const isAddr = s => typeof s === 'string' && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s);
const OPS = {
  async config() { return [200, { ok: true, open: OPEN, ca: process.env.AURO_CA || null, x: process.env.AURO_X || null, split: { holders: 70, dev: 20, auro: 10 } }, 's-maxage=60'] ; },
  async clock() { return [200, { ok: true, now: Date.now() }]; },
  async sol() { return [200, await sol(), 's-maxage=30, stale-while-revalidate=120']; },
  async coins() { const coins = await registry(); return [200, { ok: true, coins: coins.map(({ hash, ...k }) => k), paid: coins.reduce((a, k) => a + (+k.paid || 0), 0), source: TOKEN ? 'registry' : 'none' }, 's-maxage=20, stale-while-revalidate=60']; },
  async coin(q) { if (!isAddr(q.m)) return [400, { ok: false, error: 'That is not a coin address.' }]; const k = (await registry()).find(c => c.mint === q.m) || null; if (k) delete k.hash; return [200, { ok: true, coin: k, slips: (k && k.slips) || [], marked: (k && k.marked) || [] }, 's-maxage=20']; },
  async check(q) { const r = await check(q); return [r.ok ? 200 : 400, r, 's-maxage=15']; },
  async slips() { const coins = await registry(); const all = []; coins.forEach(k => (k.slips || []).forEach(x => all.push(Object.assign({ ticker: k.ticker, mint: k.mint }, x)))); all.sort((a, b) => String(b.hour).localeCompare(String(a.hour))); return [200, { ok: true, slips: all.slice(0, 50) }, 's-maxage=30']; },
  async pay(q) { if (!isAddr(q.w)) return [400, { ok: false, error: 'That is not a wallet address.' }]; return [200, { ok: true, claimable: 0, coins: [], engine: OPEN }]; },
  async launch() { return [OPEN ? 501 : 403, { ok: false, error: OPEN ? 'The launch builder is switching on. Try again shortly.' : 'AURO isn\'t taking launches yet.' }]; },
  async send() { return [403, { ok: false, error: 'AURO isn\'t taking launches yet.' }]; },
  async claim() { return [OPEN ? 501 : 403, { ok: false, error: 'Payouts start with the first coin\'s first full hour.' }]; },
};

module.exports = async (req, res) => {
  const u = new URL(req.url, 'http://x'), op = (u.searchParams.get('__p') || '').split('/')[0];
  const q = Object.fromEntries(u.searchParams); delete q.__p;
  const fn = OPS[op]; if (!fn) return out(res, 404, { ok: false, error: 'No such call.' });
  try { const [code, body, cache] = await fn(q, req); out(res, code, body, cache); }
  catch (e) { out(res, 502, { ok: false, error: String((e && e.message) || e).slice(0, 160) }); }
};
