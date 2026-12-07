// v4.1 against the Firebase emulator: a set = 6 games of 5 questions. Set + game picker (games without 5 questions are greyed),
// a room plays one game, score card shows set + game, «▶ അടുത്ത കളി» opens the next game in the SAME room, removed winners come
// back by themselves, second game's card + standing are saved (several games in one room).
const H = require('./_h'); const { ok } = H;
const TS = { '.sv': 'timestamp' };
let PAGES = [];
process.on('unhandledRejection', e => { console.log('ERR', e.message.split('\n')[0]); PAGES.forEach((p, i) => console.log('page', i, JSON.stringify(p.errs))); process.exit(1); });
(async () => {
  await H.resetDb();
  const k = H.hash(H.TEST_PIN), seed = {};
  const q = (n, i, sl) => { const id = '-G' + n + String(i).padStart(2, '0'); seed['rallyQ/' + n + '/' + id] = { q: 'സെറ്റ് ' + n + ' ചോദ്യം ' + (i + 1), o: ['ഒന്ന്', 'രണ്ട്', 'മൂന്ന്', 'നാല്'], a: (i + n) % 4, t: 1, sl: String(sl) }; seed['rallySlot/' + n + '/' + sl] = id; };
  for (let i = 0; i < 30; i++) q(3, i, i);   // set 3: 30/30 -> 6 games
  for (let i = 0; i < 18; i++) q(4, i, i);   // set 4: 18/30 -> games 1-3 playable, game 4 has 3/5
  ok((await H.rest('PATCH', '', seed, true)).ok, 'data: set 3 = 30/30, set 4 = 18/30 (like the live app)');
  const b = await H.browser();
  const A = await H.phone(b, { admin: true }), P1 = await H.phone(b), P2 = await H.phone(b); PAGES = [A, P1, P2];
  A.on('dialog', d => d.accept());
  const S4 = 'OPTIONAL QUESTIONS 4';
  // ---- picker on the home screen: set, then game; games without 5 questions are greyed and cannot be chosen
  await A.goto(H.BASE); await A.waitForTimeout(1500);
  await A.click(`[data-act=homeSet][data-set="${S4}"]`); await A.waitForTimeout(400);
  const off = await A.$$('#home .gmbtn.off'), on = await A.$$('#home .gmbtn:not(.off)');
  ok(off.length === 3 && on.length === 3 && (await Promise.all(off.map(x => x.isDisabled()))).every(Boolean), 'set 4 (18/30): games 1-3 can be chosen, games 4-6 are greyed and disabled');
  ok(/3\/5/.test(await off[0].textContent()) && /0\/5/.test(await off[1].textContent()), 'greyed game shows how many questions it has (3/5)');
  await A.evaluate(() => document.querySelector('#home .gmbtn.off').click()); await A.waitForTimeout(200);
  ok(await A.evaluate(() => ZRR.S.homeGm) === 1, 'tapping a greyed game does nothing');
  const sets = await A.textContent('#home .joinf ~ .card');
  await A.click('#home [data-act=homeGame][data-gm="2"]'); await A.waitForTimeout(300);
  ok(await A.evaluate(() => ZRR.S.homeSet === 'OPTIONAL QUESTIONS 4' && ZRR.S.homeGm === 2), 'admin picks set 4, game 2');
  await A.evaluate(() => { const c = [...document.querySelectorAll('#home .card')].find(x => x.querySelector('#soloBots')); c.scrollIntoView(); });
  await H.hideToast(A);
  const soloCard = A.locator('#home .card', { has: A.locator('#soloBots') }); await soloCard.screenshot({ path: H.SH + 'v41-01-set-game-picker-greyed.png' });
  // set 3 (30/30): all six games
  await A.click('#home [data-act=homeSet][data-set="OPTIONAL QUESTIONS 3"]'); await A.waitForTimeout(300);
  ok((await A.$$('#home .gmbtn.off')).length === 0, 'set 3 (30/30): all 6 games can be chosen');
  await A.click(`#home [data-act=homeSet][data-set="${S4}"]`); await A.click('#home [data-act=homeGame][data-gm="2"]');
  // ---- room on set 4 / game 2
  await A.fill('#nameIn', 'അൻവർ'); await A.click('[data-act=create]'); await A.waitForSelector('.code', { timeout: 15000 });
  const code = (await A.textContent('.code')).trim();
  ok(await A.evaluate(() => ZRR.S.room.set === 'OPTIONAL QUESTIONS 4' && ZRR.S.room.gm === 2), 'new room starts on the chosen set and game (4 · game 2)');
  const join = async (pg, name, ph) => { await pg.goto(H.BASE + '?room=' + code); await pg.waitForTimeout(600); await pg.fill('#nameIn', name); await pg.fill('#phoneIn', ph); await pg.click('[data-act=join]'); await pg.waitForSelector('.code'); };
  await join(P1, 'റമീസ്', '9847011111'); await join(P2, 'സലീം', '9847022222');
  await A.waitForTimeout(1000);
  ok((await A.$$('#lobby .gmbtn.off')).length === 3 && /സെറ്റ് 4 · കളി 2/.test(await A.textContent('#lobby')), 'lobby: same picker, greyed games, «സെറ്റ് 4 · കളി 2»');
  await H.hideToast(A);
  await A.locator('#lobby .card', { has: A.locator('.gmgrp') }).screenshot({ path: H.SH + 'v41-02-lobby-set-game-picker.png' });
  await A.click('#lobby [data-act=roomGame][data-gm="3"]'); await A.waitForTimeout(600);
  ok(await A.evaluate(() => ZRR.S.room.gm) === 3 && await P1.evaluate(() => ZRR.S.room.gm) === 3, 'admin changes the game in the lobby (3); players see it');
  await A.click('#lobby [data-act=roomGame][data-gm="2"]'); await A.waitForTimeout(600);
  const rid = await P1.evaluate(() => ZRR.S.me), sid = await P2.evaluate(() => ZRR.S.me);
  const playGame = async () => {
    for (let rd = 0; rd < 5; rd++) {
      await Promise.all([P1, P2].map(p => p.waitForSelector('[data-act=ans]', { timeout: 15000 })));
      await P1.waitForTimeout(4000);
      await Promise.all([P1, P2].map(async p => p.click(`[data-act=ans][data-i="${await H.correct(p)}"]`)));
      await H.until(A, s => s.q.length === 2, 8000);
      for (let i = 0; i < 2; i++) { const head = await A.evaluate(() => ZRR.E.queue(ZRR.S.room)[0]); await A.click(`[data-act=mark][data-id="${head}"][data-v="1"]`); await A.waitForFunction(h => !ZRR.E.answered(ZRR.S.room, h), head, { timeout: 8000 }); }
    }
  };
  const want = async g => A.evaluate(([s, g]) => ZRR.E.gameRefs(ZRR.qs(), s, g).map(x => x.ref).sort().join(), [S4, g]);
  // ---- game 2
  await A.click('[data-act=start]'); await H.until(P1, s => s.phase === 'q', 15000);
  ok(await A.evaluate(w => ZRR.S.room.g.gm === 2 && ZRR.S.room.g.qo.length === 5 && ZRR.S.room.g.qo.slice().sort().join() === w, await want(2)) && await P1.evaluate(() => ZRR.S.room.g.qo.join()) === await P2.evaluate(() => ZRR.S.room.g.qo.join()), 'race = the 5 questions of set 4 game 2 (6-10), same for both players');
  ok(/സെറ്റ് 4 · കളി 2 · ചോദ്യം 1\/5/.test(await P1.textContent('#lapline')), 'player sees «സെറ്റ് 4 · കളി 2 · ചോദ്യം 1/5»');
  await playGame();
  const cs = await A.evaluate(([a, b]) => [ZRR.S.room.g.cars[a], ZRR.S.room.g.cars[b]], [rid, sid]);
  ok(cs.every(x => x.q === 5 && x.mk === x.d && x.mk >= 5), 'both completed after their 5 questions (marks = steps): ' + cs.map(x => x.mk));
  ok(await A.evaluate(() => ZRR.S.room.status) === 'racing' && (await A.$$('#adm [data-act=win]')).length === 2, 'race goes on; admin has «🏆 വിജയി» for both');
  await A.click(`[data-act=win][data-id="${sid}"]`); await A.waitForTimeout(1200);
  await A.click(`[data-act=win][data-id="${rid}"]`); await A.waitForSelector('#result .scard', { timeout: 10000 }); await A.waitForSelector('#result .card.ok >> nth=1', { timeout: 10000 }); await A.waitForTimeout(1500);
  ok(/സെറ്റ് 4 · കളി 2/.test(await A.textContent('#result .scard h3')) && /സെറ്റ് 4 · കളി 2/.test(await A.textContent('#result .gtag')), 'score card shows set 4 · game 2');
  let cards = (await H.rest('GET', 'rallyCards/' + k, undefined, true)).v || {}; let ck = Object.keys(cards);
  ok(ck.length === 1 && cards[ck[0]].set === S4 && cards[ck[0]].gm === 2 && cards[ck[0]].code === code && cards[ck[0]].t > 1e12 && cards[ck[0]].rows.length === 2 && cards[ck[0]].rows[0].n === 'സലീം', 'card saved with set, game, date/time, room code; place 1 = first 🏆');
  let stp = (await H.rest('GET', 'rallyStand/' + k + '/p', undefined, true)).v || {};
  ok(stp['9847011111'].m === cs[0].mk && stp['9847011111'].c === 1 && stp['9847022222'].m === cs[1].mk, 'standing: game 2 marks added');
  await H.shot(A, 'v41-03-score-card-set-game.png', true);
  ok(await P1.evaluate(() => ZRR.S.view === 'won' && !ZRR.S.room && !!ZRR.S.ref) && /അടുത്ത കളി/.test(await P1.textContent('#editor')), 'removed winner: place screen, still listening, «അടുത്ത കളി തുടങ്ങുമ്പോൾ തനിയെ തിരികെ വരും»');
  await H.shot(P1, 'v41-04-winner-waits-next-game.png');
  // ---- ▶ next game
  ok(/കളി 3/.test(await A.textContent('#nextBtn')), 'admin button «▶ അടുത്ത കളി (സെറ്റ് 4 · കളി 3)»');
  await A.evaluate(() => document.querySelector('#nextBtn').scrollIntoView({ block: 'center' })); await H.hideToast(A);
  await A.screenshot({ path: H.SH + 'v41-05-next-game-button.png' });
  await A.click('#nextBtn');
  await A.waitForFunction(() => ZRR.S.room && ZRR.S.room.status === 'lobby' && ZRR.S.room.gm === 3, null, { timeout: 8000 });
  ok(await A.evaluate(() => ZRR.S.room.set === 'OPTIONAL QUESTIONS 4'), 'same room, same code: lobby on set 4 · game 3 (next playable game)');
  for (const p of [P1, P2]) await p.waitForFunction(() => ZRR.S.room && ZRR.S.room.status === 'lobby' && ZRR.S.room.players[ZRR.S.me] && ZRR.S.room.players[ZRR.S.me].role === 'r', null, { timeout: 12000 });
  ok(await P1.evaluate(() => ZRR.S.code) === code && await P2.evaluate(() => ZRR.S.view !== 'won'), 'both removed winners came back as racers by themselves (no code typed)');
  ok(await A.evaluate(() => ZRR.E.racerIds(ZRR.S.room).length) === 2, 'lobby shows 2 racers again');
  await A.click('[data-act=start]'); await H.until(P1, s => s.phase === 'q', 15000);
  ok(await A.evaluate(w => ZRR.S.room.g.gm === 3 && ZRR.S.room.g.qo.slice().sort().join() === w, await want(3)), 'game 3 = the 5 questions 11-15 of set 4');
  await playGame();
  const cs3 = await A.evaluate(([a, b]) => [ZRR.S.room.g.cars[a].mk, ZRR.S.room.g.cars[b].mk], [rid, sid]);
  await A.click(`[data-act=win][data-id="${rid}"]`); await A.waitForTimeout(1200);
  await A.click(`[data-act=win][data-id="${sid}"]`); await A.waitForSelector('#result .scard', { timeout: 10000 }); await A.waitForSelector('#result .card.ok >> nth=1', { timeout: 10000 }); await A.waitForTimeout(1500);
  cards = (await H.rest('GET', 'rallyCards/' + k, undefined, true)).v || {}; ck = Object.keys(cards);
  ok(ck.length === 2 && ck.some(x => cards[x].gm === 3 && cards[x].set === S4 && cards[x].code === code && cards[x].rows[0].n === 'റമീസ്'), 'second game: second score card saved (same room code, game 3)');
  stp = (await H.rest('GET', 'rallyStand/' + k + '/p', undefined, true)).v || {};
  ok(stp['9847011111'].m === cs[0].mk + cs3[0] && stp['9847011111'].c === 2 && stp['9847022222'].m === cs[1].mk + cs3[1] && stp['9847022222'].c === 2, 'standing = game 2 + game 3 marks, 2 games each (several games in one room): ' + stp['9847011111'].m);
  ok(await A.evaluate(() => ZRR.S.room.g.sv === 1 && !!ZRR.S.room.g.cs), 'game 3 marked saved (card + standing, never twice)');
  // game 3 is the last playable game of set 4: no next game, admin chooses in the lobby
  ok(/ഈ സെറ്റിൽ ഇനി കളിക്കാൻ പറ്റുന്ന കളി ഇല്ല/.test(await A.textContent('#result')), 'last playable game of the set: button says the admin chooses another set / game');
  await A.click('#result [data-act=view][data-v=cards]'); await A.waitForSelector('.cardrow'); await A.waitForTimeout(500);
  ok(/സെറ്റ് 4 · കളി 3/.test(await A.textContent('#editor')) && /സെറ്റ് 4 · കളി 2/.test(await A.textContent('#editor')), 'old score cards list shows set + game');
  await H.shot(A, 'v41-06-old-cards-set-game.png');
  const errs = [].concat(A.errs, P1.errs, P2.errs); ok(errs.length === 0, 'no page errors ' + JSON.stringify(errs.slice(0, 3)));
  await b.close(); H.done();
})();
