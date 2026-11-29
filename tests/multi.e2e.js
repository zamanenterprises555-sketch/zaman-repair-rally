// Multiplayer v3 (3 phones + admin) against the Firebase emulator: admin lock, no timer, admin marks, press order.
const H = require('./_h'); const { ok } = H;
(async () => {
  await H.resetDb();
  const b = await H.browser();
  const S = await H.phone(b), P = await H.phone(b), A = await H.phone(b, { admin: true });
  await S.goto(H.BASE); await S.fill('#nameIn', 'സിയാദ്'); await S.click('[data-act=create]');
  await S.waitForSelector('.code', { timeout: 15000 }); const code = (await S.textContent('.code')).trim(); console.log('room', code);
  await S.waitForTimeout(800);
  ok(!(await S.$('[data-act=start]')) && /അഡ്മിൻ ഇതുവരെ റൂമിൽ ഇല്ല/.test(await S.textContent('#lobby')), 'room creator (not admin) cannot start: «അഡ്മിൻ ഇതുവരെ റൂമിൽ ഇല്ല»');
  await H.shot(S, 'v3-mp-20-lobby-no-admin.png', true);
  const hack = await S.evaluate(() => ZRR.S.ref.child('adm').set(ZRR.S.me).then(() => 'written', () => 'denied')); ok(hack === 'denied', 'Firebase refuses a player who makes himself admin: ' + hack);
  await P.goto(H.BASE + '?room=' + code); await P.fill('#nameIn', 'ഫൈസൽ'); await P.click('[data-act=join]'); await P.waitForSelector('.code');
  await A.goto(H.BASE); await A.fill('#nameIn', 'അൻവർ'); await A.fill('#codeIn', code); await A.click('[data-act=joinSpec]'); await A.waitForSelector('.code');
  let s = await H.until(S, s => !!s.adm, 10000); const aid = await A.evaluate(() => ZRR.S.me); ok(s.adm === aid, 'admin phone (PIN) became the room admin');
  await A.waitForTimeout(800); ok(!!(await A.$('[data-act=start]')) && !(await S.$('[data-act=start]')), 'only the admin sees «റേസ് തുടങ്ങുക»');
  await H.shot(A, 'v3-mp-21-lobby-admin.png', true);
  await A.click('[data-act=start]');
  s = await H.until(S, s => s.phase === 'q', 15000); ok(s.phase === 'q' && s.n === 2, 'race started: 2 racers, admin watches');
  ok(s.locked, 'chat locked during the question');
  ok(!(await S.$('.ring')) && !(await S.$('.readbox')), 'no timer / reading on the player phone');
  const car = (pg, id) => pg.evaluate(id => { const c = ZRR.S.room.g.cars[id]; return { d: c.d, q: c.q, pit: c.pit, ans: ZRR.E.answered(ZRR.S.room, id) }; }, id);
  const pid = await P.evaluate(() => ZRR.S.me), sid = await S.evaluate(() => ZRR.S.me);
  // P presses correct first, then S correct
  await P.waitForSelector('[data-act=ans]'); const ap = await H.correct(P); await P.click(`[data-act=ans][data-i="${ap}"]`);
  await S.waitForTimeout(700); const as = await H.correct(S); await S.click(`[data-act=ans][data-i="${as}"]`);
  await S.waitForTimeout(1200);
  ok(/അനുവാദം കാത്തിരിക്കുന്നു/.test(await S.textContent('#panel')), 'player sees «അനുവാദം കാത്തിരിക്കുന്നു»');
  ok((await car(S, sid)).d === 0 && (await car(S, sid)).q === 0, 'cars do not move by answering');
  const notAdm = await S.evaluate(() => ZRR.dispatch({ type: 'mark', pid: ZRR.S.me, v: 1 }, true)); ok(notAdm === false, 'a player cannot approve himself');
  await A.waitForSelector('#adm .arow .abtn'); await A.waitForTimeout(500);
  const firstTxt = await A.textContent('#adm .first'); ok(firstTxt.includes('ഫൈസൽ'), 'admin: first app-correct press = ഫൈസൽ (' + firstTxt.trim() + ')');
  const rowsOrder = await A.$$eval('#adm .arow .anm', x => x.map(e => e.textContent)); ok(rowsOrder[0].includes('ഫൈസൽ') && rowsOrder[1].includes('സിയാദ്'), 'admin list in press order: ' + rowsOrder.join(' → '));
  await H.shot(A, 'v3-mp-22-admin-order.png', true);
  // approve ONLY സിയാദ് (who pressed second): he alone moves and gets question 2; ഫൈസൽ stays on question 1
  await A.click(`[data-act=mark][data-id="${sid}"][data-v="1"]`);
  s = await H.until(S, s => s.car && s.car.q === 1, 8000); ok(s.car.q === 1 && s.car.d === 5, 'approved player alone: +5 and question 2 at once');
  await P.waitForTimeout(800); let cp = await car(P, pid); ok(cp.q === 0 && cp.d === 0 && cp.ans, 'the other player stays on question 1, still waiting');
  ok(/അനുവാദം കാത്തിരിക്കുന്നു/.test(await P.textContent('#panel')) && /ചോദ്യം 2\/30/.test(await S.textContent('#panel')), 'screens: ഫൈസൽ waits on Q1, സിയാദ് sees Q2');
  await H.shot(S, 'v3-mp-23-approved-player-next-question.png'); await H.shot(P, 'v3-mp-24-other-player-still-waiting.png');
  await A.waitForTimeout(500); await H.shot(A, 'v3-mp-25-admin-two-groups.png', true);
  await A.click(`[data-act=mark][data-id="${pid}"][data-v="1"]`);
  cp = (await H.until(P, s => s.car && s.car.q === 1, 8000)).car; ok(cp.q === 1 && cp.d === 5, 'later approval: ഫൈസൽ moves and gets question 2');
  // S wrong -> pit; P answers and is approved -> ahead
  await S.click(`[data-act=ans][data-i="${(await H.correct(S) + 1) % 4}"]`);
  await P.reload(); s = await H.until(P, s => s.phase === 'q' && s.car && s.car.q === 1, 15000); ok(s.car.q === 1, 'player reloads and rejoins his own question');
  await A.waitForSelector(`[data-act=mark][data-id="${sid}"][data-v="2"]`); await A.click(`[data-act=mark][data-id="${sid}"][data-v="2"]`);
  s = await H.until(S, s => s.car && s.car.pit === 1, 8000); ok(s.car.pit === 1 && s.car.q === 1, 'admin wrong → സിയാദ് pit stop, no next question');
  await S.waitForTimeout(500); ok(/പിറ്റ് സ്റ്റോപ്പ്/.test(await S.textContent('#panel')), 'സിയാദ് sees the repair question');
  await P.click(`[data-act=ans][data-i="${await H.correct(P)}"]`);
  await A.waitForSelector(`[data-act=mark][data-id="${pid}"][data-v="1"]`); await A.click(`[data-act=mark][data-id="${pid}"][data-v="1"]`);
  cp = (await H.until(P, s => s.car && s.car.q === 2, 8000)).car; ok(cp.q === 2 && cp.d === 10, 'ഫൈസൽ approved again: question 3, ahead on the track');
  await P.waitForTimeout(500); await P.click('[data-act=ans][data-i="0"]'); await P.waitForTimeout(800); await P.evaluate(() => document.querySelector('#board').scrollIntoView()); await P.screenshot({ path: H.SH + 'v3-mp-26-track.png' });
  // old app version rooms are refused
  const old = await S.evaluate(() => firebase.database().ref('rallyRooms/OLD111').set({ v: 1, code: 'OLD111', host: 'x', createdAt: Date.now(), status: 'lobby', players: { x: { name: 'x' } } }).then(() => 'written', () => 'denied'));
  ok(old === 'denied', 'old v2 app rooms (v:1) are refused by the rules');
  const errs = [].concat(S.errs, P.errs, A.errs); ok(errs.length === 0, 'no page errors ' + JSON.stringify(errs));
  await b.close(); H.done();
})();
