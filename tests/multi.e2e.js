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
  // P presses correct first, then S correct
  await P.waitForSelector('[data-act=ans]'); const ap = await H.correct(P); await P.click(`[data-act=ans][data-i="${ap}"]`);
  await S.waitForTimeout(700); const as = await H.correct(S); await S.click(`[data-act=ans][data-i="${as}"]`);
  await S.waitForTimeout(1200);
  ok(/അനുവാദം കാത്തിരിക്കുന്നു/.test(await S.textContent('#panel')), 'player sees «അനുവാദം കാത്തിരിക്കുന്നു»');
  ok((await H.st(S)).phase === 'q' && (await H.st(S)).car.d === 0, 'cars do not move by answering');
  await H.shot(P, 'v3-mp-22-player-waiting.png');
  const notAdm = await S.evaluate(() => ZRR.dispatch({ type: 'mark', pid: ZRR.S.me, v: 1 }, true)); ok(notAdm === false, 'a player cannot mark himself');
  await A.waitForSelector('#adm .arow'); await A.waitForTimeout(500);
  const firstTxt = await A.textContent('#adm .first'); ok(firstTxt.includes('ഫൈസൽ'), 'admin: first correct = ഫൈസൽ (' + firstTxt.trim() + ')');
  const rowsOrder = await A.$$eval('#adm .arow .anm', x => x.map(e => e.textContent)); ok(rowsOrder[0].includes('ഫൈസൽ') && rowsOrder[1].includes('സിയാദ്'), 'admin list in press order: ' + rowsOrder.join(' → '));
  await H.shot(A, 'v3-mp-23-admin-order.png', true);
  const pid = await P.evaluate(() => ZRR.S.me), sid = await S.evaluate(() => ZRR.S.me);
  await A.click(`[data-act=mark][data-id="${sid}"][data-v="1"]`); await A.waitForTimeout(600);
  ok((await H.st(S)).phase === 'q', 'one mark: round still open');
  await A.click(`[data-act=mark][data-id="${pid}"][data-v="1"]`); await A.waitForTimeout(800);
  ok((await H.st(P)).phase === 'q', 'all marked: still waiting for the admin result button');
  await A.click('[data-act=resolve]');
  s = await H.until(P, s => s.phase === 'rev', 8000); const sS = await H.st(S);
  ok(s.res.k === 'ok' && s.res.d === 5 && sS.res.d === 4, 'first correct press +5 (ഫൈസൽ), second +4 (സിയാദ്)');
  await P.waitForTimeout(500); await H.shot(P, 'v3-mp-24-player-result.png');
  // round 2: S answers, P silent; P reloads (app closed) and comes back; admin skips the silent one
  s = await H.until(S, s => s.phase === 'q' && s.r === 1, 10000);
  await S.click(`[data-act=ans][data-i="${(await H.correct(S) + 1) % 4}"]`);
  await P.reload(); s = await H.until(P, s => s.phase === 'q' && s.r === 1, 15000); ok(s.r === 1, 'player reloads and rejoins the live question');
  await A.waitForTimeout(800); await A.click(`[data-act=mark][data-id="${sid}"][data-v="2"]`); await A.waitForTimeout(500);
  ok(await A.$eval('[data-act=resolve]', x => x.disabled), 'cannot show the result while someone has not answered');
  A.once('dialog', d => d.accept()); await A.click('[data-act=skip]'); await A.waitForTimeout(600);
  await A.click('[data-act=resolve]');
  s = await H.until(S, s => s.phase === 'rev', 8000); const sP = await H.st(P);
  ok(s.res.k === 'wrong' && s.car.pit === 1, 'admin wrong → സിയാദ് pit stop');
  ok(sP.res.k === 'na' && sP.car.d === 5 && !sP.car.pit, 'skipped (no answer): car waits, no pit');
  // old app version rooms are refused
  const old = await S.evaluate(() => firebase.database().ref('rallyRooms/OLD111').set({ v: 1, code: 'OLD111', host: 'x', createdAt: Date.now(), status: 'lobby', players: { x: { name: 'x' } } }).then(() => 'written', () => 'denied'));
  ok(old === 'denied', 'old v2 app rooms (v:1) are refused by the rules');
  const errs = [].concat(S.errs, P.errs, A.errs); ok(errs.length === 0, 'no page errors ' + JSON.stringify(errs));
  await b.close(); H.done();
})();
