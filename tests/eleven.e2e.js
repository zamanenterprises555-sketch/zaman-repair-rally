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
  for (let i = 0; i < 60; i++) { if (await A.evaluate(() => ZRR.E.allAnswered(ZRR.S.room))) break; await A.waitForTimeout(200); }
  ok(await A.evaluate(() => ZRR.E.allAnswered(ZRR.S.room)), 'all 11 simultaneous answers arrived');
  await A.waitForSelector('[data-act=markApp]'); await A.click('[data-act=markApp]');
  for (let i = 0; i < 60; i++) { if (await A.evaluate(() => ZRR.E.allMarked(ZRR.S.room))) break; await A.waitForTimeout(200); }
  await A.waitForTimeout(400); await A.click('[data-act=resolve]');
  s = await H.until(A, s => s.phase === 'rev', 15000);
  const res = await A.evaluate(() => { const g = ZRR.S.room.g; return g.order.map(id => g.res[id]).filter(x => x.k === 'ok').sort((x, y) => x.o - y.o).map(x => x.d); });
  ok(res.length === 11 && res.join() === '5,4,3,2,2,2,2,2,2,2,2', 'all 11 counted, steps by press order: ' + res.join(','));
  await A.waitForTimeout(500); await H.shot(A, 'v3-mp-25-11-cars-result.png');
  const errs = pages.reduce((a, p) => a.concat(p.errs), []); ok(errs.length === 0, 'no page errors ' + JSON.stringify(errs.slice(0, 3)));
  await b.close(); H.done();
})();
