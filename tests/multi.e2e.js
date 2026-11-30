// Multiplayer v3.2 against the Firebase emulator: admin has no car, phone join, one-at-a-time queue in answer order,
// marks 5/3/2/1 (wrong = 0, repair = 0), remove unknown number, add question during a race, end marks, standing.
const H = require('./_h'); const { ok } = H; const FX = __dirname + '/fixtures/';
let PAGES = [];
process.on('unhandledRejection', e => { console.log('ERR', e.message.split('\n')[0]); PAGES.forEach((p, i) => console.log('page', i, JSON.stringify(p.errs))); process.exit(1); });
(async () => {
  await H.resetDb();
  // set 3 already full (30) so a question added during the race goes to set 4
  const k = H.hash(H.TEST_PIN), seed = {};
  for (let i = 0; i < 30; i++) { const id = '-S' + String(i).padStart(3, '0'); seed['rallyQ/3/' + id] = { q: 'സെറ്റ് 3 ചോദ്യം ' + i, o: ['ഒന്ന്', 'രണ്ട്', 'മൂന്ന്', 'നാല്'], a: i % 4, t: { '.sv': 'timestamp' } }; seed['rallyProof/' + id] = { k, t: { '.sv': 'timestamp' } }; }
  ok((await H.rest('PATCH', '', seed)).ok, 'set 3 seeded with 30 questions');
  const b = await H.browser();
  const A = await H.phone(b, { admin: true }), R = await H.phone(b), Sa = await H.phone(b), F = await H.phone(b), U = await H.phone(b), K = await H.phone(b); PAGES = [A, R, Sa, F, U, K];
  const me = pg => pg.evaluate(() => ZRR.S.me);
  const car = (pg, id) => pg.evaluate(id => { const c = ZRR.S.room.g.cars[id]; return c && { d: c.d, q: c.q, pit: c.pit, mk: c.mk || 0, out: c.out || 0, ans: ZRR.E.answered(ZRR.S.room, id) }; }, id);
  // admin creates the room: no car
  await A.goto(H.BASE); await A.waitForTimeout(800); await A.fill('#nameIn', 'അൻവർ'); await A.click('[data-act=create]');
  await A.waitForSelector('.code', { timeout: 15000 }); const code = (await A.textContent('.code')).trim(); console.log('room', code);
  const aid = await me(A); let s = await H.until(A, s => s.adm === aid, 8000);
  ok(s.adm === aid && s.role === 's', 'admin phone creates the room as admin, with no car (controller only)');
  // join form: name + phone
  await R.goto(H.BASE + '?room=' + code); await R.waitForTimeout(800);
  await R.fill('#nameIn', 'റമീസ്'); await R.fill('#phoneIn', '12345'); await R.click('[data-act=join]'); await R.waitForTimeout(700);
  ok(!(await H.st(R)) && /10 അക്ക/.test(await R.textContent('#toast')), 'join refused without a valid 10-digit number');
  await R.fill('#phoneIn', '5123456789'); await R.click('[data-act=join]'); await R.waitForTimeout(500); ok(!(await H.st(R)), 'number starting with 5 refused');
  await R.fill('#phoneIn', '98470 11111'); await H.shot(R, 'v32-02-join-form-name-phone.png');
  await R.click('[data-act=join]'); await R.waitForSelector('.code');
  const join = async (pg, name, ph) => { await pg.goto(H.BASE + '?room=' + code); await pg.waitForTimeout(600); await pg.fill('#nameIn', name); await pg.fill('#phoneIn', ph); await pg.click('[data-act=join]'); await pg.waitForSelector('.code'); };
  await join(Sa, 'സലീം', '9847022222'); await join(F, 'ഫൈസൽ', '9847033333'); await join(U, 'ആരോ', '7000000009'); await join(K, 'കെ', '9847044444');
  const kid = await me(K), rid = await me(R), sid = await me(Sa), fid = await me(F), uid = await me(U);
  ok(await R.evaluate(() => localStorage.getItem('zrr_phone')) === '"9847011111"', 'last number remembered on the device (shown in the form next time)');
  await A.waitForTimeout(1200);
  const lob = await A.textContent('#lobby');
  ok(/\(5\/11\)/.test(lob) && /അഡ്മിൻ · കാർ ഇല്ല/.test(lob) && /98470 11111/.test(lob), 'admin lobby: 5 racers (admin not counted), admin "no car", admin sees numbers');
  ok(!/98470 11111/.test(await Sa.textContent('#lobby')), 'other players do not see the numbers');
  // remove the unknown number in the lobby
  A.once('dialog', d => d.accept()); await A.click(`[data-act=kick][data-id="${uid}"]`);
  s = await H.until(A, s => true); await A.waitForTimeout(800);
  ok(!(await A.evaluate(id => !!ZRR.S.room.players[id], uid)), 'admin removed the unknown number from the room');
  await U.waitForTimeout(800); ok(!(await H.st(U)), 'the removed phone is sent out of the room');
  await U.goto(H.BASE + '?room=' + code); await U.waitForTimeout(600); await U.fill('#nameIn', 'ആരോ'); await U.fill('#phoneIn', '7000000009'); await U.click('[data-act=join]'); await U.waitForTimeout(1500);
  ok(!(await A.evaluate(id => !!ZRR.S.room.players[id], uid)), 'that number cannot come back');
  await A.waitForTimeout(500); await H.shot(A, 'v32-01-lobby-admin-no-car.png', true);
  // security: players cannot make themselves admin or give themselves marks
  ok(await R.evaluate(() => ZRR.S.ref.child('adm').set(ZRR.S.me).then(() => 'w', () => 'denied')) === 'denied', 'a player cannot make himself admin');
  await A.click('[data-act=start]');
  s = await H.until(R, s => s.phase === 'q', 15000); ok(s.phase === 'q' && s.n === 4, 'race: 4 cars (admin has no car)');
  ok(!(await A.evaluate(() => ZRR.S.room.g.cars[ZRR.S.me])), 'admin is not on the track');
  ok(await A.evaluate(() => !document.querySelector('#board').hidden && document.querySelectorAll('#racebar .lane').length === 4 && !!document.querySelector('#lead .lr')), 'admin screen: track + «സ്ഥാനങ്ങൾ» visible from the start');
  ok(await R.evaluate(() => ZRR.S.ref.child('g/cars/' + ZRR.S.me + '/mk').set(50).then(() => 'w', () => 'denied')) === 'denied', 'Firebase refuses a player giving himself marks');
  // Ramees answers first, Saleem second (both right), Faizal third (wrong)
  for (const pg of [R, Sa, F]) await pg.waitForSelector('[data-act=ans]');
  await R.click(`[data-act=ans][data-i="${await H.correct(R)}"]`); await R.waitForTimeout(500);
  await Sa.click(`[data-act=ans][data-i="${await H.correct(Sa)}"]`); await Sa.waitForTimeout(500);
  await F.click(`[data-act=ans][data-i="${(await H.correct(F) + 1) % 4}"]`);
  s = await H.until(A, s => s.q.length === 3, 8000); ok(s.q.join() === [rid, sid, fid].join(), 'admin queue in answer order: റമീസ്, സലീം, ഫൈസൽ');
  await A.waitForTimeout(400);
  const shown = await A.$$eval('#adm .nextp[data-id]', x => x.map(e => e.dataset.id));
  ok(shown.length === 1 && shown[0] === rid && (await A.$$('#adm [data-act=mark]')).length === 2, 'admin sees ONLY the first answerer (റമീസ്) with 2 buttons');
  const np = await A.textContent('#adm .nextp'); ok(/റമീസ്/.test(np) && /98470 11111/.test(np) && /ചോദ്യം 1\/30/.test(np) && /ആപ്പിൽ ശരി/.test(np) && /⭐ 5 മാർക്ക്/.test(np), 'shows name, number, question, what he pressed, app correct, marks if ശരി');
  ok(!/സലീം/.test(np), 'the second person is not shown yet');
  await A.evaluate(() => document.querySelector('#adm').scrollIntoView()); await H.hideToast(A); await A.screenshot({ path: H.SH + 'v32-03-admin-only-first-answerer.png' });
  ok(await A.evaluate(id => ZRR.dispatch({ type: 'mark', pid: id, v: 1 }, true), sid) === false && (await car(A, sid)).d === 0, 'സലീം cannot be decided before റമീസ്');
  await A.click(`[data-act=mark][data-id="${rid}"][data-v="1"]`);
  s = await H.until(R, s => s.car && s.car.q === 1, 8000); ok(s.car.d === 5 && s.car.mk === 5, 'റമീസ് ശരി: +5, next question at once, 5 marks');
  await A.waitForSelector(`#adm .nextp[data-id="${sid}"]`); ok((await A.$$('#adm .nextp[data-id]')).length === 1, 'after deciding, the next person (സലീം) appears');
  ok((await car(A, sid)).d === 0, 'സലീം has not moved: റമീസ് is ahead on the track');
  await A.evaluate(() => document.querySelector('#adm').scrollIntoView()); await H.hideToast(A); await A.screenshot({ path: H.SH + 'v32-04-after-mark-next-person.png' });
  await A.evaluate(() => document.querySelector('#board').scrollIntoView()); await A.waitForTimeout(700); await H.hideToast(A); await A.screenshot({ path: H.SH + 'v32-05-track-first-answerer-ahead.png' });
  await A.click(`[data-act=mark][data-id="${sid}"][data-v="1"]`); await A.waitForSelector(`#adm .nextp[data-id="${fid}"]`);
  ok((await car(A, sid)).mk === 3, 'സലീം ശരി (2nd): 3 marks');
  ok(/ആപ്പിൽ തെറ്റ്/.test(await A.textContent('#adm .nextp')), 'ഫൈസൽ: app says wrong');
  await A.click(`[data-act=mark][data-id="${fid}"][data-v="2"]`);
  s = await H.until(F, s => s.car && s.car.pit === 1, 8000); ok(s.car.pit === 1 && s.car.mk === 0, 'ഫൈസൽ തെറ്റ്: 0 marks, pit stop');
  ok(/റിപ്പയർ|പിറ്റ്/.test(await F.textContent('#panel')), 'ഫൈസൽ gets a repair question');
  // add a question during the race (admin), current race unchanged
  const before = await R.evaluate(() => JSON.stringify(ZRR.S.room.g.qo) + ZRR.E.questionFor(ZRR.S.room, ZRR.S.me, ZRR.qs()).q.q);
  await A.click('[data-act=addqRace]'); await A.waitForSelector('#sheet .edsheet #edQ');
  ok(/OPTIONAL QUESTIONS 4/.test(await A.textContent('#sheet')) && /ജീവനുള്ള/.test(await A.textContent('#sheet')), 'add-question form during the race: goes to set 4 (set 3 is full), no-living-beings warning');
  await A.setInputFiles('#edFile', FX + 'resistor.jpg'); await A.waitForSelector('#sheet #edPrev', { timeout: 8000 });
  await A.fill('#edQ', 'ഈ കമ്പോണന്റിന്റെ പേര് എന്ത്?'); for (const [i, v] of ['റെസിസ്റ്റർ', 'ഡയോഡ്', 'കോയിൽ', 'ഫ്യൂസ്'].entries()) await A.fill('#edO' + i, v);
  await A.check('#sheet input[name=edA][value="0"]');
  await H.hideToast(A); await A.evaluate(() => { document.querySelector('.edsheet').scrollTop = 0; }); await H.hideToast(A); await A.screenshot({ path: H.SH + 'v32-07-add-question-during-race.png' });
  await A.click('#sheet [data-act=edSave]'); await A.waitForFunction(() => ZRR.S.cq[4] && Object.keys(ZRR.S.cq[4]).length === 1, null, { timeout: 8000 });
  await A.waitForFunction(() => document.querySelector('#sheet').hidden, null, { timeout: 5000 }).catch(() => {});
  ok(await A.evaluate(() => document.querySelector('#sheet').hidden), 'saved to OPTIONAL QUESTIONS 4 (1/30), form closed');
  await R.waitForTimeout(800);
  ok(await R.evaluate(() => JSON.stringify(ZRR.S.room.g.qo) + ZRR.E.questionFor(ZRR.S.room, ZRR.S.me, ZRR.qs()).q.q) === before, 'current race questions unchanged on the players\' phones');
  ok(await R.evaluate(() => !!(ZRR.S.cq[4])), 'other phones received the new question bank (for later races)');
  // marks on the admin screen
  await A.evaluate(() => document.querySelector('#adm .marks').scrollIntoView()); await H.hideToast(A); await A.screenshot({ path: H.SH + 'v32-06-admin-marks.png' });
  ok(/⭐ മാർക്ക്/.test(await A.textContent('#adm .marks')) && (await A.$$('#adm .marks tr')).length === 5, 'admin marks table: every player with question, steps, marks');
  // remove a player during the race: his car goes out, the others go on
  A.once('dialog', d => d.accept()); await A.click(`#adm .marks [data-act=kick][data-id="${kid}"]`);
  await A.waitForFunction(id => ZRR.S.room.g.cars[id].out === 1, kid, { timeout: 8000 }).catch(() => {});
  ok((await car(A, kid)).out === 1 && (await H.st(A)).status === 'racing', 'admin removed a player during the race: car out, race goes on');
  await K.waitForTimeout(800); ok(!(await H.st(K)), 'removed player is sent out');
  // drive the race to the end: everyone answers right, admin approves in queue order
  const pls = [R, Sa, F]; let guard = 0;
  while (guard++ < 400) {
    const st = await H.st(A); if (st.status === 'finished') break;
    for (const pg of pls) await pg.evaluate(() => { const r = ZRR.S.room; if (!r || !r.g || r.g.phase !== 'q') return; const c = r.g.cars[ZRR.S.me]; if (!c || ZRR.E.isDone(c) || ZRR.E.answered(r, ZRR.S.me)) return; const x = ZRR.E.questionFor(r, ZRR.S.me, ZRR.qs()); const b = document.querySelector('[data-act=ans][data-i="' + x.q.a + '"]'); if (b) b.click(); });
    await A.waitForTimeout(150);
    const head = await A.evaluate(() => { const q = ZRR.E.queue(ZRR.S.room); const b = q[0] && document.querySelector('#adm [data-act=mark][data-v="1"][data-id="' + q[0] + '"]'); if (b && !b.disabled) { b.click(); return q[0]; } return null; });
    if (head) await A.waitForFunction(id => !ZRR.S.room.g || !ZRR.E.answered(ZRR.S.room, id), head, { timeout: 5000 }).catch(() => {});
  }
  s = await H.until(A, s => s.status === 'finished', 10000); ok(s.status === 'finished', 'race finished (' + guard + ' loops)');
  const fin = await A.evaluate(() => ZRR.S.room.g.order.map(id => [id, ZRR.S.room.g.cars[id].mk, ZRR.S.room.g.cars[id].ph]));
  const finIn = fin.filter(x => x[0] !== kid); ok(finIn.every(([, m]) => m > 0), 'marks this game: ' + fin.map(x => x[1]).join(', '));
  await A.waitForSelector('#result .card.ok', { timeout: 10000 }); ok(true, 'admin phone added the marks to the standing automatically');
  ok(/ഈ കളിയിലെ മാർക്ക്/.test(await A.textContent('#result')) && /മുഴുവൻ ഫലം/.test(await A.textContent('#result')), 'end of game: marks table + the car race result');
  await H.shot(A, 'v32-08-end-of-game-marks.png', true);
  const stand = (await H.rest('GET', 'rallyStand/' + k, undefined, true)).v;
  ok(finIn.every(([id, m, ph]) => stand.p[ph] && stand.p[ph].m === m && stand.p[ph].c === 1) && !stand.p['9847044444'], 'standing by phone = this game\'s marks (1 game each); removed player not added');
  // players cannot read or write the standing
  ok(await R.evaluate(() => firebase.database().ref('rallyStand').once('value').then(() => 'r', () => 'denied')) === 'denied', 'a player cannot read the standing list');
  ok(await R.evaluate(k => firebase.database().ref('rallyStand/' + 'x'.repeat(64) + '/p/9847011111').set({ n: 'R', m: 999, c: 1, lc: 'X', lp: 'x', lt: 1 }).then(() => 'w', () => 'denied'), k) === 'denied', 'a player cannot write the standing');
  ok(await R.evaluate(() => ZRR.S.ref.child('g/cars/' + ZRR.S.me + '/mk').set(999).then(() => 'w', () => 'denied')) === 'denied', 'a player cannot inflate his finished-game marks');
  await A.click('#result [data-act=stand]'); await A.waitForSelector('.stbl'); await A.waitForTimeout(500);
  ok((await A.$$('.stbl tr')).length === 4 && /98470 11111/.test(await A.textContent('.stbl')), 'standing screen (admin): phone, name, total, games');
  await H.shot(A, 'v32-09-standing.png', true);
  const errs = [A, R, Sa, F].reduce((a, p) => a.concat(p.errs), []).filter(e => !/firebase|emulator/i.test(e)); ok(errs.length === 0, 'no page errors ' + JSON.stringify(errs.slice(0, 3)));
  await b.close(); H.done();
})();
