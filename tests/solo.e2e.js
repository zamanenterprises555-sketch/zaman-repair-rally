// Solo v4 (same idea as v3.2; one score: marks = steps; no verify window in solo) (my car + computer cars, I am the admin, no phone number needed);
// the admin screen shows one person at a time in answer order; marks 5/3/2/1, wrong = 0.
const H = require('./_h'); const { ok } = H;
(async () => {
  await H.resetDb();
  const b = await H.browser(); const p = await H.phone(b, { dsf: 2 });
  const car = id => p.evaluate(id => { const c = ZRR.S.room.g.cars[id]; return { d: c.d, q: c.q, pit: c.pit, mk: c.mk || 0, ans: ZRR.E.answered(ZRR.S.room, id) }; }, id);
  await p.goto(H.BASE); await p.waitForTimeout(1200);
  const order = await p.evaluate(() => [...document.querySelectorAll('#home .card')].map(c => c.className + ':' + (c.querySelector('h3') || {}).textContent));
  ok(/addq/.test(order[0]) && /ചോദ്യം ചേർക്കുക/.test(order[0]), 'home: «ചോദ്യം ചേർക്കുക» is the first card');
  ok(await p.evaluate(() => ZRR.V === '4.2.0'), 'app version 4.2.0');
  ok(!!(await p.$('#phoneIn')), 'home: name + mobile number fields');
  await H.shot(p, 'v4-10-home.png');
  await p.fill('#nameIn', 'അൻവർ'); await p.fill('#phoneIn', ''); await p.selectOption('#soloBots', '3'); await p.click('[data-act=solo]');
  let s = await H.until(p, s => s.phase === 'q', 8000); ok(s.phase === 'q' && s.n === 4, 'solo works without a phone number: my car + 3 computer cars');
  ok((await p.$$('[data-act=ans]')).length === 4 && !(await p.$('.ring')), 'question open, no timer');
  await p.click(`[data-act=ans][data-i="${await H.correct(p)}"]`); await p.waitForTimeout(300);
  ok(/അനുവാദം കാത്തിരിക്കുന്നു/.test(await p.textContent('#panel')), 'after answering: «അനുവാദം കാത്തിരിക്കുന്നു»');
  ok((await p.$$('#adm .nextp[data-id]')).length === 1 && (await p.getAttribute('#adm .nextp[data-id]', 'data-id')) === s.me, 'solo admin screen: only the first answerer (me)');
  await p.click(`[data-act=mark][data-id="${s.me}"][data-v="1"]`); await p.waitForTimeout(300);
  let m = await car(s.me); ok(m.d === 5 && m.q === 1 && m.mk === 5, 'I approved myself: +5, question 2, 5 marks');
  for (let i = 0; i < 200; i++) { if ((await H.st(p)).q.length === 3) break; await p.waitForTimeout(150); }
  const q = (await H.st(p)).q; ok(q.length === 3, 'all 3 computer cars answered (varied delays)');
  ok((await p.$$('#adm .nextp[data-id]')).length === 1 && (await p.getAttribute('#adm .nextp[data-id]', 'data-id')) === q[0], 'only the earliest computer car is shown');
  await H.shot(p, 'v4-11-solo-admin-one-at-a-time.png', true);
  await p.click(`[data-act=mark][data-id="${q[0]}"][data-v="1"]`); await p.waitForTimeout(250);
  await p.click(`[data-act=mark][data-id="${q[1]}"][data-v="2"]`); await p.waitForTimeout(250);
  await p.click(`[data-act=mark][data-id="${q[2]}"][data-v="1"]`); await p.waitForTimeout(250);
  const mk = await Promise.all(q.map(car)); ok(mk[0].mk === 3 && mk[1].mk === 0 && mk[1].pit === 1 && mk[2].mk === 2 && mk[0].d === 3 && mk[2].d === 2, 'computer cars in answer order: ശരി 3, തെറ്റ് 0 (pit), ശരി 2 (steps = marks)');
  ok(!(await p.$('#adm .vwin')), 'solo: no verify-window countdown');
  // repair gives no marks
  await p.click(`[data-act=ans][data-i="${(await H.correct(p) + 1) % 4}"]`); await p.waitForTimeout(250);
  await p.click(`[data-act=mark][data-id="${s.me}"][data-v="2"]`); await p.waitForTimeout(300);
  await p.click(`[data-act=ans][data-i="${await H.correct(p)}"]`); await p.waitForTimeout(250);
  const head = (await H.st(p)).q[0]; if (head !== s.me) { for (const id of (await H.st(p)).q) { if (id === s.me) break; await p.click(`[data-act=mark][data-id="${id}"][data-v="1"]`); await p.waitForTimeout(250); } }
  await p.click(`[data-act=mark][data-id="${s.me}"][data-v="1"]`); await p.waitForTimeout(300);
  m = await car(s.me); ok(m.pit === 0 && m.q === 2 && m.mk === 5, 'my repair approved: back on track, no marks for the repair');
  await p.evaluate(() => document.querySelector('#board').scrollIntoView()); await H.hideToast(p); await p.screenshot({ path: H.SH + 'v4-12-solo-track.png' });
  const errs = p.errs.filter(e => !/firebase|emulator/i.test(e)); ok(errs.length === 0, 'no page errors ' + JSON.stringify(errs));
  await b.close(); H.done();
})();
