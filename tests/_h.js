// shared helpers for the Playwright tests (390x844 phone). Run against the local server + Firebase emulator (EMU=1).
const { chromium } = require('playwright'); const crypto = require('crypto');
const BASE = process.env.BASE || 'http://127.0.0.1:8766/';
const SH = process.env.SH || __dirname + '/../shots/v4/'; const EMU = process.env.EMU !== '0';
const DB = 'http://127.0.0.1:9000', NS = '?ns=zaman-6587f-default-rtdb';
const TEST_PIN = 'test-pin-123'; // emulator only, never the real admin PIN
const hash = pin => crypto.createHash('sha256').update('zrr-admin-v3|' + pin).digest('hex');
const mhash = (ph, pin) => crypto.createHash('sha256').update('zrr-maker-v4|' + ph + '|' + pin).digest('hex');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const rest = async (method, path, body, owner) => { const r = await fetch(DB + '/' + path + '.json' + NS, { method, headers: owner ? { Authorization: 'Bearer owner' } : {}, body: body === undefined ? undefined : JSON.stringify(body) }); return { ok: r.ok, v: await r.json().catch(() => null) }; };
async function browser() { return chromium.launch({ executablePath: process.env.PWX, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] }); }
async function phone(b, opt = {}) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: opt.dsf || 2, isMobile: true, hasTouch: true });
  await c.addInitScript(([e, adm]) => { if (e) localStorage.setItem('zrr_emu', JSON.stringify({ h: '127.0.0.1', p: 9000 })); localStorage.setItem('zrr_voice', 'false'); if (adm) localStorage.setItem('zrr_adm', JSON.stringify(adm)); }, [EMU, opt.admin ? hash(TEST_PIN) : null]);
  const p = await c.newPage(); p.errs = [];
  p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|net::|fonts|permission_denied|PERMISSION_DENIED/i.test(m.text())) p.errs.push(m.text()); });
  return p;
}
const st = p => p.evaluate(() => { const r = ZRR.S.room; if (!r) return null; const g = r.g || {}; const me = ZRR.S.me; return { status: r.status, phase: g.phase, r: g.r, seq: g.seq, car: g.cars && g.cars[me], res: g.res && g.res[me], n: g.order && g.order.length, role: r.players[me] && r.players[me].role, q: ZRR.E.queue(r),  adm: r.adm, me, code: ZRR.S.code, locked: ZRR.chatLocked() }; });
const until = async (p, fn, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { const s = await st(p).catch(() => null); if (s && fn(s)) return s; await p.waitForTimeout(150); } return st(p); };
const correct = p => p.evaluate(() => ZRR.E.questionFor(ZRR.S.room, ZRR.S.me, ZRR.qs()).q.a);
const shot = async (p, name, full) => { await p.evaluate(() => { scrollTo(0, 0); const t = document.querySelector('#toast'); if (t) t.hidden = true; }); await p.screenshot({ path: SH + name, fullPage: !!full }); };
const resetDb = async () => { await rest('DELETE', '', undefined, true); await rest('PUT', 'rallyAdmin/h', hash(TEST_PIN), true); };
const done = () => { console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0); };
const hideToast = p => p.evaluate(() => { const t = document.querySelector('#toast'); if (t) t.hidden = true; });
module.exports = { mhash, hideToast, BASE, SH, EMU, rest, hash, TEST_PIN, ok, browser, phone, st, until, correct, shot, resetDb, done };
