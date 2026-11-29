// Solo v3: no timer, my car + computer cars, I am the admin and mark every car.  NODE_PATH=... PWX=... node tests/solo.e2e.js
const H = require('./_h'); const { ok } = H;
(async () => {
  await H.resetDb();
  const b = await H.browser(); const p = await H.phone(b, { dsf: 3 });
  await p.goto(H.BASE); await p.waitForTimeout(1200);
  const order = await p.evaluate(() => [...document.querySelectorAll('#home .card')].map(c => c.className + ':' + (c.querySelector('h3') || {}).textContent));
  ok(/addq/.test(order[0]) && /ചോദ്യം ചേർക്കുക/.test(order[0]), 'home: «ചോദ്യം ചേർക്കുക» is the first card, before create / join / solo');
  ok(await p.evaluate(() => ZRR.V === '3.0.0'), 'app version 3.0.0');
  await H.shot(p, 'v3-01-home.png');
  await p.fill('#nameIn', 'അൻവർ'); await p.selectOption('#soloBots', '3'); await p.click('[data-act=solo]');
  let s = await H.until(p, s => s.phase === 'q', 8000); ok(s.phase === 'q' && s.n === 4, 'solo: my car + 3 computer cars');
  ok(!(await p.$('.ring')) && !(await p.$('.readbox')) && !(await p.$('#tnum')), 'no timer ring, no «വായിക്കൂ» reading countdown');
  ok((await p.$$('[data-act=ans]')).length === 4, 'answers open immediately');
  const t0 = Date.now(); await p.waitForTimeout(1500);
  const early = await p.evaluate(() => Object.keys(ZRR.S.room.g.ans).length); ok(early === 0, 'computer cars do not answer instantly (none in 1.5 s)');
  ok(await p.evaluate(() => /ആദ്യം നിങ്ങളുടെ ഉത്തരം/.test(document.querySelector('#adm').textContent)), 'admin list hidden until I answer (no spoiler)');
  await H.shot(p, 'v3-02-solo-question-no-timer.png');
  // wait 12 s without answering: still the same question (no time limit)
  await p.waitForTimeout(10500); s = await H.st(p); ok(s.phase === 'q' && s.r === 0, 'no time-out: question still open after 12 s');
  const a = await H.correct(p); await p.click(`[data-act=ans][data-i="${a}"]`); await p.waitForTimeout(400);
  ok(/അനുവാദം കാത്തിരിക്കുന്നു/.test(await p.textContent('#panel')), 'after answering: «അനുവാദം കാത്തിരിക്കുന്നു»');
  ok((await H.st(p)).car.d === 0, 'answer does not move the car');
  await H.shot(p, 'v3-03-solo-waiting-permission.png');
  s = await H.until(p, () => true); const allIn = async () => p.evaluate(() => ZRR.E.allAnswered(ZRR.S.room));
  for (let i = 0; i < 160 && !(await allIn()); i++) await p.waitForTimeout(150);
  const times = await p.evaluate(() => { const g = ZRR.S.room.g; return g.order.filter(id => ZRR.S.room.players[id].bot).map(id => g.ans[id].at - g.qAt); });
  ok(times.every(x => x >= 2400) && Math.max(...times) - Math.min(...times) > 300, 'bots answered after varied delays: ' + times.map(x => (x / 1000).toFixed(1) + 's').join(', '));
  ok(await p.$eval('[data-act=resolve]', x => x.disabled), '«ഫലം കാണിക്കുക» disabled until every car is marked');
  const first = await p.evaluate(() => { const po = ZRR.E.pressOrder(ZRR.S.room, ZRR.qs()); return po.firstOk && ZRR.S.room.players[po.firstOk].name; });
  ok(first && (await p.textContent('.first')).includes(first), 'admin sees who pressed correct first: ' + first);
  await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('#adm').scrollIntoView()); await p.screenshot({ path: H.SH + 'v3-04-admin-order.png' });
  await H.shot(p, 'v3-04b-admin-order-full.png', true);
  // mark each row by the app answer, then make one bot wrong by hand
  const rows = await p.evaluate(() => ZRR.E.pressOrder(ZRR.S.room, ZRR.qs()).list.map(e => ({ id: e.id, appOk: e.appOk })));
  for (const r of rows) await p.click(`[data-act=mark][data-id="${r.id}"][data-v="${r.appOk ? 1 : 2}"]`);
  await p.waitForTimeout(200);
  ok(!(await p.$eval('[data-act=resolve]', x => x.disabled)), 'all marked: «ഫലം കാണിക്കുക» enabled');
  ok((await H.st(p)).phase === 'q', 'still waiting for the admin to press the result button');
  await p.evaluate(() => document.querySelector('#adm').scrollIntoView()); await p.screenshot({ path: H.SH + 'v3-05-admin-marked.png' });
  await p.click('[data-act=resolve]');
  s = await H.until(p, s => s.phase === 'rev', 3000); ok(s.phase === 'rev', 'result shown only after the admin pressed it');
  const res = await p.evaluate(() => { const g = ZRR.S.room.g; return g.order.map(id => ({ id, k: g.res[id].k, d: g.res[id].d, o: g.res[id].o })); });
  const movers = res.filter(x => x.k === 'ok').sort((x, y) => x.o - y.o);
  ok(movers.every((x, i) => x.d === ([5, 4, 3][i] || 2)), 'steps by order of correct press: ' + movers.map(x => x.o + ':+' + x.d).join(' '));
  ok(res.filter(x => x.k === 'wrong').every(x => x.d === 0), 'wrong = pit stop, no move');
  await p.waitForTimeout(500); await H.shot(p, 'v3-06-solo-result.png');
  // next round arrives by itself after the reveal; play 3 more quick rounds with a forced wrong for my car
  s = await H.until(p, s => s.phase === 'q' && s.r === 1, 8000); ok(s.r === 1, 'next question after the reveal');
  const w = (await H.correct(p) + 1) % 4; await p.click(`[data-act=ans][data-i="${w}"]`);
  await p.evaluate(() => { const g = ZRR.S.room.g; g.order.forEach(id => { if (ZRR.S.room.players[id].bot && !ZRR.E.answered(ZRR.S.room, id)) { const x = ZRR.E.questionFor(ZRR.S.room, id, ZRR.qs()); ZRR.dispatch({ type: 'answer', pid: id, i: x.q.a, t: 1, at: Date.now() }, true); } }); });
  await p.waitForTimeout(300); await p.click('[data-act=markApp]'); await p.waitForTimeout(300); await p.click('[data-act=resolve]');
  s = await H.until(p, s => s.phase === 'rev', 3000); ok(s.res.k === 'wrong' && s.car.pit === 1, 'my wrong answer marked wrong → pit stop');
  s = await H.until(p, s => s.phase === 'q' && s.r === 2, 8000);
  ok(/പിറ്റ് സ്റ്റോപ്പ്/.test(await p.textContent('#panel')), 'pit repair question shown');
  const errs = p.errs.filter(e => !/firebase|emulator/i.test(e)); ok(errs.length === 0, 'no page errors ' + JSON.stringify(errs));
  await b.close(); H.done();
})();
