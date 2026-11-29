// 11 racers + 1 extra (spectator) in one room, admin racing too, against the emulator.
const H = require('./_h'); const { ok } = H;
(async () => {
  await H.resetDb();
  const b = await H.browser(); const pages = [];
  for (let i = 0; i < 12; i++) pages.push(await H.phone(b, { admin: i === 0, dsf: i === 0 ? 2 : 1 }));
  const A = pages[0];
  await A.goto(H.BASE); await A.fill('#nameIn', 'അൻവർ'); await A.click('[data-act=create]'); await A.waitForSelector('.code', { timeout: 15000 });
  const code = (await A.textContent('.code')).trim(); ok((await H.st(A)).adm === (await A.evaluate(() => ZRR.S.me)), 'admin phone creates the room as admin');
  const names = ['സിയാദ്', 'ഫൈസൽ', 'റാഷിദ്', 'നൗഷാദ്', 'ഷമീർ', 'അജ്മൽ', 'ജാബിർ', 'ഹാരിസ്', 'സലീം', 'മുനീർ', 'അധിക'];
  for (let i = 1; i < 12; i++) { const p = pages[i]; await p.goto(H.BASE + '?room=' + code); await p.fill('#nameIn', names[i - 1]); await p.click('[data-act=join]'); await p.waitForSelector('.code', { timeout: 15000 }); await p.waitForTimeout(250); }
  await A.waitForTimeout(2500);
  ok((await A.textContent('#lobby')).includes('(11/11)'), 'lobby shows 11/11 racers');
  ok((await H.st(pages[11])).role === 's', '12th person is a spectator');
  await A.click('[data-act=start]');
  let s = await H.until(A, s => s.phase === 'q', 15000); ok(s.n === 11, 'race with 11 cars');
  await Promise.all(pages.slice(0, 11).map(async p => { await H.until(p, s => s.phase === 'q', 10000); await p.waitForSelector('[data-act=ans]', { timeout: 10000 }); return p.evaluate(() => { const a = ZRR.E.questionFor(ZRR.S.room, ZRR.S.me, ZRR.qs()).q.a; document.querySelector('[data-act=ans][data-i="' + a + '"]').click(); }); }));
  for (let i = 0; i < 60; i++) { if (await A.evaluate(() => Object.keys(ZRR.S.room.g.ans).length === 11)) break; await A.waitForTimeout(200); }
  ok(await A.evaluate(() => Object.keys(ZRR.S.room.g.ans).length === 11), 'all 11 simultaneous answers arrived');
  const ids = await A.evaluate(() => ZRR.S.room.g.order);
  // approve them one by one (admin racing too: he answered first above); each one alone moves to question 2
  for (const [k, id] of ids.entries()) {
    await A.waitForSelector(`[data-act=mark][data-id="${id}"][data-v="1"]`); await A.click(`[data-act=mark][data-id="${id}"][data-v="1"]`); await A.waitForTimeout(250);
    if (k === 4) { const q = await A.evaluate(() => ZRR.S.room.g.order.map(id => ZRR.S.room.g.cars[id].q)); ok(q.filter(x => x === 1).length === 5 && q.filter(x => x === 0).length === 6, 'after 5 approvals: 5 cars on question 2, 6 still on question 1'); }
  }
  s = await H.until(A, s => true); const qs = await A.evaluate(() => ZRR.S.room.g.order.map(id => ZRR.S.room.g.cars[id].q + ':' + ZRR.S.room.g.cars[id].d));
  ok(qs.every(x => x === '1:5'), 'all 11 approved: each +5 and on question 2');
  await A.waitForTimeout(500); await H.shot(A, 'v3-mp-27-11-cars.png');
  const errs = pages.reduce((a, p) => a.concat(p.errs), []); ok(errs.length === 0, 'no page errors ' + JSON.stringify(errs.slice(0, 3)));
  await b.close(); H.done();
})();
