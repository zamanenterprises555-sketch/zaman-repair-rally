// v4.2: super admin + sub-admins + verify queue (one answer at a time, its clock starts when shown). Emulator only.
const H = require('./_h');
const ok = H.ok;
const mask = p => p.evaluate(() => { document.querySelectorAll('.bigpin').forEach(e => { e.textContent = '••••••'; }); const k = document.querySelector('#adK'); if (k) k.value = ''; }); // no PIN in screenshots
(async () => {
  await H.resetDb();
  const b = await H.browser();
  const A = await H.phone(b, { admin: true }), S = await H.phone(b), R = await H.phone(b), T = await H.phone(b);
  // ---- super admin: admins screen
  await A.goto(H.BASE); await A.waitForTimeout(1500);
  await A.click('[data-act=editor]'); await A.waitForSelector('.tiles');
  ok(/സൂപ്പർ അഡ്മിൻ/.test(await A.textContent('#editor h2')) && !!(await A.$('[data-act=view][data-v=admins]')), 'super admin menu has «🛡️ അഡ്മിൻമാർ»');
  await H.shot(A, 'v42-01-super-admin-menu.png', true);
  await A.click('[data-act=view][data-v=admins]'); await A.waitForSelector('#adN');
  await A.fill('#adN', 'ഫൈസൽ'); await A.fill('#adP', '9847033333');
  const pin = await A.inputValue('#adK'); ok(/^\d{6}$/.test(pin), 'a 6-digit PIN is suggested');
  await A.click('[data-act=adAdd]'); await A.waitForSelector('.pinshow');
  ok((await A.textContent('.pinshow .bigpin')).trim() === pin, 'the new admin PIN is shown once');
  const AH = H.hash(H.TEST_PIN); const ad = (await H.rest('GET', 'rallyAd/' + AH, undefined, true)).v || {};
  ok(ad['9847033333'] && /^[0-9a-f]{64}$/.test(ad['9847033333'].ah) && !JSON.stringify(ad).includes(pin), 'stored as a hash only (no PIN in Firebase)');
  ok(!!(await H.rest('GET', 'rallyMk/' + AH + '/9847033333', undefined, true)).v, 'the same phone + PIN is also a question maker (needs approval)');
  await mask(A); await H.shot(A, 'v42-02-admin-added-pin-once.png', true);
  await A.click('[data-act=adPinHide]'); await A.waitForTimeout(300); await mask(A);
  ok((await A.$$('.adrow')).length === 1 && !!(await A.$('[data-act=adPin]')) && !!(await A.$('[data-act=adDel]')), 'admins list: 🔑 പുതിയ PIN + ❌ ഒഴിവാക്കുക');
  await H.shot(A, 'v42-03-admins-screen.png', true);
  // set 4 for his questions (makers screen shows the 🛡️ tag)
  await A.click('[data-act=view][data-v=editor]'); await A.waitForSelector('.tiles'); await A.click('[data-act=view][data-v=makers]'); await A.waitForSelector('.mksel');
  ok(/🛡️ ഫൈസൽ/.test(await A.textContent('#editor')), 'makers list tags the admin 🛡️');
  // ---- sub-admin logs in with phone + own PIN
  await S.goto(H.BASE); await S.waitForTimeout(1200); await S.click('[data-act=editor]'); await S.waitForSelector('#mkPh');
  await S.fill('#mkPh', '9847033333'); await S.fill('#mkPin', '000000'); await S.click('[data-act=mkLogin]'); await S.waitForTimeout(1500);
  ok(!(await S.evaluate(() => localStorage.getItem('zrr_sa'))), 'wrong PIN: no login');
  await S.fill('#mkPin', pin); await S.click('[data-act=mkLogin]'); await S.waitForSelector('[data-act=saLogout]', { timeout: 8000 });
  ok(!!(await S.evaluate(() => localStorage.getItem('zrr_sa'))) && !!(await S.evaluate(() => localStorage.getItem('zrr_mk'))), 'sub-admin logged in (also as question maker)');
  ok(!(await S.$('[data-v=approve]')) && !(await S.$('[data-v=makers]')) && !(await S.$('[data-v=admins]')), 'sub-admin: no approve / makers / admins');
  await H.shot(S, 'v42-04-sub-admin-menu.png', true);
  await S.evaluate(() => ZRR.dispatch && 0); await S.goto(H.BASE + '#'); await S.waitForTimeout(800);
  // views a sub-admin may not open fall back to the menu
  // ---- sub-admin runs a room
  await S.click('[data-act=home]').catch(() => {}); await S.waitForSelector('#nameIn'); await S.fill('#nameIn', 'ഫൈസൽ'); await S.fill('#phoneIn', '');
  await S.click('[data-act=create]'); await S.waitForSelector('.code', { timeout: 10000 });
  const code = (await S.textContent('.code')).trim();
  const room0 = (await H.rest('GET', 'rallyRooms/' + code)).v; const sme = await S.evaluate(() => ZRR.S.me);
  ok(room0.adm === sme && room0.vq === 1 && !room0.sa, 'sub-admin created the room: he is its admin, verify queue on');
  const join = async (pg, name, ph) => { await pg.goto(H.BASE + '?room=' + code); await pg.waitForTimeout(600); await pg.fill('#nameIn', name); await pg.fill('#phoneIn', ph); await pg.click('[data-act=join]'); await pg.waitForSelector('.code'); };
  await join(R, 'റമീസ്', '9847011111'); await join(T, 'സലീം', '9847022222');
  const rid = await R.evaluate(() => ZRR.S.me), tid = await T.evaluate(() => ZRR.S.me);
  await S.waitForTimeout(800); await S.click('[data-act=start]');
  let s = await H.until(R, s => s.phase === 'q', 15000); ok(s.phase === 'q', 'sub-admin started the race');
  await R.waitForSelector('[data-act=ans]'); await R.waitForTimeout(6000);
  await R.click(`[data-act=ans][data-i="${await H.correct(R)}"]`); await T.waitForTimeout(800);
  await T.click(`[data-act=ans][data-i="${await H.correct(T)}"]`);
  await H.until(S, s => s.q.length === 2, 8000); await S.waitForTimeout(1500);
  const g1 = (await H.rest('GET', 'rallyRooms/' + code + '/g/ans')).v;
  ok(typeof g1[rid].sh === 'number' && g1[tid].sh === undefined, 'only the first answer is shown (sh); the second waits without a clock');
  ok((await S.$$('#adm .nextp[data-id]')).length === 1 && (await S.getAttribute('#adm .nextp[data-id]', 'data-id')) === rid && (await S.$$('#adm .vwin')).length === 1, 'admin screen: ONE answer + its countdown');
  await H.shot(S, 'v42-05-verify-queue-one-answer.png', true);
  await S.click(`[data-act=mark][data-id="${rid}"][data-v="1"]`); await S.waitForTimeout(1000);
  let c = (await H.rest('GET', 'rallyRooms/' + code + '/g/cars/' + rid)).v; ok(c.mk === 5, 'sub-admin ശരി: 5 marks (1st by answer order)');
  const g2 = (await H.rest('GET', 'rallyRooms/' + code + '/g/ans')).v; ok(typeof g2[tid].sh === 'number' && g2[tid].sh > g1[rid].sh, 'next answer appears now with its own clock');
  ok((await S.getAttribute('#adm .nextp[data-id]', 'data-id')) === tid, 'admin screen now shows the second answer');
  await H.shot(S, 'v42-06-verify-queue-next-answer.png', true);
  // ---- super admin removes the sub-admin: his PIN stops at once
  await A.click('[data-act=view][data-v=editor]'); await A.waitForSelector('.tiles'); await A.click('[data-act=view][data-v=admins]'); await A.waitForSelector('[data-act=adDel]');
  A.once('dialog', d => d.accept()); await A.click('[data-act=adDel]'); await A.waitForTimeout(1500);
  ok(!(await H.rest('GET', 'rallyAd/' + AH, undefined, true)).v, 'removed from the admin list');
  const denied = await S.evaluate(id => { const u = {}; u['rallyRooms/' + ZRR.S.code + '/g/ans/' + id + '/x'] = 1; return firebase.database().ref().update({ ['rallySProof/m' + ZRR.S.code]: { k: JSON.parse(localStorage.getItem('zrr_sa') || '{"ah":"' + '0'.repeat(64) + '"}').ah, p: '9847033333', d: ZRR.S.me, t: firebase.database.ServerValue.TIMESTAMP } }).then(() => 'w', () => 'denied'); }, tid);
  ok(denied === 'denied', 'removed admin: his proof is refused by the rules');
  await S.waitForTimeout(1500);
  ok(!(await S.evaluate(() => localStorage.getItem('zrr_sa'))), 'removed admin phone is logged out by itself');
  c = (await H.rest('GET', 'rallyRooms/' + code + '/g/cars/' + tid)).v; ok(!c.mk, 'no marks given after removal');
  // ---- super PIN change: the old PIN stops everywhere
  const B = await H.phone(b, { admin: true }); // another phone that knows the OLD super PIN
  await A.click('[data-act=view][data-v=editor]'); await A.waitForSelector('#superPin');
  await A.click('#superPin summary'); await A.fill('#pinCh1', 'emu-new-pin-456'); await A.fill('#pinCh2', 'emu-new-pin-456');
  await H.shot(A, 'v42-07-change-super-pin.png', true);
  await A.click('[data-act=admChange]'); await A.waitForTimeout(1500);
  ok((await H.rest('GET', 'rallyAdmin/h', undefined, true)).v === H.hash('emu-new-pin-456'), 'super PIN changed (hash only)');
  await B.goto(H.BASE); await B.waitForTimeout(3000);
  ok(!(await B.evaluate(() => localStorage.getItem('zrr_adm'))), 'a phone with the old super PIN is locked out on open');
  ok((await H.rest('PUT', 'rallyProof/u9', { k: AH, t: { '.sv': 'timestamp' } })).ok === false, 'old super PIN refused by the rules');
  ok(!!(await A.$('.tiles')), 'super admin keeps working with the new PIN');
  const errs = [].concat(A.errs, S.errs, R.errs, T.errs, B.errs); ok(errs.length === 0, 'no page errors ' + JSON.stringify(errs));
  await b.close(); H.done();
})();
