// node tests/engine.test.js   (v3 rules: no time limit, admin marks every car, order of correct presses)
const E = require('../engine.js'); const fs = require('fs');
const src = fs.readFileSync(__dirname + '/../questions.js', 'utf8'); const BASE = new Function(src + '; return questionSets;')();
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const QS = BASE;
ok(E.setPlayable(QS, 'OPTIONAL QUESTIONS 1') && E.setPlayable(QS, 'OPTIONAL QUESTIONS 2'), 'both cricket sets are playable');
ok(E.READ_MS === 0 && E.stepsFor === undefined && E.GRACE_MS === undefined, 'no reading time, no answer time limit in the engine');
let t = 1000; let room = E.newRoom({ code: 'ABC234', pid: 'h', name: 'H', now: t });
ok(room.v === 3 && !room.adm, 'room v3, no admin yet');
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
ok(act({ type: 'go' }, 'h').error, 'countdown must finish'); t += E.COUNT_MS; act({ type: 'go' }, 'p5'); ok(room.g.phase === 'q' && room.g.r === 0, 'round 1 live');
ok(room.g.startAt === room.g.qAt && room.g.endAt == null, 'no 3 s reading, no end time');
ok(!act({ type: 'answer', i: 0, t: 0, at: t }, 'p6').error, 'answers open at once');
const a0 = E.questionFor(room, 'h', QS).q.a, W = (a0 + 1) % 4;
// p1 presses wrong first, then p2 correct, then h correct much later (time does not matter), p4 correct
t += 1000; act({ type: 'answer', i: W, t: 1, at: t }, 'p1');
t += 1000; act({ type: 'answer', i: a0, t: 2, at: t }, 'p2');
t += 600000; ok(!act({ type: 'answer', i: a0, t: 602, at: t }, 'h').error, 'answer 10 minutes later is still accepted');
t += 1000; act({ type: 'answer', i: a0, t: 603, at: t }, 'p4');
ok(act({ type: 'answer', i: a0, t: 1 }, 'h').error, 'one answer per round');
ok(room.g.phase === 'q', 'answering does not move anything');
ok(Object.values(room.g.cars).every(c => c.d === 0), 'cars wait for permission');
const po = E.pressOrder(room, QS); ok(po.firstOk === 'p2', 'admin sees who pressed correct first: ' + po.firstOk);
ok(po.list.slice(0, 5).map(e => e.id).join() === 'p6,p1,p2,h,p4', 'press order list: ' + po.list.slice(0, 5).map(e => e.id).join());
ok(po.list[1].appOk === false && po.list[2].appOk === true, 'admin sees wrong presses');
ok(act({ type: 'resolve' }, 'p11').error, 'cannot resolve before everybody answered and was marked');
ok(act({ type: 'mark', pid: 'p2', v: 1 }, 'p2').error, 'a racer cannot mark');
ok(act({ type: 'mark', pid: 'p5', v: 1 }, 'p11').error, 'cannot mark a car that has not answered');
// the rest answer
['p5', 'p7', 'p8', 'p9', 'p10', 'p12'].forEach((id, k) => { t += 500; act({ type: 'answer', i: W, t: 700 + k, at: t }, id); });
ok(E.allAnswered(room) && !E.allMarked(room), 'everyone answered, still not marked');
// marks: p2, h, p4 ok; p6 answered 0 -> mark by app; others wrong
E.activeIds(room).forEach(id => { const x = E.pressOrder(room, QS).list.find(e => e.id === id); act({ type: 'mark', pid: id, v: x.appOk ? 1 : 2 }, 'p11'); });
act({ type: 'mark', pid: 'h', v: 0 }, 'p11'); ok(!E.allMarked(room), 'admin can undo a mark');
ok(act({ type: 'resolve' }, 'p11').error, 'resolve still blocked after undo');
act({ type: 'mark', pid: 'h', v: 1 }, 'p11');
ok(act({ type: 'resolve' }, 'h').error, 'only the admin shows the result');
ok(!act({ type: 'resolve' }, 'p11').error && room.g.phase === 'rev', 'admin shows the result');
const R = room.g.res, okIds = Object.keys(R).filter(k => R[k].k === 'ok').sort((a, b) => R[a].o - R[b].o);
ok(R.p2.o === 1 && R.p2.d === 5, 'first correct press (p2) gets +5: ' + R.p2.d);
const after = okIds.filter(id => id !== 'p2');
ok(after.length >= 2 && R[after[0]].d === 4 && R[after[1]].d === 3, 'next correct presses get +4, +3: ' + after.map(id => id + ' +' + R[id].d).join(', '));
ok(R.h.o > R.p2.o && R.p4.o > R.h.o, 'order by press, not by elapsed time');
ok(room.g.cars.p1.pit === 1 && R.p1.k === 'wrong' && room.g.cars.p1.d === 0, 'marked wrong = breakdown, pit stop');
ok(room.g.miss.p1.length === 1 && room.g.miss.p1[0].c === W, 'wrong answer saved for review');
ok(act({ type: 'next' }, 'h').error, 'reveal waits'); t += E.REVEAL_MS; act({ type: 'next' }, 'h');
ok(room.g.r === 1 && room.g.phase === 'q', 'round 2');
const pq = E.questionFor(room, 'p1', QS); ok(pq.pit && pq.s === 'OPTIONAL QUESTIONS 2', 'pit car gets a repair question');
act({ type: 'answer', i: pq.q.a, t: 3, at: t + 1 }, 'p1');
act({ type: 'mark', pid: 'p1', v: 1 }, 'p11');
ok(act({ type: 'resolve' }, 'p11').error, 'still waiting for the others');
act({ type: 'skip' }, 'p11'); ok(E.allMarked(room), 'admin skips cars that do not answer');
act({ type: 'resolve' }, 'p11');
ok(room.g.cars.p1.pit === 0 && room.g.res.p1.k === 'fix' && room.g.cars.p1.d === 0 && room.g.cars.p1.b >= 60, 'pit repair approved: back in race, no move this round, battery charged');
ok(room.g.res.p2.k === 'na' && room.g.cars.p2.pit === 0 && room.g.cars.p2.d === 5, 'skipped car: no move, no pit');
// low battery: -1 step
{
  let r2 = E.newRoom({ code: 'SOLO01', pid: 'me', name: 'Me', now: 1, solo: true }); r2.players.b1 = { name: 'B1', role: 'r', col: 1, bot: true, online: true, joinedAt: 2 };
  r2 = E.reduce(r2, { type: 'start', by: 'solo', now: 1, seed: 3 }, QS).room; r2 = E.reduce(r2, { type: 'go', by: 'solo', now: 99999 }, QS).room;
  r2.g.cars.me.b = 10; const x = E.questionFor(r2, 'me', QS);
  r2 = E.reduce(r2, { type: 'answer', by: 'solo', pid: 'b1', i: x.q.a, t: 1, at: 100000 }, QS).room;
  r2 = E.reduce(r2, { type: 'answer', by: 'solo', pid: 'me', i: x.q.a, t: 2, at: 100001 }, QS).room;
  r2 = E.reduce(r2, { type: 'mark', by: 'solo', pid: 'me', v: 1 }, QS).room; r2 = E.reduce(r2, { type: 'mark', by: 'solo', pid: 'b1', v: 1 }, QS).room;
  r2 = E.reduce(r2, { type: 'resolve', by: 'solo', now: 100002 }, QS).room;
  ok(r2.g.res.b1.d === 5 && r2.g.res.me.d === 3 && r2.g.res.me.lo === 1, 'bot pressed first (+5); me 2nd +4 but low battery -1 = +3');
}
// solo full race: me always first + approved -> nitro and finish
t = 5000; room = E.newRoom({ code: 'SOLO01', pid: 'me', name: 'Me', now: t, solo: true });
room.players.b1 = { name: 'B1', role: 'r', col: 1, bot: true, online: true, joinedAt: t + 1 };
act({ type: 'start', seed: 3 }, 'solo'); t += E.COUNT_MS; act({ type: 'go' }, 'solo');
let nitroSeen = 0, rounds = 0, guard = 0;
while (room.status === 'racing' && guard++ < 300) {
  const g = room.g;
  if (g.phase === 'q') {
    const x = E.questionFor(room, 'me', QS), xb = E.questionFor(room, 'b1', QS);
    if (!g.cars.me.fin) act({ type: 'answer', pid: 'me', i: x.q.a, t: 1, at: t + 1 }, 'solo');
    if (!g.cars.b1.fin) act({ type: 'answer', pid: 'b1', i: (xb.q.a + 1) % 4, t: 3, at: t + 3 }, 'solo');
    E.activeIds(room).forEach(id => act({ type: 'mark', pid: id, v: id === 'me' ? 1 : 2 }, 'solo'));
    const rr = act({ type: 'resolve' }, 'solo'); if (rr.error) { console.log('resolve err', rr.error); break; }
    if (room.g.res.me && room.g.res.me.n) nitroSeen++; rounds++;
  } else if (g.phase === 'rev') { t += E.REVEAL_MS; act({ type: 'next' }, 'solo'); }
  else break;
}
ok(nitroSeen >= 3, 'nitro after every 3 approved in a row: ' + nitroSeen);
ok(room.status === 'finished' && room.g.cars.me.fin === 1 && room.g.rank[0] === 'me', 'approved player finishes 1st at checkpoint ' + (room.g.cars.me.fr + 1) + '; race ran ' + rounds + ' rounds');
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
