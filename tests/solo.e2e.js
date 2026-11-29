// Solo v3.1: no timer; my car + computer cars; I am the admin; approving ONE car moves only that car and gives it the next question.
const H = require('./_h'); const { ok } = H;
(async () => {
  await H.resetDb();
  const b = await H.browser(); const p = await H.phone(b, { dsf: 3 });
  const car = id => p.evaluate(id => { const c = ZRR.S.room.g.cars[id]; return { d: c.d, q: c.q, pit: c.pit, ans: ZRR.E.answered(ZRR.S.room, id) }; }, id);
  const botIds = () => p.evaluate(() => ZRR.S.room.g.order.filter(id => ZRR.S.room.players[id].bot));
  const botAnswerNow = (id, right) => p.evaluate(([id, right]) => { const r = ZRR.S.room, c = r.g.cars[id]; if (ZRR.E.answered(r, id)) return; const x = ZRR.E.questionFor(r, id, ZRR.qs()); return ZRR.dispatch({ type: 'answer', pid: id, k: ZRR.E.qkey(c), i: right ? x.q.a : (x.q.a + 1) % 4, t: 1, at: Date.now() }, true); }, [id, right]);
  await p.goto(H.BASE); await p.waitForTimeout(1200);
  const order = await p.evaluate(() => [...document.querySelectorAll('#home .card')].map(c => c.className + ':' + (c.querySelector('h3') || {}).textContent));
  ok(/addq/.test(order[0]) && /ചോദ്യം ചേർക്കുക/.test(order[0]), 'home: «ചോദ്യം ചേർക്കുക» is the first card, before create / join / solo');
  ok(await p.evaluate(() => ZRR.V === '3.1.0'), 'app version 3.1.0');
  await H.shot(p, 'v3-01-home.png');
  await p.fill('#nameIn', 'അൻവർ'); await p.selectOption('#soloBots', '3'); await p.click('[data-act=solo]');
  let s = await H.until(p, s => s.phase === 'q', 8000); ok(s.phase === 'q' && s.n === 4, 'solo: my car + 3 computer cars');
  ok(!(await p.$('.ring')) && !(await p.$('.readbox')) && !(await p.$('#tnum')), 'no timer ring, no «വായിക്കൂ» reading countdown');
  ok((await p.$$('[data-act=ans]')).length === 4, 'answers open immediately');
  await p.waitForTimeout(1500);
  ok(await p.evaluate(() => Object.keys(ZRR.S.room.g.ans).length) === 0, 'computer cars do not answer instantly (none in 1.5 s)');
  ok(/ആദ്യം നിങ്ങളുടെ ഉത്തരം/.test(await p.textContent('#adm')), 'admin: my own question group hidden until I answer');
  await H.shot(p, 'v3-02-solo-question-no-timer.png');
  await p.waitForTimeout(10500); ok((await car(s.me)).q === 0 && (await H.st(p)).phase === 'q', 'no time-out: same question after 12 s');
  const a = await H.correct(p); await p.click(`[data-act=ans][data-i="${a}"]`); await p.waitForTimeout(400);
  ok(/അനുവാദം കാത്തിരിക്കുന്നു/.test(await p.textContent('#panel')), 'after answering: «അനുവാദം കാത്തിരിക്കുന്നു», still on question 1');
  ok((await car(s.me)).d === 0, 'answer does not move the car');
  await H.shot(p, 'v3-03-solo-waiting-permission.png');
  const bots = await botIds();
  for (let i = 0; i < 160; i++) { const n = await p.evaluate(() => Object.keys(ZRR.S.room.g.ans).length); if (n === 4) break; await p.waitForTimeout(150); }
  const times = await p.evaluate(() => { const g = ZRR.S.room.g; return g.order.filter(id => ZRR.S.room.players[id].bot).map(id => g.ans[id].at - g.startAt); });
  ok(times.every(x => x >= 2400) && Math.max(...times) - Math.min(...times) > 300, 'bots answered after varied delays: ' + times.map(x => (x / 1000).toFixed(1) + 's').join(', '));
  const first = await p.evaluate(() => { const g = ZRR.E.adminView(ZRR.S.room, ZRR.qs())[0]; return g.firstOk && ZRR.S.room.players[g.firstOk].name; });
  ok(first && (await p.textContent('#adm .first')).includes(first), 'admin sees who pressed the app-correct option first: ' + first);
  await p.evaluate(() => document.querySelector('#adm').scrollIntoView()); await p.screenshot({ path: H.SH + 'v3-04-admin-order.png' });
  // approve ONLY me
  await p.click(`[data-act=mark][data-id="${s.me}"][data-v="1"]`); await p.waitForTimeout(400);
  let me = await car(s.me); ok(me.d === 5 && me.q === 1 && !me.ans, 'approved: only my car moved +5 and I got question 2 at once');
  const others = await Promise.all(bots.map(car)); ok(others.every(c => c.d === 0 && c.q === 0 && c.ans), 'the 3 computer cars stay on question 1, waiting for a decision');
  ok((await p.textContent('#panel')).includes('ചോദ്യം 2/30') && (await p.$$('[data-act=ans]')).length === 4, 'my screen: result line + question 2 open');
  await H.shot(p, 'v3-05-me-next-question.png');
  // approve one bot, mark another wrong
  await p.click(`[data-act=mark][data-id="${bots[0]}"][data-v="1"]`); await p.waitForTimeout(300);
  await p.click(`[data-act=mark][data-id="${bots[1]}"][data-v="2"]`); await p.waitForTimeout(300);
  const c0 = await car(bots[0]), c1 = await car(bots[1]), c2 = await car(bots[2]);
  ok(c0.q === 1 && c0.d === 5, 'bot 1 approved later: moves, question 2');
  ok(c1.pit === 1 && c1.q === 0 && c1.d === 0, 'bot 2 marked wrong: pit stop, no next question');
  ok(c2.q === 0 && c2.ans, 'bot 3 not decided: stays on question 1');
  const groups = await p.evaluate(() => ZRR.E.adminView(ZRR.S.room, ZRR.qs()).map(g => (g.pit ? 'pit' : 'q' + (g.n + 1)) + ':' + g.list.length));
  ok(groups.includes('q1:1') && groups.includes('q2:2') && groups.includes('pit:1'), 'admin groups by current question: ' + groups.join(' '));
  await H.shot(p, 'v3-06-admin-groups-different-questions.png', true);
  // my wrong answer -> pit -> repair approved -> next question
  const w = (await H.correct(p) + 1) % 4; await p.click(`[data-act=ans][data-i="${w}"]`); await p.waitForTimeout(300);
  await p.click(`[data-act=mark][data-id="${s.me}"][data-v="2"]`); await p.waitForTimeout(400);
  me = await car(s.me); ok(me.pit === 1 && me.q === 1, 'my wrong answer marked wrong → pit stop, still at checkpoint 2');
  ok(/പിറ്റ് സ്റ്റോപ്പ്/.test(await p.textContent('#panel')), 'repair question shown');
  await H.shot(p, 'v3-07-pit-repair.png');
  await p.click(`[data-act=ans][data-i="${await H.correct(p)}"]`); await p.waitForTimeout(300);
  await p.click(`[data-act=mark][data-id="${s.me}"][data-v="1"]`); await p.waitForTimeout(400);
  me = await car(s.me); ok(me.pit === 0 && me.q === 2 && me.d === 5, 'repair approved: back on track, question 3, no move');
  // track shows different positions
  await botAnswerNow(bots[0], true); await p.waitForTimeout(200); await p.click(`[data-act=mark][data-id="${bots[0]}"][data-v="1"]`); await p.waitForTimeout(500);
  await p.click(`[data-act=ans][data-i="${await H.correct(p)}"]`); await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector('#board').scrollIntoView()); await p.screenshot({ path: H.SH + 'v3-08-track-different-positions.png' });
  const errs = p.errs.filter(e => !/firebase|emulator/i.test(e)); ok(errs.length === 0, 'no page errors ' + JSON.stringify(errs));
  await b.close(); H.done();
})();
