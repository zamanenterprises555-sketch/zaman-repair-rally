// Multiplayer v4 against the Firebase emulator: question makers (own phone + PIN, own set), admin approval,
// 30-per-set slots + old questions migrated, one score (marks = steps), verify window countdown + automatic pit,
// no finish line (🏆 places in press order, player removed), score card saved + old cards list, standing.
const H = require('./_h'); const { ok } = H; const FX = __dirname + '/fixtures/';
let PAGES = [];
process.on('unhandledRejection', e => { console.log('ERR', e.message.split('\n')[0]); PAGES.forEach((p, i) => console.log('page', i, JSON.stringify(p.errs))); process.exit(1); });
const TS = { '.sv': 'timestamp' };
(async () => {
  await H.resetDb();
  const k = H.hash(H.TEST_PIN), seed = {};
  // set 3: 30 OLD questions (v3, no slot) + an old standing entry: both must keep working
  for (let i = 0; i < 30; i++) { const id = '-S' + String(i).padStart(3, '0'); seed['rallyQ/3/' + id] = { q: 'സെറ്റ് 3 ചോദ്യം ' + i, o: ['ഒന്ന്', 'രണ്ട്', 'മൂന്ന്', 'നാല്'], a: i % 4, t: 1 }; }
  seed['rallyStand/' + k + '/p/9847011111'] = { n: 'റമീസ്', m: 7, c: 1, lc: 'OLD234', lp: 'x', lt: 1 }; seed['rallyStand/' + k + '/g/OLD234'] = { t: 1 };
  ok((await H.rest('PATCH', '', seed, true)).ok, 'old data: set 3 with 30 questions (no slots) + an old standing entry');
  const b = await H.browser();
  const A = await H.phone(b, { admin: true }), M1 = await H.phone(b), M2 = await H.phone(b), R = await H.phone(b), Sa = await H.phone(b); PAGES = [A, M1, M2, R, Sa];
  const SH = n => H.shot(A, n, true);
  // ---- admin: question makers
  await A.goto(H.BASE); await A.waitForTimeout(1000);
  await A.click('[data-act=editor]'); await A.waitForSelector('.tiles');
  await A.waitForTimeout(1500);
  const slots3 = (await H.rest('GET', 'rallySlot/3', undefined, true)).v || {};
  ok(Object.keys(slots3).length === 30, 'old questions got their 30 slots when the admin opened the app (nothing deleted): ' + Object.keys(slots3).length);
  ok(Object.keys((await H.rest('GET', 'rallyQ/3', undefined, true)).v).length === 30, 'set 3 still has all 30 old questions');
  await A.click('[data-act=view][data-v=makers]'); await A.waitForSelector('#mkN');
  const addMk = async (n, ph, pin) => { await A.fill('#mkN', n); await A.fill('#mkP', ph); await A.fill('#mkK', pin); await A.click('[data-act=mkAdd]'); await A.waitForSelector('.pinshow'); await A.waitForTimeout(400); };
  await addMk('റമീസ് കെ', '9847055555', '246810');
  ok(/246810/.test(await A.textContent('.pinshow')) && !!(await A.$('.pinshow a[href^="https://wa.me/919847055555"]')), 'PIN shown once after adding (+ WhatsApp button)');
  await addMk('സലീം പി', '9847066666', '135791');
  await A.click('[data-act=pinHide]'); await A.waitForTimeout(300);
  ok((await A.$$('.mkrow')).length === 2, 'admin maker list: 2 people');
  const mk = (await H.rest('GET', 'rallyMk/' + k, undefined, true)).v;
  ok(mk['9847055555'].mh === H.mhash('9847055555', '246810') && !JSON.stringify(mk).includes('246810'), 'only a salted hash of the maker PIN is stored');
  for (const c of await A.$$('.mksel')) await c.check();
  await A.selectOption('#mkSet', '4'); await A.click('[data-act=mkAssign]'); await A.waitForTimeout(800);
  ok((await H.rest('GET', 'rallyMk/' + k, undefined, true)).v['9847066666'].s === '4', 'both makers got set 4');
  await SH('v4-01-admin-maker-list.png');
  // ---- makers log in on their own phones (own PIN, not the admin PIN)
  const login = async (pg, ph, pin) => { await pg.goto(H.BASE); await pg.waitForTimeout(800); await pg.click('[data-act=editor]'); await pg.fill('#mkPh', ph); await pg.fill('#mkPin', pin); await pg.click('[data-act=mkLogin]'); };
  await login(M1, '9847055555', '000000'); await M1.waitForTimeout(1200);
  const t1 = await M1.textContent('#toast'); ok(!(await M1.$('.mkme')) && /PIN തെറ്റാണ്/.test(t1), 'wrong maker PIN refused: ' + t1);
  await M1.fill('#mkPin', '246810'); await M1.click('[data-act=mkLogin]'); await M1.waitForSelector('.mkme');
  await login(M2, '9847066666', '135791'); await M2.waitForSelector('.mkme');
  await M1.waitForTimeout(800);
  ok(/OPTIONAL QUESTIONS 4/.test(await M1.textContent('.mkme')), 'maker sees his set (4)');
  ok(!(await M1.$('[data-act=stand]')) && !(await M1.evaluate(() => !!localStorage.getItem('zrr_adm'))), 'a maker has no admin, no standing, no race control');
  const fillQ = async (pg, q, a) => { await pg.fill('#edQ', q); for (let i = 0; i < 4; i++) await pg.fill('#edO' + i, ['റെസിസ്റ്റർ', 'ഡയോഡ്', 'കപ്പാസിറ്റർ', 'കോയിൽ'][i]); await pg.check(`input[name=edA][value="${a}"]`); };
  await M1.setInputFiles('#edFile', FX + 'diode.jpg'); await M1.waitForSelector('#edPrev', { timeout: 8000 });
  await fillQ(M1, 'ചിത്രത്തിൽ കാണുന്ന കമ്പോണന്റ് ഏത്?', 1);
  await H.shot(M1, 'v4-02-maker-add-page.png', true);
  await fillQ(M2, 'ചാർജിങ് IC ഏത് ഭാഗത്താണ്?', 2);
  await Promise.all([M1.click('#edSaveBtn'), M2.click('#edSaveBtn')]); await M1.waitForTimeout(1500);
  const pend = (await H.rest('GET', 'rallyPend/4', undefined, true)).v || {};
  ok(Object.keys(pend).length === 2 && Object.values(pend).some(q => q.bn === 'റമീസ് കെ' && q.img), 'two makers at the same time: both questions pending in set 4 (with who added, image)');
  ok(!(await H.rest('GET', 'rallyQ/4', undefined, true)).v, 'not in the race sets until the admin approves');
  ok(M1.errs.length === 0 && M2.errs.length === 0, 'no maker page errors ' + JSON.stringify(M1.errs.concat(M2.errs)));
  // a maker cannot approve or touch another maker's question (Firebase rules)
  const other = Object.keys(pend).find(id => id.startsWith('m9847066666_'));
  ok(await M1.evaluate(id => firebase.database().ref().update({ ['rallyPend/4/' + id]: null, ['rallyMProof/' + id]: { k: JSON.parse(localStorage.getItem('zrr_mk')).mh, p: '9847055555', t: firebase.database.ServerValue.TIMESTAMP } }).then(() => 'w', () => 'denied'), other) === 'denied', 'a maker cannot delete another maker\'s question');
  // ---- admin approves
  await A.click('[data-act=view][data-v=editor]'); await A.waitForTimeout(500);
  ok(/2 ചോദ്യം കാത്തിരിക്കുന്നു/.test(await A.textContent('.tiles')), 'admin tile: 2 waiting');
  await A.click('[data-act=view][data-v=approve]'); await A.waitForSelector('.pq'); await A.waitForTimeout(800);
  ok((await A.$$('.pq')).length === 2 && /റമീസ് കെ/.test(await A.textContent('#editor')) && /സലീം പി/.test(await A.textContent('#editor')), 'admin approval list shows who added each');
  await SH('v4-03-admin-approval.png');
  await A.click('.pq [data-act=apOk]'); await A.waitForTimeout(1200);
  const q4 = (await H.rest('GET', 'rallyQ/4', undefined, true)).v || {}, s4 = (await H.rest('GET', 'rallySlot/4', undefined, true)).v || {};
  const qid = Object.keys(q4)[0];
  ok(Object.keys(q4).length === 1 && q4[qid].sl === '0' && s4['0'] === qid && q4[qid].bn, 'approved: in set 4, slot 0, by ' + (q4[qid] || {}).bn);
  ok((await A.$$('.pq')).length === 1, 'one left to approve');
  await M1.waitForTimeout(800);
  // ---- race in old set 3 (still playable after the change)
  await A.click('[data-act=view][data-v=editor]'); await A.click('[data-act=view][data-v=home]'); await A.waitForTimeout(500);
  await A.fill('#nameIn', 'അൻവർ'); await A.click('[data-act=create]'); await A.waitForSelector('.code', { timeout: 15000 });
  const code = (await A.textContent('.code')).trim();
  const join = async (pg, name, ph) => { await pg.goto(H.BASE + '?room=' + code); await pg.waitForTimeout(600); await pg.fill('#nameIn', name); await pg.fill('#phoneIn', ph); await pg.click('[data-act=join]'); await pg.waitForSelector('.code'); };
  await join(R, 'റമീസ്', '9847011111'); await join(Sa, 'സലീം', '9847022222');
  const rid = await R.evaluate(() => ZRR.S.me), sid = await Sa.evaluate(() => ZRR.S.me);
  await A.waitForTimeout(800); await A.click('[data-act=roomSet][data-set="OPTIONAL QUESTIONS 3"]'); await A.waitForTimeout(800);
  ok(await A.evaluate(() => ZRR.S.room.set) === 'OPTIONAL QUESTIONS 3', 'old set 3 still playable');
  await A.click('[data-act=start]');
  let s = await H.until(R, s => s.phase === 'q', 15000); ok(s.phase === 'q' && s.n === 2, 'race started: 2 cars');
  ok(await A.evaluate(() => !/🏁<\/span>/.test(document.querySelector('#racebar').innerHTML) && /മാർക്ക് = ചുവട്/.test(document.querySelector('#racebar').textContent)), 'race bar: no finish line, «മാർക്ക് = ചുവട്»');
  // R takes ~6 s; Sa ~7 s -> the admin has the same time
  await R.waitForSelector('[data-act=ans]'); await R.waitForTimeout(6000);
  await R.click(`[data-act=ans][data-i="${await H.correct(R)}"]`); await Sa.waitForTimeout(1000);
  await Sa.click(`[data-act=ans][data-i="${await H.correct(Sa)}"]`);
  s = await H.until(A, s => s.q.length === 2, 8000); await A.waitForTimeout(1200);
  const vw = await A.textContent('#adm .vwin.big'); ok(/ബാക്കി/.test(vw) && /എടുത്ത സമയം/.test(vw) && (await A.$$('#adm .vwin')).length === 1 && (await A.$$('#adm .nextp[data-id]')).length === 1 && /1 പേർ കൂടി/.test(await A.textContent('#adm .waitlist')), 'v4.2 verify queue: admin sees ONE answer + its countdown; the next one only waits (no clock yet)');
  ok(await A.evaluate(id => { const a = ZRR.S.room.g.ans[id]; return typeof a.sh === 'number'; }, rid) && await A.evaluate(id => ZRR.S.room.g.ans[id].sh === undefined, sid), 'shown time (sh) stamped for the first answer only');
  await H.shot(A, 'v4-04-admin-countdown.png', true);
  await A.click(`[data-act=mark][data-id="${rid}"][data-v="1"]`); await A.waitForTimeout(800);
  let c = await A.evaluate(id => ZRR.S.room.g.cars[id], rid); ok(c.mk === 5 && c.d === 5, 'ശരി in time: 5 marks = 5 steps');
  // nobody marks Sa: after his window the car goes to the pit automatically (even though the answer was right)
  c = await (async () => { for (let i = 0; i < 80; i++) { const x = await A.evaluate(id => ZRR.S.room.g.cars[id], sid); if (x.pit) return x; await A.waitForTimeout(250); } return A.evaluate(id => ZRR.S.room.g.cars[id], sid); })();
  ok(c.pit === 1 && c.mk === 0 && c.lr && c.lr.late === 1, 'window over: automatic pit stop (late), 0 marks');
  await Sa.waitForTimeout(800); ok(/സമയം കഴിഞ്ഞു/.test(await Sa.textContent('#panel')), 'player sees «സമയം കഴിഞ്ഞു … പിറ്റ് സ്റ്റോപ്പിലേക്ക്»');
  ok(await R.evaluate(() => ZRR.S.ref.child('g/cars/' + ZRR.S.me + '/mk').set(50).then(() => 'w', () => 'denied')) === 'denied', 'a player cannot give himself marks');
  ok(await R.evaluate(() => ZRR.S.ref.child('g/cars/' + ZRR.S.me + '/win').set(1).then(() => 'w', () => 'denied')) === 'denied', 'a player cannot give himself a place');
  // test shortcut (emulator owner write): both cars on their last question
  await H.rest('PATCH', 'rallyRooms/' + code + '/g/cars/' + rid, { q: 4, d: 60, mk: 60 }, true);
  await H.rest('PATCH', 'rallyRooms/' + code + '/g/cars/' + sid, { q: 4, d: 40, mk: 40, pit: 0, qa: TS }, true);
  await H.rest('PATCH', 'rallyRooms/' + code + '/g/cars/' + rid, { qa: TS }, true);
  await R.waitForTimeout(3500);
  await R.click(`[data-act=ans][data-i="${await H.correct(R)}"]`); await Sa.click(`[data-act=ans][data-i="${await H.correct(Sa)}"]`);
  await H.until(A, s => s.q.length === 2, 8000); await A.waitForTimeout(500);
  await A.click(`[data-act=mark][data-id="${rid}"][data-v="1"]`); await A.waitForTimeout(700);
  await A.click(`[data-act=mark][data-id="${sid}"][data-v="1"]`); await A.waitForTimeout(1000);
  const cs = await A.evaluate(([a, b]) => [ZRR.S.room.g.cars[a], ZRR.S.room.g.cars[b]], [rid, sid]);
  ok(cs.every(x => x.q === 5 && x.mk === x.d) && (await A.evaluate(() => ZRR.S.room.status)) === 'racing', 'both did their 5 questions: complete, race still on (no finish line)');
  const nw = (await A.$$('#adm [data-act=win]')).length, rp = await R.textContent('#panel');
  ok(nw === 2 && /5 ചോദ്യവും കഴിഞ്ഞു/.test(rp), 'admin sees «🏆 വിജയി – റൂമിൽ നിന്ന് നീക്കുക» for both; player waits for the place: ' + nw + ' ' + rp.slice(0, 80));
  await A.evaluate(() => document.querySelector('.donebox').scrollIntoView()); await H.hideToast(A); await A.screenshot({ path: H.SH + 'v4-05-admin-winner-buttons.png' });
  // Saleem pressed first = place 1 (press order, even with fewer marks)
  A.once('dialog', d => d.accept()); await A.click(`[data-act=win][data-id="${sid}"]`); await A.waitForTimeout(1500);
  ok(await Sa.evaluate(() => ZRR.S.view === 'won' && !ZRR.S.room) && /സ്ഥാനം/.test(await Sa.textContent('#editor')), 'Saleem: «🏆 അഭിനന്ദനങ്ങൾ! സ്ഥാനം 1», out of the room');
  await H.shot(Sa, 'v4-06-player-won.png');
  ok(await A.evaluate(id => !ZRR.S.room.players[id] && ZRR.S.room.g.cars[id].win === 1, sid), 'admin: Saleem removed with place 1');
  A.once('dialog', d => d.accept()); await A.click(`[data-act=win][data-id="${rid}"]`);
  await A.waitForSelector('#result .scard', { timeout: 10000 }); await A.waitForTimeout(2500);
  const card = await A.evaluate(() => ZRR.S.room.g.card);
  ok(card.length === 2 && card[0].p === 1 && card[0].n === 'സലീം' && card[1].p === 2 && card[1].n === 'റമീസ്' && card[1].m === cs[0].mk, 'last player removed: score card (place, name, marks) ' + JSON.stringify(card.map(x => [x.p, x.n, x.m])));
  await A.waitForSelector('#result .card.ok', { timeout: 10000 });
  const cards = (await H.rest('GET', 'rallyCards/' + k, undefined, true)).v || {}; const ck = Object.keys(cards)[0];
  ok(ck && cards[ck].code === code && cards[ck].t > 1e12 && cards[ck].rows.length === 2, 'score card saved automatically (date/time, room code)');
  await SH('v4-07-score-card.png');
  await A.waitForTimeout(1500);
  const st = (await H.rest('GET', 'rallyStand/' + k + '/p', undefined, true)).v || {};
  ok(st['9847011111'] && st['9847011111'].m === 7 + cs[0].mk && st['9847011111'].c === 2 && st['9847022222'].m === cs[1].mk, 'standing: old entry kept, this game added (7 + ' + cs[0].mk + ')');
  ok(await R.evaluate(() => firebase.database().ref('rallyCards').once('value').then(() => 'r', () => 'denied')) === 'denied', 'players cannot read score cards');
  // ---- old score cards (admin only)
  await A.click('#result [data-act=view][data-v=cards]'); await A.waitForSelector('.cardrow'); await A.waitForTimeout(400);
  await SH('v4-08-old-score-cards.png');
  await A.click('.cardrow'); await A.waitForSelector('.ctbl'); ok(/സലീം/.test(await A.textContent('.ctbl')), 'old card opens');
  await SH('v4-09-old-score-card-open.png');
  // a maker edits his approved question -> pending again; removed maker cannot log in
  await M1.reload(); await M1.waitForTimeout(1000); ok(!!(await M1.$('#home [data-act=view][data-v=maker]')), 'maker home: «✍️ എന്റെ ചോദ്യങ്ങൾ» button'); await M1.click('#home [data-act=view][data-v=maker]'); await M1.waitForSelector('.mkme'); await M1.waitForTimeout(1200);
  const approvedMine = await M1.$$('[data-act=mkEditQ][data-k=q]');
  if (approvedMine.length) { M1.once('dialog', d => d.accept()); await approvedMine[0].click(); await M1.waitForSelector('.edform'); await M1.fill('#edQ', 'മാറ്റിയ ചോദ്യം'); await M1.click('#edSaveBtn'); await M1.waitForTimeout(1200);
    ok(!((await H.rest('GET', 'rallyQ/4', undefined, true)).v || {})[qid] && ((await H.rest('GET', 'rallyPend/4', undefined, true)).v || {})[qid], 'maker edited his approved question: back to pending, slot freed'); }
  else ok(true, '(approved question belongs to the other maker)');
  await A.click('[data-act=view][data-v=editor]'); await A.click('[data-act=view][data-v=makers]'); await A.waitForSelector('.mkrow');
  A.once('dialog', d => d.accept()); await A.click('[data-act=mkDel][data-ph="9847066666"]'); await A.waitForTimeout(1500);
  ok(await M2.evaluate(() => !localStorage.getItem('zrr_mk')), 'removed maker is logged out at once');
  const errs = [A, R, Sa, M1, M2].reduce((a, p) => a.concat(p.errs), []).filter(e => !/firebase|emulator/i.test(e)); ok(errs.length === 0, 'no page errors ' + JSON.stringify(errs.slice(0, 3)));
  await b.close(); H.done();
})();
