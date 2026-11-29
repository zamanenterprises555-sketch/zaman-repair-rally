// node tests/engine.test.js   (v3 rules: no time limit, admin marks every car, order of correct presses)
const E = require('../engine.js'); const fs = require('fs');
const src = fs.readFileSync(__dirname + '/../questions.js', 'utf8'); const BASE = new Function(src + '; return questionSets;')();
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const QS = BASE;
ok(E.setPlayable(QS, 'OPTIONAL QUESTIONS 1') && E.setPlayable(QS, 'OPTIONAL QUESTIONS 2'), 'both cricket sets are playable');
ok(E.READ_MS === 0 && E.stepsFor === undefined && E.GRACE_MS === undefined, 'no reading time, no answer time limit in the engine');
let t = 1000; let room = E.newRoom({ code: 'ABC234', pid: 'h', name: 'H', now: t });
ok(room.v === 4 && !room.adm, 'room v4, no admin yet');
const act = (a, by) => { const r = E.reduce(room, Object.assign({ by, now: t }, a), QS); if (!r.error) room = r.room; return r; };
for (let i = 1; i <= 12; i++) act({ type: 'join', pid: 'p' + i, name: 'P' + i }, 'p' + i);
ok(E.racerIds(room).length === 11, '11 racers max, 12th joins as spectator: ' + E.racerIds(room).length);
ok(room.players.p11.role === 's' && room.players.p12.role === 's', 'extra players are spectators');
ok(new Set(E.racerIds(room).map(id => room.players[id].col)).size === 11, '11 distinct colours');
ok(act({ type: 'role', role: 'r' }, 'p12').error, 'cannot become racer when 11 already');
act({ type: 'role', role: 's' }, 'p3'); ok(!act({ type: 'role', role: 'r' }, 'p12').error && room.players.p12.role === 'r', 'spectator takes a free seat');
ok(act({ type: 'start', seed: 7 }, 'h').error, 'room creator is NOT admin: cannot start without the admin');
room.adm = 'p11'; // the PIN-unlocked phone (spectator) is the game admin
ok(act({ type: 'start' }, 'p1').error, 'a racer cannot start');
act({ type: 'start', seed: 7 }, 'p11'); ok(room.status === 'racing' && room.g.order.length === 11 && room.g.phase === 'count', 'admin starts the race with 11 cars');
ok(room.g.pool.length === 30 && room.g.pool.every(x => x.startsWith('OPTIONAL QUESTIONS 2')), 'pit questions come from the other set');
ok(act({ type: 'go' }, 'h').error, 'countdown must finish'); t += E.COUNT_MS; act({ type: 'go' }, 'p5');
ok(room.g.phase === 'q' && E.activeIds(room).every(id => room.g.cars[id].q === 0), 'every car on question 1, no reading time, no end time');
ok(!act({ type: 'answer', i: 0, t: 0, at: t }, 'p6').error, 'answers open at once');
const a0 = E.questionFor(room, 'h', QS).q.a, W = (a0 + 1) % 4;
t += 1000; act({ type: 'answer', i: W, t: 1, at: t }, 'p1');
t += 1000; act({ type: 'answer', i: a0, t: 2, at: t }, 'p2');
t += 600000; ok(!act({ type: 'answer', i: a0, t: 602, at: t }, 'h').error, 'answer 10 minutes later is still accepted');
t += 1000; act({ type: 'answer', i: a0, t: 603, at: t }, 'p4');
ok(act({ type: 'answer', i: a0, t: 1 }, 'h').error, 'one answer per question');
ok(Object.values(room.g.cars).every(c => c.d === 0 && c.q === 0), 'answering does not move anything');
let av = E.adminView(room, QS); ok(av.length === 1 && av[0].firstOk === 'p2', 'admin: all on checkpoint 1, first correct press = p2');
ok(av[0].list.slice(0, 5).map(e => e.id).join() === 'p6,p1,p2,h,p4', 'press order: ' + av[0].list.slice(0, 5).map(e => e.id).join());
ok(av[0].list[1].appOk === false && av[0].list[2].appOk === true, 'admin sees wrong presses');
ok(act({ type: 'mark', pid: 'p2', v: 1 }, 'p2').error, 'a racer cannot approve');
ok(act({ type: 'mark', pid: 'p5', v: 1 }, 'p11').error, 'cannot approve a car that has not answered');
act({ type: 'mark', pid: 'h', v: 1 }, 'p11');
ok(room.g.cars.h.d === 5 && room.g.cars.h.q === 1, 'approved car alone moves +5 and is on question 2');
ok(room.g.cars.p2.d === 0 && room.g.cars.p2.q === 0 && E.answered(room, 'p2'), 'p2 (not yet approved) stays on question 1, still waiting');
ok(room.g.cars.p5.q === 0 && !E.answered(room, 'p5'), 'p5 (not answered) stays on question 1');
ok(!E.answered(room, 'h') && E.questionFor(room, 'h', QS).q.q !== E.questionFor(room, 'p2', QS).q.q, 'h has a new, different question');
av = E.adminView(room, QS); ok(av.length === 2 && av.some(g => g.n === 1 && g.list.length === 1) && av.some(g => g.n === 0 && g.list.length === 10), 'admin sees two groups: question 2 (h) and question 1 (others)');
t += 500; act({ type: 'answer', i: E.questionFor(room, 'h', QS).q.a, t: 1, at: t }, 'h'); act({ type: 'mark', pid: 'h', v: 1 }, 'p11');
ok(room.g.cars.h.q === 2 && room.g.cars.h.d === 10, 'h approved through 2 questions');
act({ type: 'mark', pid: 'p2', v: 1 }, 'p11'); ok(room.g.cars.p2.q === 1 && room.g.cars.p2.d === 5, 'p2 approved later: moves, gets question 2');
ok(E.ranking(room)[0] === 'h' && E.ranking(room)[1] === 'p2', 'ahead = approved more');
ok(act({ type: 'mark', pid: 'p2', v: 1 }, 'p11').error, 'cannot approve again without a new answer');
act({ type: 'mark', pid: 'p1', v: 2 }, 'p11');
ok(room.g.cars.p1.pit === 1 && room.g.cars.p1.lr.k === 'wrong' && room.g.cars.p1.d === 0 && room.g.cars.p1.q === 0, 'marked wrong = breakdown, pit stop, still at checkpoint 1');
ok(room.g.miss.p1.length === 1 && room.g.miss.p1[0].c === W, 'wrong answer saved for review');
const pq = E.questionFor(room, 'p1', QS); ok(pq.pit && pq.s === 'OPTIONAL QUESTIONS 2', 'pit car gets a repair question');
act({ type: 'answer', i: (pq.q.a + 1) % 4, t: 1, at: t + 1 }, 'p1'); act({ type: 'mark', pid: 'p1', v: 2 }, 'p11');
const pq2 = E.questionFor(room, 'p1', QS); ok(room.g.cars.p1.pit === 1 && room.g.cars.p1.lr.k === 'pitfail' && pq2.i !== pq.i, 'repair marked wrong: stays in pit, new repair question');
act({ type: 'answer', i: pq2.q.a, t: 1, at: t + 2 }, 'p1'); act({ type: 'mark', pid: 'p1', v: 1 }, 'p11');
ok(room.g.cars.p1.pit === 0 && room.g.cars.p1.lr.k === 'fix' && room.g.cars.p1.d === 0 && room.g.cars.p1.q === 1 && room.g.cars.p1.b >= 60, 'repair approved: back on track (no move), next checkpoint question, battery 60%');
ok(act({ type: 'answer', i: 0, t: 1, k: 'q0' }, 'p1').error, 'an answer for an old question is refused');
room.g.cars.p4.b = 10; act({ type: 'mark', pid: 'p4', v: 1 }, 'p11'); ok(room.g.cars.p4.lr.d === 4 && room.g.cars.p4.lr.lo === 1, 'low battery: +4 instead of +5');
t = 5000; room = E.newRoom({ code: 'SOLO01', pid: 'me', name: 'Me', now: t, solo: true });
room.players.b1 = { name: 'B1', role: 'r', col: 1, bot: true, online: true, joinedAt: t + 1 };
act({ type: 'start', seed: 3 }, 'solo'); t += E.COUNT_MS; act({ type: 'go' }, 'solo');
let nitroSeen = 0, guard = 0;
while (room.status === 'racing' && guard++ < 400) {
  const g = room.g;
  ['me', 'b1'].forEach(id => { if (room.status !== 'racing' || E.isDone(room.g.cars[id])) return; const c = room.g.cars[id]; const x = E.questionFor(room, id, QS); t += 10; act({ type: 'answer', pid: id, i: x.q.a, t: 1, at: t }, 'solo'); act({ type: 'mark', pid: id, v: (id === 'b1' && c.q % 4 === 1 && !c.pit) ? 2 : 1 }, 'solo'); if (id === 'me' && room.g.cars.me.lr && room.g.cars.me.lr.n && room.g.cars.me.lr.k === 'ok') nitroSeen++; });
}
ok(nitroSeen >= 3, 'nitro after every 3 approved in a row: ' + nitroSeen);
ok(room.status === 'finished' && room.g.cars.me.fin === 1 && room.g.rank[0] === 'me', 'approved player finishes 1st after ' + (room.g.cars.me.fr + 1) + ' questions (nitro)');
ok(room.g.cars.b1.brk > 0 && E.isDone(room.g.cars.b1), 'the other car had pit stops; race finished when every car was done');
ok(room.g.cars.me.b < 100 && room.g.cars.me.b > 0, 'battery used by nitro: ' + room.g.cars.me.b + '%');
// shuffling
{
  let r1 = E.newRoom({ code: 'SHUF01', pid: 'a', name: 'A', now: 1, solo: true }), r2 = E.clone(r1);
  r1 = E.reduce(r1, { type: 'start', by: 'solo', now: 1, seed: 111 }, QS).room; r2 = E.reduce(r2, { type: 'start', by: 'solo', now: 1, seed: 999 }, QS).room;
  ok(new Set(r1.g.qo).size === 30, 'checkpoint questions: 30 different, no repeats');
  ok(r1.g.qo.join() !== r2.g.qo.join(), 'a new race gets a new question order');
  let good = 0, moved = 0;
  r1.g.qo.forEach((ref, k) => { const x = E.qOf(QS, ref, r1.g.qp[k]); const orig = QS[x.s][x.i]; if (x.q.o[x.q.a] === orig.o[orig.a] && x.q.q === orig.q) good++; if (x.q.a !== orig.a) moved++; });
  ok(good === 30 && moved >= 10, 'shuffled options keep the right answer (30/30), ' + moved + ' moved');
}
// custom sets: 3, then 4 when 3 has 30; playable only with 30; images; refs by id
{
  const raw = {}; const add = (n, k, extra) => { raw[n] = raw[n] || {}; raw[n]['-K' + String(k).padStart(4, '0')] = Object.assign({ q: 'ചോദ്യം ' + k, o: ['a' + k, 'b', 'c', 'd'], a: k % 4, t: k }, extra || {}); };
  ok(E.nextCustomSet(raw).name === 'OPTIONAL QUESTIONS 3' && E.nextCustomSet(raw).count === 0, 'first custom question goes to set 3');
  for (let k = 0; k < 29; k++) { add(E.nextCustomSet(raw).n, k, k % 2 ? { img: '-K' + String(k).padStart(4, '0') } : null); }
  let qs = E.mergeSets(BASE, E.customSets(raw));
  ok(qs['OPTIONAL QUESTIONS 3'].length === 29 && !E.setPlayable(qs, 'OPTIONAL QUESTIONS 3'), 'set 3 with 29 is not playable (ഉടൻ വരുന്നു)');
  add(E.nextCustomSet(raw).n, 29); qs = E.mergeSets(BASE, E.customSets(raw));
  ok(E.setPlayable(qs, 'OPTIONAL QUESTIONS 3'), 'set 3 playable at 30');
  ok(E.nextCustomSet(raw).name === 'OPTIONAL QUESTIONS 4', 'the 31st question goes to set 4 automatically');
  add(E.nextCustomSet(raw).n, 30); qs = E.mergeSets(BASE, E.customSets(raw));
  ok(qs['OPTIONAL QUESTIONS 4'].length === 1 && !E.setPlayable(qs, 'OPTIONAL QUESTIONS 4'), 'set 4 started, not playable yet');
  ok(qs['OPTIONAL QUESTIONS 1'] === BASE['OPTIONAL QUESTIONS 1'] && qs['OPTIONAL QUESTIONS 2'] === BASE['OPTIONAL QUESTIONS 2'], 'sets 1 and 2 untouched');
  ok(E.mergeSets(BASE, { 'OPTIONAL QUESTIONS 1': [] })['OPTIONAL QUESTIONS 1'].length === 30, 'custom data can never replace sets 1-2');
  let r = E.newRoom({ code: 'SOLO02', pid: 'me', name: 'Me', now: 1, solo: true, set: 'OPTIONAL QUESTIONS 3' });
  r = E.reduce(r, { type: 'start', by: 'solo', now: 1, seed: 5 }, qs).room;
  ok(r.g.qo.every(x => /\|#-K/.test(x)), 'custom questions are referenced by id');
  const withImg = r.g.qo.map((ref, k) => E.qOf(qs, ref, r.g.qp[k]).q).filter(q => q.img); ok(withImg.length === 14, 'image questions keep their picture after shuffling: ' + withImg.length);
  // delete one question during a race: other refs still resolve to the same question
  const ref5 = r.g.qo[5], before = E.qOf(qs, ref5).q.q; const firstKey = Object.keys(raw[3]).sort()[0]; if (!ref5.endsWith(firstKey)) { delete raw[3][firstKey]; }
  const qs2 = E.mergeSets(BASE, E.customSets(raw)); ok(E.qOf(qs2, ref5).q.q === before, 'deleting another question does not change a running race question');
  ok(r.g.pool.some(x => x.startsWith('OPTIONAL QUESTIONS 1')) && !r.g.pool.some(x => x.startsWith('OPTIONAL QUESTIONS 4')), 'pit questions from other playable sets only');
}
const src2 = fs.readFileSync(__dirname + '/../questions.js', 'utf8'); ok(src2 === fs.readFileSync('/workspace/zaman-cricket-quiz/questions.js', 'utf8'), 'questions.js unchanged (same as cricket quiz)');
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
