// 11 racers + admin (no car) + 1 extra (spectator) in one room, against the emulator. All answer at once; the admin
// decides them one by one in answer order.
const H = require('./_h'); const { ok } = H;
(async () => {
  await H.resetDb();
  const b = await H.browser(); const pages = [];
  for (let i = 0; i < 13; i++) pages.push(await H.phone(b, { admin: i === 0, dsf: i === 0 ? 2 : 1 }));
  const A = pages[0];
  await A.goto(H.BASE); await A.fill('#nameIn', 'അൻവർ'); await A.click('[data-act=create]'); await A.waitForSelector('.code', { timeout: 15000 });
  const code = (await A.textContent('.code')).trim(); ok((await H.st(A)).adm === (await A.evaluate(() => ZRR.S.me)), 'admin phone creates the room as admin');
  const names = ['സിയാദ്', 'ഫൈസൽ', 'റാഷിദ്', 'നൗഷാദ്', 'ഷമീർ', 'അജ്മൽ', 'ജാബിർ', 'ഹാരിസ്', 'സലീം', 'മുനീർ', 'റമീസ്', 'അധിക'];
  for (let i = 1; i < 13; i++) { const p = pages[i]; await p.goto(H.BASE + '?room=' + code); await p.fill('#nameIn', names[i - 1]); await p.fill('#phoneIn', String(9800000000 + i)); await p.click('[data-act=join]'); await p.waitForSelector('.code', { timeout: 15000 }); await p.waitForTimeout(250); }
  await A.waitForTimeout(2500);
  ok((await A.textContent('#lobby')).includes('(11/11)'), 'lobby shows 11/11 racers (admin not counted)');
  ok((await H.st(pages[12])).role === 's', '13th person is a spectator');
  await A.click('[data-act=start]');
  let s = await H.until(A, s => s.phase === 'q', 15000); ok(s.n === 11 && !(await A.evaluate(() => ZRR.S.room.g.cars[ZRR.S.me])), 'race with 11 cars, admin has no car');
  // everyone thinks ~12 s, so each answer gives the admin a ~12 s window (window = time taken to answer)
  await Promise.all(pages.slice(1, 12).map(async p => { await H.until(p, s => s.phase === 'q', 10000); await p.waitForSelector('[data-act=ans]', { timeout: 10000 }); await p.waitForTimeout(12000); return p.evaluate(() => { const a = ZRR.E.questionFor(ZRR.S.room, ZRR.S.me, ZRR.qs()).q.a; document.querySelector('[data-act=ans][data-i="' + a + '"]').click(); }); }));
  for (let i = 0; i < 150; i++) { if ((await H.st(A)).q.length === 11) break; await A.waitForTimeout(200); }
  const q = (await H.st(A)).q; ok(q.length === 11, 'all 11 simultaneous answers arrived; queue in answer order');
  for (const [k, id] of q.entries()) {
    const shown = await A.$$eval('#adm .nextp[data-id]', x => x.map(e => e.dataset.id)); if (shown.length !== 1 || shown[0] !== id) { ok(false, 'step ' + k + ': expected only ' + id + ', saw ' + shown); break; }
    await A.click(`[data-act=mark][data-id="${id}"][data-v="1"]`); await A.waitForFunction(id => !ZRR.E.answered(ZRR.S.room, id), id, { timeout: 5000 });
  }
  const mk = await A.evaluate(q => q.map(id => ZRR.S.room.g.cars[id].mk), q);
  ok(mk.join() === '5,3,2,1,1,1,1,1,1,1,1', 'one at a time in answer order; marks 5,3,2 then 1: ' + mk.join());
  ok(await A.evaluate(() => ZRR.S.room.g.order.every(id => ZRR.S.room.g.cars[id].q === 1 && ZRR.S.room.g.cars[id].d === ZRR.S.room.g.cars[id].mk)), 'each moved by its marks (one score) to question 2');
  await A.waitForTimeout(500); await H.shot(A, 'v4-13-11-cars-admin.png', true);
  const errs = pages.reduce((a, p) => a.concat(p.errs), []); ok(errs.length === 0, 'no page errors ' + JSON.stringify(errs.slice(0, 3)));
  await b.close(); H.done();
})();
