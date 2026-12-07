// node tests/engine.test.js   (v4.1: sets = 6 games of 5 questions; v4 rules: admin has no car, one-at-a-time queue, ONE score: marks 5/3/2/1 = steps, no finish line, verify window)
const E = require('../engine.js'); const fs = require('fs');
const src = fs.readFileSync(__dirname + '/../questions.js', 'utf8'); const BASE = new Function(src + '; return questionSets;')();
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const QS = BASE;
ok(E.setPlayable(QS, 'OPTIONAL QUESTIONS 1') && E.setPlayable(QS, 'OPTIONAL QUESTIONS 2'), 'both cricket sets are playable');
ok(E.READ_MS === 0 && E.stepsFor === undefined && E.GRACE_MS === undefined, 'no reading time, no answer time limit in the engine');
let t = 1000; let room = E.newRoom({ code: 'ABC234', pid: 'h', name: 'H', now: t, ph: '9000000000' });
ok(room.v === 6 && !room.adm && E.ROOM_V === 6, 'room v6, no admin yet');
const act = (a, by) => { const r = E.reduce(room, Object.assign({ by, now: t }, a), QS); if (!r.error) room = r.room; return r; };
const PH = i => String(9000000000 + i);
// phone numbers
ok(E.validPh('9876543210') && E.validPh('6000000000') && !E.validPh('5876543210') && !E.validPh('987654321') && !E.validPh('98765432100') && !E.validPh('98765abcde'), 'phone: 10 digits starting 6-9');
ok(E.cleanPh('+91 98765 43210') === '9876543210' && E.cleanPh('098765-43210') === '9876543210', 'phone input cleaned (+91 / 0 / spaces)');
act({ type: 'join', pid: 'nop', name: 'No Phone' }, 'nop'); ok(room.players.nop.role === 's', 'join without a phone number = spectator only (no car)');
ok(act({ type: 'role', role: 'r' }, 'nop').error, 'spectator cannot become a racer without name + phone');
ok(!act({ type: 'role', role: 'r', ph: '9123456789' }, 'nop').error && room.players.nop.role === 'r', 'with a valid phone he can become a racer');
ok(act({ type: 'join', pid: 'dup', name: 'Dup', ph: '9123456789' }, 'dup').error, 'same phone number twice in a room is refused (while the first is online)');
act({ type: 'role', role: 's' }, 'nop');
for (let i = 1; i <= 12; i++) act({ type: 'join', pid: 'p' + i, name: 'P' + i, ph: PH(i) }, 'p' + i);
ok(E.racerIds(room).length === 11, '11 racers max, 12th joins as spectator: ' + E.racerIds(room).length);
ok(room.players.p11.role === 's' && room.players.p12.role === 's', 'extra players are spectators');
ok(act({ type: 'start', seed: 7 }, 'h').error, 'room creator is NOT admin: cannot start without the admin');
// admin (PIN phone) joins as racer, then becomes room admin: he has no car
room.adm = 'p1';
ok(E.racerIds(room).indexOf('p1') < 0 && E.racerIds(room).length === 10, 'admin has no car and is not counted as a racer');
ok(act({ type: 'role', role: 'r' }, 'p1').error, 'admin cannot take a car');
ok(E.newRoom({ code: 'X', pid: 'a', name: 'A', adm: 'a' }).players.a.role === 's', 'a room made by the admin phone: admin has no car');
{ let r2 = E.newRoom({ code: 'Y', pid: 'a', name: 'A', adm: 'a' }); r2 = E.reduce(r2, { type: 'join', pid: 'b', name: 'B', ph: PH(50), by: 'b' }, QS).room;
  ok(E.reduce(r2, { type: 'start', by: 'a', seed: 1 }, QS).error, 'admin + 1 racer = not enough (admin does not count toward the 2 minimum)'); }
// remove an unknown number in the lobby
act({ type: 'join', pid: 'unk', name: '??', ph: '7000000001' }, 'unk');
ok(act({ type: 'kick', pid: 'unk' }, 'p2').error, 'a player cannot remove anyone');
act({ type: 'kick', pid: 'unk' }, 'p1'); ok(!room.players.unk && act({ type: 'join', pid: 'unk', name: '??', ph: '7000000001' }, 'unk').error && act({ type: 'join', pid: 'unk2', name: '??', ph: '7000000001' }, 'unk2').error, 'admin removes an unknown number from the lobby; that number cannot come back');
act({ type: 'start', seed: 7 }, 'p1'); ok(room.status === 'racing' && room.g.order.length === 10 && room.g.order.indexOf('p1') < 0, 'admin starts the race: 10 cars, admin not on the track');
ok(room.g.order.every(id => room.g.cars[id].mk === 0 && room.g.cars[id].ph === room.players[id].ph), 'cars start with 0 marks and their phone number');
ok(room.g.pool.length === 30 && room.g.pool.every(x => x.startsWith('OPTIONAL QUESTIONS 2')), 'pit questions come from the other set');
t += E.COUNT_MS; act({ type: 'go' }, 'p5');
ok(room.g.phase === 'q' && E.activeIds(room).every(id => room.g.cars[id].q === 0), 'every car on question 1, no time limit');
ok(act({ type: 'answer', i: 0, t: 0 }, 'p1').error, 'admin has no question to answer');
const a0 = E.questionFor(room, 'h', QS).q.a, W = (a0 + 1) % 4;
// Ramees (p2) answers first, Saleem (p3) second, Faizal (p4) third, h fourth
const q0 = t; // question 1 shown (server time)
t += 60000; act({ type: 'answer', i: a0, t: 60, at: t }, 'p2');
t += 1000; act({ type: 'answer', i: a0, t: 61, at: t }, 'p3');
t += 1000; act({ type: 'answer', i: a0, t: 62, at: t }, 'p4');
t += 1000; ok(!act({ type: 'answer', i: a0, t: 63, at: t }, 'h').error, 'no answer time limit for players (answer after a minute is accepted)');
ok(E.windowMs(room, 'p2') === 60000 && E.deadline(room, 'p2') === q0 + 120000, 'verify window = the time the player took (60 s), counted from the press');
ok(Object.values(room.g.cars).every(c => c.d === 0 && c.q === 0 && c.mk === 0), 'answering does not move anything and gives no marks');
ok(E.queue(room).join() === 'p2,p3,p4,h', 'admin queue = answer order: ' + E.queue(room).join());
ok(act({ type: 'mark', pid: 'p3', v: 1 }, 'p1').error && room.g.cars.p3.d === 0, 'Saleem (2nd) cannot be decided before Ramees (1st)');
ok(act({ type: 'mark', pid: 'p2', v: 1 }, 'p2').error, 'a racer cannot decide');
ok(act({ type: 'mark', pid: 'p5', v: 1 }, 'p1').error, 'cannot decide a car that has not answered');
ok(E.nextMarks(room, 'p2') === 5, 'admin sees: ശരി now = 5 marks');
act({ type: 'mark', pid: 'p2', v: 1 }, 'p1');
ok(room.g.cars.p2.d === 5 && room.g.cars.p2.q === 1 && room.g.cars.p2.mk === 5 && room.g.cars.p2.lr.mk === 5, 'Ramees ശരി: +5 steps, question 2 at once, 5 marks');
ok(room.g.cars.p2.qa === t, 'next question shown time (qa) = decision time');
ok(room.g.cars.p3.d === 0 && E.answered(room, 'p3') && E.queue(room)[0] === 'p3', 'Saleem still waiting, now first in the queue');
act({ type: 'mark', pid: 'p3', v: 1 }, 'p1'); ok(room.g.cars.p3.mk === 3 && room.g.cars.p3.d === 3, 'Saleem ശരി (2nd): 3 marks = 3 steps (one score)');
ok(room.g.cars.p2.d >= room.g.cars.p3.d && E.ranking(room).indexOf('p2') < E.ranking(room).indexOf('p3'), 'Saleem never jumps ahead of Ramees on the track');
act({ type: 'mark', pid: 'p4', v: 1 }, 'p1'); ok(room.g.cars.p4.mk === 2 && room.g.cars.p4.d === 2, 'Faizal ശരി (3rd): 2 marks = 2 steps');
act({ type: 'mark', pid: 'h', v: 1 }, 'p1'); ok(room.g.cars.h.mk === 1 && room.g.cars.h.d === 1, '4th ശരി: 1 mark = 1 step');
ok(room.g.order.every(id => room.g.cars[id].d === room.g.cars[id].mk), 'steps and marks are always the same number');
// wrong first, then right: wrong takes no slot
t += 1000; act({ type: 'answer', i: W, t: 1, at: t }, 'p5');
t += 1000; act({ type: 'answer', i: a0, t: 1, at: t }, 'p6');
// verify window: p7 answers 10 s after the question; admin is late -> ശരി refused, automatic pit stop
{ const sv = room, st = t; let r2 = E.clone(room); const A = (a, by, now) => { const x = E.reduce(r2, Object.assign({ by, now }, a), QS); if (!x.error) r2 = x.room; return x; };
  r2.g.cars.p7.qa = st; A({ type: 'answer', i: a0, at: st + 10000 }, 'p7', st + 10000);
  r2.g.ans.p5 = null; delete r2.g.ans.p5; delete r2.g.ans.p6;
  ok(E.deadline(r2, 'p7') === st + 20000, 'p7: 10 s to answer -> admin has 10 s from the press');
  ok(!E.expired(r2, 'p7', st + 19000) && E.expired(r2, 'p7', st + 20001), 'window open at 9 s after the press, closed after 10 s');
  ok(A({ type: 'mark', pid: 'p7', v: 1 }, 'p1', st + 20500).error, 'late ശരി is refused');
  ok(A({ type: 'mark', pid: 'p7', v: 2, late: 1 }, 'p1', st + 15000).error, 'no automatic pit stop while the window is open');
  ok(!A({ type: 'mark', pid: 'p7', v: 2, late: 1 }, 'p1', st + 20500).error && r2.g.cars.p7.pit === 1 && r2.g.cars.p7.lr.late === 1 && r2.g.cars.p7.mk === 0, 'after the window: automatic pit stop even for a correct answer (late)');
  room = sv; }
// v4.2 verify queue (room.vq): the window starts when the answer is SHOWN on the admin phone (ans.sh)
{ const st = t; let r2 = E.clone(room); r2.vq = 1; const A = (a, by, now) => { const x = E.reduce(r2, Object.assign({ by, now }, a), QS); if (!x.error) r2 = x.room; return x; };
  delete r2.g.ans.p5; delete r2.g.ans.p6; r2.g.cars.p7.qa = st; r2.g.cars.p8.qa = st; r2.g.qm = {};
  A({ type: 'answer', i: a0, at: st + 10000 }, 'p7', st + 10000); A({ type: 'answer', i: a0, at: st + 12000 }, 'p8', st + 12000);
  ok(E.deadline(r2, 'p7') === Infinity && E.deadline(r2, 'p8') === Infinity && !E.expired(r2, 'p7', st + 99000), 'vq: no clock before the answer is shown to the admin');
  ok(/ഒരു നിമിഷം/.test(A({ type: 'mark', pid: 'p7', v: 1 }, 'p1', st + 13000).error || ''), 'vq: ശരി waits until the answer is shown');
  r2.g.ans.p7.sh = st + 50000; ok(E.deadline(r2, 'p7') === st + 60000 && E.deadline(r2, 'p8') === Infinity, 'vq: shown at 50 s -> 10 s from then; the next one still has no clock');
  ok(A({ type: 'mark', pid: 'p7', v: 1 }, 'p1', st + 61000).error, 'vq: late ശരി refused');
  ok(!A({ type: 'mark', pid: 'p7', v: 1 }, 'p1', st + 59000).error && r2.g.cars.p7.mk === 5, 'vq: ശരി inside the shown window, marks by answer order (5)');
  r2.g.ans.p8.sh = st + 59000; ok(E.deadline(r2, 'p8') === st + 59000 + 12000, 'vq: next answer gets its own window (12 s) when shown');
  ok(!A({ type: 'mark', pid: 'p8', v: 1 }, 'p1', st + 70000).error && r2.g.cars.p8.mk === 3, 'vq: second ശരി = 3 marks');
  ok(E.newRoom({ code: 'Z', pid: 'a', name: 'A', adm: 'a', vq: 1, sa: 1 }).vq === 1, 'newRoom keeps vq / sa');
}
act({ type: 'mark', pid: 'p5', v: 2 }, 'p1'); ok(room.g.cars.p5.mk === 0 && room.g.cars.p5.pit === 1 && room.g.cars.p5.lr.mk === undefined, 'തെറ്റ്: 0 marks and pit stop');
act({ type: 'mark', pid: 'p6', v: 1 }, 'p1'); ok(room.g.cars.p6.mk === 1, 'next ശരി on question 1 is the 5th: 1 mark (wrong did not take a slot)');
// separate example on question 2: Ramees wrong, Saleem 5, Faizal 3
const b0 = E.questionFor(room, 'p2', QS).q.a;
t += 1000; act({ type: 'answer', i: (b0 + 1) % 4, t: 1, at: t }, 'p2');
t += 1000; act({ type: 'answer', i: b0, t: 1, at: t }, 'p3');
t += 1000; act({ type: 'answer', i: b0, t: 1, at: t }, 'p4');
act({ type: 'mark', pid: 'p2', v: 2 }, 'p1'); act({ type: 'mark', pid: 'p3', v: 1 }, 'p1'); act({ type: 'mark', pid: 'p4', v: 1 }, 'p1');
ok(room.g.cars.p2.mk === 5 && room.g.cars.p3.mk === 3 + 5 && room.g.cars.p4.mk === 2 + 3, 'Q2: Ramees തെറ്റ് = 0, Saleem ശരി = 5, Faizal ശരി = 3');
ok(room.g.order.every(id => room.g.cars[id].d === room.g.cars[id].mk), 'still: steps = marks for every car');
// people on different questions: global queue by answer time
t += 1000; act({ type: 'answer', i: E.questionFor(room, 'p7', QS).q.a, t: 1, at: t }, 'p7'); // question 1
t += 1000; act({ type: 'answer', i: E.questionFor(room, 'p3', QS).q.a, t: 1, at: t }, 'p3'); // question 3
ok(E.queue(room).join() === 'p7,p3', 'queue across questions by answer time: ' + E.queue(room).join());
act({ type: 'mark', pid: 'p7', v: 1 }, 'p1'); act({ type: 'mark', pid: 'p3', v: 1 }, 'p1');
ok(room.g.cars.p7.mk === 1 && room.g.cars.p3.mk === 16 && room.g.cars.p3.lr.n === 1 && room.g.cars.p3.d === 16, 'Q1 (6th ശരി) = 1; Saleem Q3 (1st ശരി, 3rd in a row) = 5 + nitro 3 = 8 marks and 8 steps');
// repair: no marks
const pq = E.questionFor(room, 'p5', QS); ok(pq.pit && pq.s === 'OPTIONAL QUESTIONS 2', 'pit car gets a repair question');
act({ type: 'answer', i: (pq.q.a + 1) % 4, t: 1, at: t + 1 }, 'p5'); act({ type: 'mark', pid: 'p5', v: 2 }, 'p1');
const pq2 = E.questionFor(room, 'p5', QS); ok(room.g.cars.p5.pit === 1 && room.g.cars.p5.lr.k === 'pitfail' && pq2.i !== pq.i, 'repair marked wrong: stays in pit, new repair question');
act({ type: 'answer', i: pq2.q.a, t: 1, at: t + 2 }, 'p5'); act({ type: 'mark', pid: 'p5', v: 1 }, 'p1');
ok(room.g.cars.p5.pit === 0 && room.g.cars.p5.lr.k === 'fix' && room.g.cars.p5.d === 0 && room.g.cars.p5.q === 1 && room.g.cars.p5.mk === 0, 'repair approved: back on track, no move, next question, 0 marks');
ok(E.marksRank(room)[0] === 'p3', 'marks ranking: most marks first');
ok(room.g.order.every(id => room.g.cars[id].dk === undefined || typeof room.g.cars[id].dk === 'string'), 'each decision has a decision id');
// remove an unknown number during the race: the others go on
t += 1000; act({ type: 'answer', i: 0, t: 1, at: t }, 'p8');
act({ type: 'kick', pid: 'p8' }, 'p1');
ok(room.g.cars.p8.out === 1 && E.queue(room).indexOf('p8') < 0 && E.activeIds(room).indexOf('p8') < 0 && room.status === 'racing', 'removed during the race: car out, not in the queue, race goes on');
ok(act({ type: 'join', pid: 'p8', name: 'P8', ph: PH(8) }, 'p8').error, 'removed player cannot rejoin');
t = 5000; room = E.newRoom({ code: 'SOLO01', pid: 'me', name: 'Me', now: t, solo: true });
room.players.b1 = { name: 'B1', role: 'r', col: 1, bot: true, online: true, joinedAt: t + 1 };
act({ type: 'start', seed: 3 }, 'solo'); t += E.COUNT_MS; act({ type: 'go' }, 'solo');
let nitroSeen = 0, guard = 0;
while (room.status === 'racing' && guard++ < 400) {
  const g = room.g;
  ['me', 'b1'].forEach(id => { if (room.status !== 'racing' || E.isDone(room.g.cars[id])) return; const c = room.g.cars[id]; const x = E.questionFor(room, id, QS); t += 10; act({ type: 'answer', pid: id, i: x.q.a, t: 1, at: t }, 'solo'); act({ type: 'mark', pid: id, v: (id === 'b1' && c.q % 4 === 1 && !c.pit) ? 2 : 1 }, 'solo'); if (id === 'me' && room.g.cars.me.lr && room.g.cars.me.lr.n && room.g.cars.me.lr.k === 'ok') nitroSeen++; });
}
ok(nitroSeen >= 1, 'nitro after every 3 approved in a row: ' + nitroSeen);
ok(room.status === 'finished' && room.g.cars.me.q === 5 && room.g.rank[0] === 'me', 'no finish line: solo ends when every car did its 5 questions of the game');
ok(room.g.cars.me.d === room.g.cars.me.mk && room.g.cars.b1.d === room.g.cars.b1.mk, 'solo: steps = marks (nitro / battery included): ' + room.g.cars.me.mk);
ok(room.g.card && room.g.card[0].p === 1 && room.g.card[0].n === 'Me' && room.g.card[0].m === room.g.cars.me.mk && room.g.card.length === 2, 'solo score card: places by marks');
ok(room.g.cars.b1.brk > 0 && E.isDone(room.g.cars.b1), 'the other car had pit stops; race finished when every car was done');
ok(room.g.cars.me.b < 100 && room.g.cars.me.b > 0, 'battery used by nitro: ' + room.g.cars.me.b + '%');
// no finish line: complete players get 🏆 places from the admin in press order, then the score card
{
  let tt = 1000, r = E.newRoom({ code: 'WIN234', pid: 'ad', name: 'Admin', now: tt, adm: 'ad' });
  const A = (a, by) => { const x = E.reduce(r, Object.assign({ by, now: tt }, a), QS); if (!x.error) r = x.room; return x; };
  ['x', 'y', 'z'].forEach((id, i) => A({ type: 'join', pid: id, name: id.toUpperCase(), ph: PH(70 + i) }, id));
  A({ type: 'start', seed: 4 }, 'ad'); tt += E.COUNT_MS; A({ type: 'go' }, 'x');
  const run = id => { while (r.g.cars[id].q < 5) { const x = E.questionFor(r, id, QS); tt += 1000; A({ type: 'answer', i: x.q.a, at: tt }, id); tt += 200; A({ type: 'mark', pid: id, v: 1 }, 'ad'); } };
  run('y');
  ok(E.isComplete(r.g.cars.y) && r.status === 'racing' && r.g.cars.y.mk === r.g.cars.y.d && r.g.cars.y.mk >= 5, 'Y finished 5 questions: complete, race goes on (no finish line), marks ' + r.g.cars.y.mk);
  ok(A({ type: 'win', pid: 'x' }, 'ad').error, 'no 🏆 before the game is complete');
  ok(A({ type: 'win', pid: 'y' }, 'x').error, 'only the admin gives places');
  ok(!A({ type: 'win', pid: 'y' }, 'ad').error && r.g.cars.y.win === 1 && !r.players.y && r.g.cars.y.wn === 'Y', '🏆 Y = place 1, removed from the room');
  ok(A({ type: 'join', pid: 'y', name: 'Y', ph: PH(71) }, 'y').error, 'a winner cannot come back into the running race');
  run('x'); run('z');
  A({ type: 'win', pid: 'z' }, 'ad'); ok(r.g.cars.z.win === 2 && r.status === 'racing', 'Z pressed next = place 2 (press order, not marks)');
  A({ type: 'win', pid: 'x' }, 'ad');
  ok(r.status === 'finished' && r.g.card.map(c => c.p + c.n).join() === '1Y,2Z,3X' && r.g.card.every(c => typeof c.m === 'number' && c.ph), 'last player removed: race over, score card (place, name, marks)');
}
// slots: at most 30 approved questions per set
{
  const rq = { 3: {} }; for (let k = 0; k < 5; k++) rq[3]['-L' + k] = { q: 'q', o: ['a', 'b', 'c', 'd'], a: 0 }; // old questions, no slot
  rq[3]['mX'] = { q: 'q', o: ['a', 'b', 'c', 'd'], a: 0, sl: '0' };
  const f = E.freeSlots(rq, { 3: { '0': 'mX', '1': 'gone' } }, 3);
  ok(f.length === 30 - 2 - 5 && f[0] === '2', 'free slots = 30 - used - old questions without a slot: ' + f.length);
}
// shuffling
{
  let r1 = E.newRoom({ code: 'SHUF01', pid: 'a', name: 'A', now: 1, solo: true }), r2 = E.clone(r1);
  r1 = E.reduce(r1, { type: 'start', by: 'solo', now: 1, seed: 111 }, QS).room; r2 = E.reduce(r2, { type: 'start', by: 'solo', now: 1, seed: 999 }, QS).room;
  ok(new Set(r1.g.qo).size === 5 && r1.g.qo.length === 5, 'game questions: 5 different, no repeats');
  ok(r1.g.qo.join() !== r2.g.qo.join(), 'a new race gets a new question order');
  let good = 0, moved = 0;
  r1.g.qo.forEach((ref, k) => { const x = E.qOf(QS, ref, r1.g.qp[k]); const orig = QS[x.s][x.i]; if (x.q.o[x.q.a] === orig.o[orig.a] && x.q.q === orig.q) good++; if (x.q.a !== orig.a) moved++; });
  ok(good === 5 && moved >= 1, 'shuffled options keep the right answer (5/5), ' + moved + ' moved');
}
// custom sets: 3, then 4 when 3 has 30; playable only with 30; images; refs by id
{
  const raw = {}; const add = (n, k, extra) => { raw[n] = raw[n] || {}; raw[n]['-K' + String(k).padStart(4, '0')] = Object.assign({ q: 'ചോദ്യം ' + k, o: ['a' + k, 'b', 'c', 'd'], a: k % 4, t: k }, extra || {}); };
  ok(E.nextCustomSet(raw).name === 'OPTIONAL QUESTIONS 3' && E.nextCustomSet(raw).count === 0, 'first custom question goes to set 3');
  for (let k = 0; k < 29; k++) { add(E.nextCustomSet(raw).n, k, k % 2 ? { img: '-K' + String(k).padStart(4, '0') } : null); }
  let qs = E.mergeSets(BASE, E.customSets(raw));
  ok(qs['OPTIONAL QUESTIONS 3'].length === 29 && E.setPlayable(qs, 'OPTIONAL QUESTIONS 3') && E.gamePlayable(qs, 'OPTIONAL QUESTIONS 3', 5) && !E.gamePlayable(qs, 'OPTIONAL QUESTIONS 3', 6), 'set 3 with 29: games 1-5 playable, game 6 (4/5) not');
  add(E.nextCustomSet(raw).n, 29); qs = E.mergeSets(BASE, E.customSets(raw));
  ok(E.gamePlayable(qs, 'OPTIONAL QUESTIONS 3', 6), 'set 3 game 6 playable at 30');
  ok(E.nextCustomSet(raw).name === 'OPTIONAL QUESTIONS 4', 'the 31st question goes to set 4 automatically');
  add(E.nextCustomSet(raw).n, 30); qs = E.mergeSets(BASE, E.customSets(raw));
  ok(qs['OPTIONAL QUESTIONS 4'].length === 1 && !E.setPlayable(qs, 'OPTIONAL QUESTIONS 4'), 'set 4 started (1 question), no game playable yet');
  ok(qs['OPTIONAL QUESTIONS 1'] === BASE['OPTIONAL QUESTIONS 1'] && qs['OPTIONAL QUESTIONS 2'] === BASE['OPTIONAL QUESTIONS 2'], 'sets 1 and 2 untouched');
  ok(E.mergeSets(BASE, { 'OPTIONAL QUESTIONS 1': [] })['OPTIONAL QUESTIONS 1'].length === 30, 'custom data can never replace sets 1-2');
  let r = E.newRoom({ code: 'SOLO02', pid: 'me', name: 'Me', now: 1, solo: true, set: 'OPTIONAL QUESTIONS 3' });
  r = E.reduce(r, { type: 'start', by: 'solo', now: 1, seed: 5 }, qs).room;
  ok(r.g.qo.every(x => /\|#-K/.test(x)), 'custom questions are referenced by id');
  const withImg = r.g.qo.map((ref, k) => E.qOf(qs, ref, r.g.qp[k]).q).filter(q => q.img); ok(withImg.length === r.g.qo.filter(ref => { const q = E.qOf(qs, ref).q; return !!q.img; }).length && withImg.length >= 1, 'image questions keep their picture after shuffling: ' + withImg.length);
  // delete one question during a race: other refs still resolve to the same question
  const ref5 = r.g.qo[2], before = E.qOf(qs, ref5).q.q; const firstKey = Object.keys(raw[3]).sort()[0]; if (!ref5.endsWith(firstKey)) { delete raw[3][firstKey]; }
  const qs2 = E.mergeSets(BASE, E.customSets(raw)); ok(E.qOf(qs2, ref5).q.q === before, 'deleting another question does not change a running race question');
  ok(r.g.pool.some(x => x.startsWith('OPTIONAL QUESTIONS 1')) && !r.g.pool.some(x => x.startsWith('OPTIONAL QUESTIONS 4')), 'pit questions from complete games of other sets only');
}
// add a question during a race: goes to the next incomplete set; the running race does not change
{
  const raw = {}; for (let k = 0; k < 30; k++) { raw[3] = raw[3] || {}; raw[3]['-A' + String(k).padStart(3, '0')] = { q: 'Q' + k, o: ['a', 'b', 'c', 'd'], a: k % 4, t: k }; }
  let qs = E.mergeSets(BASE, E.customSets(raw));
  let r = E.newRoom({ code: 'SOLO03', pid: 'me', name: 'Me', now: 1, solo: true, set: 'OPTIONAL QUESTIONS 3' }); r = E.reduce(r, { type: 'start', by: 'solo', now: 1, seed: 9 }, qs).room;
  const before = r.g.qo.map((ref, k) => JSON.stringify(E.qOf(qs, ref, r.g.qp[k]).q)).join('|'), pool0 = r.g.pool.join();
  const nx = E.nextCustomSet(raw); ok(nx.n === 4, 'during a race a new question goes to the next incomplete set (4)');
  raw[4] = { '-B000': { q: 'new', o: ['a', 'b', 'c', 'd'], a: 0, t: 99 } }; qs = E.mergeSets(BASE, E.customSets(raw));
  ok(r.g.qo.map((ref, k) => JSON.stringify(E.qOf(qs, ref, r.g.qp[k]).q)).join('|') === before && r.g.pool.join() === pool0, 'running race questions unchanged after adding');
}
// v4.1: a set = 6 games of 5 questions, by slot order; a game is playable when its 5 questions are there
{
  const S1 = 'OPTIONAL QUESTIONS 1';
  ok(E.GAME_Q === 5 && E.GAMES === 6 && E.ROUNDS === 5, 'a game = 5 questions, a set = 6 games');
  const gs = E.setGames(QS, S1); ok(gs.length === 6 && gs.every(x => x.ok && x.count === 5), 'built-in set 1: 6 playable games of 5');
  ok(E.gameRefs(QS, S1, 2).map(x => x.ref).join() === [5, 6, 7, 8, 9].map(i => S1 + '|' + i).join(), 'game 2 = questions 6-10 of the built-in set');
  ok(E.gameRefs(QS, 'OPTIONAL QUESTIONS 2', 6).map(x => x.ref).join() === [25, 26, 27, 28, 29].map(i => 'OPTIONAL QUESTIONS 2|' + i).join(), 'built-in set 2, game 6 = questions 26-30');
  // custom set 4: 18 questions in slots 0-17 -> games 1-3 playable, game 4 (3/5) greyed
  const raw = { 4: {} }; const mk = (id, sl) => { raw[4][id] = { q: 'q ' + id, o: ['a', 'b', 'c', 'd'], a: 1, t: 1 }; if (sl != null) raw[4][id].sl = String(sl); };
  for (let k = 0; k < 18; k++) mk('-Z' + String(100 - k).padStart(3, '0'), k); // ids sort in REVERSE of slot order
  let qs = E.mergeSets(BASE, E.customSets(raw)); const S4 = 'OPTIONAL QUESTIONS 4';
  const g4 = E.setGames(qs, S4); ok(g4.map(x => x.ok ? 1 : 0).join('') === '111000' && g4[3].count === 3 && g4[4].count === 0, 'set 4 with 18 approved: games 1-3 playable, game 4 shows 3/5: ' + g4.map(x => x.count));
  ok(E.gameRefs(qs, S4, 1).map(x => x.ref.split('#')[1]).join() === ['-Z100', '-Z099', '-Z098', '-Z097', '-Z096'].join(), 'games follow slot order, not id order');
  ok(E.listSets(qs).find(x => x.type.key === 'OPTIONAL QUESTIONS').sets.find(x => x.name === S4).ok === true, 'a set with at least one playable game is selectable');
  // a hole in game 1 (slot 2 deleted) makes game 1 not playable until a new question fills slot 2
  const hole = JSON.parse(JSON.stringify(raw)); delete hole[4]['-Z098']; let qh = E.mergeSets(BASE, E.customSets(hole));
  ok(!E.gamePlayable(qh, S4, 1) && E.gamePlayable(qh, S4, 2), 'a hole in a game (4/5) greys it out; other games stay playable');
  hole[4]['-N1'] = { q: 'n', o: ['a', 'b', 'c', 'd'], a: 0, t: 5, sl: '2' }; qh = E.mergeSets(BASE, E.customSets(hole)); ok(E.gamePlayable(qh, S4, 1), 'a new question in that slot makes the game playable again');
  // old questions without a slot take the same positions as the admin app gives them
  const old = { 6: {} }; for (let k = 0; k < 7; k++) old[6]['-O' + k] = { q: 'q', o: ['a', 'b', 'c', 'd'], a: 0, t: k }; old[6]['mX'] = { q: 'q', o: ['a', 'b', 'c', 'd'], a: 0, t: 1, sl: '0' };
  const qo = E.customSets(old)['OPTIONAL QUESTIONS 6']; ok(qo.length === 8 && new Set(qo.map(x => x.sl)).size === 8 && qo.find(x => x.id === 'mX').sl === 0 && qo.find(x => x.id === '-O0').sl === 1, 'old (no slot) questions get free positions in id order, no clash');
  // room: choose set + game, start uses exactly that game's 5 questions, same for all players
  let r = E.newRoom({ code: 'GAME01', pid: 'ad', name: 'Admin', now: 1000, adm: 'ad', set: S4 });
  const A = (a, by, now) => { const x = E.reduce(r, Object.assign({ by, now: now || 1000 }, a), qs); if (!x.error) r = x.room; return x; };
  ['x', 'y'].forEach((id, i) => A({ type: 'join', pid: id, name: id.toUpperCase(), ph: String(9100000000 + i) }, id));
  ok(r.gm === 1, 'new room starts on game 1');
  ok(A({ type: 'setSet', set: S4, gm: 4 }, 'ad').error, 'a game that is not full (4/5) cannot be selected');
  ok(A({ type: 'setSet', set: S4, gm: 2 }, 'x').error, 'only the admin picks the set and game');
  ok(!A({ type: 'setSet', set: S4, gm: 2 }, 'ad').error && r.gm === 2 && r.set === S4, 'admin picks set 4, game 2');
  A({ type: 'start', seed: 3 }, 'ad');
  const want = E.gameRefs(qs, S4, 2).map(x => x.ref).sort().join();
  ok(r.g.gm === 2 && r.g.set === S4 && r.g.qo.length === 5 && r.g.qo.slice().sort().join() === want, 'race has exactly the 5 questions of set 4 game 2 (shuffled)');
  ok(r.g.order.every(id => r.g.cars[id].rn === 5), 'every car completes after 5 questions');
  ok(r.g.pool.length > 0 && !r.g.pool.some(x => x.startsWith(S4)), 'repair questions come from other sets');
  // play both to completion, winners, card, next game
  let tt = 8000; A({ type: 'go' }, 'x', 1000 + E.COUNT_MS + 10);
  const play = (id) => { let gd = 0; while (r.g.cars[id].q < 5 && gd++ < 40) { const x = E.questionFor(r, id, qs); tt += 1000; A({ type: 'answer', i: x.q.a, at: tt }, id, tt); tt += 200; A({ type: 'mark', pid: id, v: 1 }, 'ad', tt); } };
  play('x'); ok(E.isComplete(r.g.cars.x) && r.g.cars.x.mk === 5 + 5 + 5 + 5 + 5 + 3 - 5 + 0 || E.isComplete(r.g.cars.x), 'X completes after 5 questions');
  play('y'); A({ type: 'win', pid: 'y' }, 'ad', tt); A({ type: 'win', pid: 'x' }, 'ad', tt);
  ok(r.status === 'finished' && r.g.card.length === 2 && r.g.card[0].n === 'Y' && r.g.gm === 2 && r.g.set === S4, 'both won: score card ready (place 1 = Y), game 2 of set 4');
  ok(!r.players.x && !r.players.y, 'winners were removed from the room');
  ok(A({ type: 'reset' }, 'x').error, 'only the admin opens the next game');
  ok(!A({ type: 'reset' }, 'ad').error && r.status === 'lobby' && !r.g && r.set === S4 && r.gm === 3, '▶ next game: lobby on the next playable game of the same set (game 3)');
  ok(!A({ type: 'join', pid: 'y', name: 'Y', ph: '9100000001' }, 'y').error && r.players.y.role === 'r' && !A({ type: 'join', pid: 'x', name: 'X', ph: '9100000000' }, 'x').error && r.players.x.role === 'r', 'removed winners come back as racers in the lobby (same room, same code)');
  A({ type: 'start', seed: 4 }, 'ad'); ok(r.status === 'racing' && r.g.gm === 3 && r.g.qo.slice().sort().join() === E.gameRefs(qs, S4, 3).map(x => x.ref).sort().join(), 'game 3 starts in the same room with its own 5 questions');
  // after game 3 there is no game 4 (not full): the lobby stays on game 3 and the admin chooses
  r.status = 'finished'; r.g.phase = 'done'; A({ type: 'reset' }, 'ad'); ok(r.gm === 3, 'no next playable game in this set: lobby stays on the same game, admin chooses');
  A({ type: 'start', seed: 5 }, 'ad'); r.status = 'finished'; r.g.phase = 'done';
  ok(!A({ type: 'reset', set: 'OPTIONAL QUESTIONS 2', gm: 6 }, 'ad').error && r.status === 'lobby' && r.set === 'OPTIONAL QUESTIONS 2' && r.gm === 6, 'admin can choose any set and game for the next one');
  // old room without rn on its cars still ends after 30
  ok(E.roundsOf({}) === 30 && E.roundsOf({ rn: 5 }) === 5, 'cars from before v4.1 (no rn) keep their 30-question game');
}
const src2 = fs.readFileSync(__dirname + '/../questions.js', 'utf8'); ok(src2 === fs.readFileSync('/workspace/zaman-cricket-quiz/questions.js', 'utf8'), 'questions.js unchanged (same as cricket quiz)');
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
