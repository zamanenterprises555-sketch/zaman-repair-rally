// Firebase rules test (REST, local emulator; v4.2: sub-admins + verify queue at the end):  firebase emulators:start --only database  then  node tests/rules.test.js
const crypto = require('crypto');
const DB = process.env.DBURL || 'http://127.0.0.1:9000', NS = '?ns=zaman-6587f-default-rtdb';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const req = async (method, path, body, admin) => { const r = await fetch(DB + '/' + path + '.json' + NS, { method, headers: admin ? { Authorization: 'Bearer owner' } : {}, body: body === undefined ? undefined : JSON.stringify(body) }); return { ok: r.ok, v: await r.json().catch(() => null) }; };
const TS = { '.sv': 'timestamp' }, H = s => crypto.createHash('sha256').update('zrr-admin-v3|' + s).digest('hex');
const MH = (ph, pin) => crypto.createHash('sha256').update('zrr-maker-v4|' + ph + '|' + pin).digest('hex');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  await req('DELETE', '', undefined, true);
  const good = H('test-pin-123'), bad = H('wrong-pin');
  ok((await req('GET', 'rallyAdmin')).ok === false, 'admin hash is not readable');
  ok((await req('PUT', 'rallyAdmin/h', 'nothex')).ok === false, 'claim needs a 64-hex hash');
  ok((await req('PUT', 'rallyAdmin/h', good)).ok, 'first PIN claim works');
  ok((await req('PUT', 'rallyAdmin/h', bad)).ok === false, 'nobody can overwrite the PIN');
  ok((await req('GET', 'rallyAdmin/h')).ok === false, 'PIN hash still not readable');
  ok((await req('PUT', 'rallyProof/u1', { k: bad, t: TS })).ok === false, 'wrong PIN: unlock refused');
  ok((await req('PUT', 'rallyProof/u1', { k: good, t: TS })).ok, 'right PIN: unlock works');
  ok((await req('GET', 'rallyProof/u1')).ok === false, 'proofs are not readable');
  const q = { q: 'ഇത് ഏത് കമ്പോണന്റ്?', o: ['ഡയോഡ്', 'കപ്പാസിറ്റർ', 'റെസിസ്റ്റർ', 'കോയിൽ'], a: 1, t: TS, img: '-Kq1' };
  const img = 'data:image/jpeg;base64,' + 'A'.repeat(1000);
  ok((await req('PUT', 'rallyQ/3/-Kq1', q)).ok === false, 'adding a question without admin proof is refused');
  ok((await req('PATCH', '', { 'rallyQ/3/-Kq1': q, 'rallyImg/-Kq1': img, 'rallyProof/-Kq1': { k: bad, t: TS } })).ok === false, 'wrong PIN cannot add');
  ok((await req('PATCH', '', { 'rallyQ/3/-Kq1': q, 'rallyImg/-Kq1': img, 'rallyProof/-Kq1': { k: good, t: TS } })).ok === false, 'v4: a NEW question must take a slot (30 max per set)');
  ok((await req('PATCH', '', { 'rallyQ/3/-Kq1': Object.assign({ sl: '0' }, q), 'rallySlot/3/0': '-Kq1', 'rallyImg/-Kq1': img, 'rallyProof/-Kq1': { k: good, t: TS } })).ok, 'admin adds question + slot + image in one write');
  ok((await req('GET', 'rallyQ')).v['3']['-Kq1'].q === q.q, 'everyone can read the questions');
  ok((await req('GET', 'rallyImg/-Kq1')).v === img, 'everyone can read the image');
  ok((await req('GET', 'rallyImg')).ok === false, 'image list is not readable (one by one only)');
  ok((await req('PUT', 'rallyQ/3/-Kq1/q', 'hacked')).ok === false, 'non-admin cannot edit later (old proof)');
  ok((await req('DELETE', 'rallyQ/3/-Kq1')).ok === false, 'non-admin cannot delete');
  ok((await req('PUT', 'rallyImg/-Kq1', img)).ok === false, 'non-admin cannot replace an image');
  ok((await req('PATCH', '', { 'rallyQ/3/-Kq2': Object.assign({ sl: '1' }, q, { a: 7, img: null }), 'rallySlot/3/1': '-Kq2', 'rallyProof/-Kq2': { k: good, t: TS } })).ok === false, 'bad answer index refused');
  ok((await req('PATCH', '', { 'rallyImg/-Kq3': 'data:text/html;base64,AAA', 'rallyProof/-Kq3': { k: good, t: TS } })).ok === false, 'only JPEG data images');
  ok((await req('PATCH', '', { 'rallyImg/-Kq3': 'data:image/jpeg;base64,' + 'A'.repeat(210000), 'rallyProof/-Kq3': { k: good, t: TS } })).ok === false, 'image size limit (200 kB)');
  ok((await req('PATCH', '', { 'rallyQ/3/-Kq1': null, 'rallyImg/-Kq1': null, 'rallySlot/3/0': null, 'rallyProof/-Kq1': { k: good, t: TS } })).ok, 'admin deletes question + image + frees the slot');

  // ---------- v4: old questions (no slot) still work and can be edited; slots, 30 max
  await req('PUT', 'rallyQ/3/-Old1', { q: 'old', o: ['a', 'b', 'c', 'd'], a: 0, t: 1 }, true); // a v3 question (owner write = existing data)
  ok((await req('PATCH', '', { 'rallyQ/3/-Old1/q': 'old edited', 'rallyProof/-Old1': { k: good, t: TS } })).ok, 'old question without a slot: admin can still edit');
  ok((await req('PATCH', '', { 'rallyQ/3/-Old1/sl': '0', 'rallySlot/3/0': '-Old1', 'rallyProof/-Old1': { k: good, t: TS } })).ok, 'migration: an old question takes a slot');
  ok((await req('PATCH', '', { 'rallyQ/3/-Old1/sl': null, 'rallyProof/-Old1': { k: good, t: TS } })).ok === false, 'a slotted question cannot drop its slot');
  ok((await req('PATCH', '', { 'rallyQ/3/-N2': { q: 'n', o: ['a', 'b', 'c', 'd'], a: 0, t: TS, sl: '0' }, 'rallySlot/3/0': '-N2', 'rallyProof/-N2': { k: good, t: TS } })).ok === false, 'a taken slot cannot be taken again (two approvals at once: second refused)');
  ok((await req('PATCH', '', { 'rallyQ/3/-N2': { q: 'n', o: ['a', 'b', 'c', 'd'], a: 0, t: TS, sl: '30' }, 'rallySlot/3/30': '-N2', 'rallyProof/-N2': { k: good, t: TS } })).ok === false, 'only slots 0-29 (30 per set)');
  ok((await req('PUT', 'rallySlot/3/5', '-Old1')).ok === false, 'nobody can fake a slot');
  await req('DELETE', 'rallySlot/3/0');
  ok((await req('GET', 'rallySlot/3/0')).v === '-Old1', 'a slot in use cannot be deleted');

  // ---------- v4: question makers
  const MPH = '9000000011', MPIN = '482915', mh = MH(MPH, MPIN), AH = good;
  const mk = { n: 'Ramees', mh, s: '4', t: 1 };
  ok((await req('GET', 'rallyMk/' + bad)).ok === false && (await req('GET', 'rallyMk')).ok === false, 'maker list cannot be read without the admin PIN');
  ok((await req('PATCH', '', { ['rallyMk/' + bad + '/' + MPH]: mk, ['rallyMkI/' + mh]: { ph: MPH, n: 'Ramees', s: '4' }, 'rallyProof/mk': { k: bad, t: TS } })).ok === false, 'wrong PIN cannot add a maker');
  ok((await req('PATCH', '', { ['rallyMk/' + AH + '/' + MPH]: mk, ['rallyMkI/' + mh]: { ph: MPH, n: 'Ramees', s: '4' }, 'rallyProof/mk': { k: good, t: TS } })).ok, 'admin adds a maker (name, phone, PIN hash, set 4)');
  ok((await req('GET', 'rallyMk/' + AH)).v[MPH].s === '4', 'admin reads the maker list');
  ok((await req('GET', 'rallyMkI/' + mh)).v.ph === MPH && (await req('GET', 'rallyMkI')).ok === false, 'maker login: own record by PIN hash only, no list');
  ok((await req('PUT', 'rallyMkI/' + MH(MPH, '000000'), { ph: MPH, n: 'X', s: '4' })).ok === false, 'nobody can add himself as a maker');
  const mp = (qid, pin, extra) => ({ ['rallyMProof/' + qid]: Object.assign({ k: MH(MPH, pin), p: MPH, t: TS }, extra || {}) });
  ok((await req('PATCH', '', mp('m' + MPH + '_login', '111111'))).ok === false, 'maker login with a wrong PIN refused');
  ok((await req('PATCH', '', mp('m' + MPH + '_login', MPIN))).ok, 'maker login with phone + own PIN');
  ok((await req('PATCH', '', { ['rallyMProof/m8888888888_login']: { k: mh, p: MPH, t: TS } })).ok === false, 'a maker proof works only for his own phone');
  const pq = { q: 'ഇത് ഏത് ഭാഗം?', o: ['a', 'b', 'c', 'd'], a: 2, t: TS, by: MPH, bn: 'Ramees' }, Q1 = 'm' + MPH + '_-P1';
  ok((await req('PATCH', '', Object.assign({ ['rallyPend/4/' + Q1]: pq }, mp(Q1, MPIN)))).ok, 'maker adds a question into his set (4): pending');
  ok((await req('PATCH', '', Object.assign({ ['rallyPend/5/' + 'm' + MPH + '_-P2']: pq }, mp('m' + MPH + '_-P2', MPIN)))).ok === false, 'maker cannot add into another set');
  ok((await req('PATCH', '', Object.assign({ ['rallyQ/4/' + Q1]: Object.assign({ sl: '0' }, pq), 'rallySlot/4/0': Q1 }, mp(Q1, MPIN)))).ok === false, 'maker cannot approve (write rallyQ) himself');
  ok((await req('PATCH', '', Object.assign({ ['rallyPend/4/m8888888888_-P3']: Object.assign({}, pq, { by: '8888888888' }) }, mp('m8888888888_-P3', MPIN)))).ok === false, 'maker cannot add a question in another maker\'s name');
  ok((await req('PATCH', '', Object.assign({ ['rallyImg/' + Q1]: img, ['rallyPend/4/' + Q1 + '/img']: Q1 }, mp(Q1, MPIN, { n: '4' })))).ok, 'maker adds a picture to his pending question');
  ok((await req('PATCH', '', Object.assign({ ['rallyPend/4/' + Q1 + '/q']: 'edited' }, mp(Q1, MPIN)))).ok, 'maker edits his own pending question');
  // a second maker cannot touch the first maker's questions
  const M2 = '8000000022', mh2 = MH(M2, '123456');
  await req('PATCH', '', { ['rallyMk/' + AH + '/' + M2]: { n: 'Saleem', mh: mh2, s: '4', t: 1 }, ['rallyMkI/' + mh2]: { ph: M2, n: 'Saleem', s: '4' }, 'rallyProof/mk': { k: good, t: TS } });
  ok((await req('PATCH', '', { ['rallyPend/4/' + Q1]: null, ['rallyMProof/' + Q1]: { k: mh2, p: M2, t: TS } })).ok === false, 'another maker cannot delete my question');
  ok((await req('PATCH', '', { ['rallyPend/4/' + Q1 + '/q']: 'x', ['rallyMProof/m' + M2 + '_x']: { k: mh2, p: M2, t: TS } })).ok === false, 'another maker cannot edit my question');
  ok((await req('GET', 'rallyPend/4/' + Q1)).v.q === 'edited', 'pending questions are readable (admin + makers)');
  // admin approves: rallyQ + slot + pending removed, in one write
  const ap = (qid, slot, extra) => Object.assign({ ['rallyQ/4/' + qid]: { q: 'edited', o: ['a', 'b', 'c', 'd'], a: 2, t: TS, by: MPH, bn: 'Ramees', img: qid, sl: slot }, ['rallySlot/4/' + slot]: qid, ['rallyPend/4/' + qid]: null, ['rallyProof/' + qid]: { k: good, t: TS } }, extra || {});
  ok((await req('PATCH', '', ap(Q1, '0'))).ok, 'admin approves: question goes live in set 4 (slot 0), shows who added it');
  ok((await req('GET', 'rallyQ/4/' + Q1)).v.bn === 'Ramees' && (await req('GET', 'rallyPend/4/' + Q1)).v === null, 'approved = in rallyQ, not pending');
  ok((await req('PATCH', '', { ['rallyImg/' + Q1]: 'data:image/jpeg;base64,BBBB', ...mp(Q1, MPIN, { n: '4' }) })).ok === false, 'maker cannot change the picture of an approved question');
  // maker edits his approved question -> back to pending (slot freed)
  ok((await req('PATCH', '', Object.assign({ ['rallyQ/4/' + Q1]: null, 'rallySlot/4/0': null, ['rallyPend/4/' + Q1]: Object.assign({}, pq, { q: 'v2', img: Q1 }) }, mp(Q1, MPIN)))).ok, 'maker edits his approved question: back to pending, slot freed');
  ok((await req('PATCH', '', ap(Q1, '0'))).ok, 'admin approves again');
  // fill set 4 to 30: the 31st approval is refused
  const fill = {}; for (let k = 1; k < 30; k++) { const id = '-F' + String(k).padStart(2, '0'); fill['rallyQ/4/' + id] = { q: 'f' + k, o: ['a', 'b', 'c', 'd'], a: 0, t: TS, sl: String(k) }; fill['rallySlot/4/' + k] = id; fill['rallyProof/' + id] = { k: good, t: TS }; }
  ok((await req('PATCH', '', fill)).ok, 'set 4 filled to 30 approved');
  const Q9 = 'm' + MPH + '_-P9';
  ok((await req('PATCH', '', Object.assign({ ['rallyPend/4/' + Q9]: pq }, mp(Q9, MPIN)))).ok, 'maker can still send a question (pending)');
  const all = []; for (let k = 0; k < 30; k++) all.push((await req('PATCH', '', ap(Q9, String(k)))).ok);
  ok(all.every(x => x === false), 'hard stop: no free slot, the 31st question cannot be approved');
  ok((await req('PATCH', '', ap(Q9, '30'))).ok === false, 'no slot 30');
  // maker deletes his own approved question
  ok((await req('PATCH', '', Object.assign({ ['rallyQ/4/' + Q1]: null, 'rallySlot/4/0': null, ['rallyImg/' + Q1]: null }, mp(Q1, MPIN, { n: '4' })))).ok, 'maker deletes his own approved question (slot + picture too)');
  ok((await req('PATCH', '', Object.assign({ 'rallyQ/4/-F01': null, 'rallySlot/4/1': null }, mp('m' + MPH + '_x', MPIN)))).ok === false, 'maker cannot delete someone else\'s question');
  // remove maker: his PIN stops working at once
  ok((await req('PATCH', '', { ['rallyMk/' + AH + '/' + MPH]: null, ['rallyMkI/' + mh]: null, 'rallyProof/mk': { k: good, t: TS } })).ok, 'admin removes a maker');
  ok((await req('PATCH', '', mp('m' + MPH + '_login', MPIN))).ok === false && (await req('PATCH', '', Object.assign({ ['rallyPend/4/' + Q9]: null }, mp(Q9, MPIN)))).ok === false, 'removed maker: PIN no longer works');
  // new PIN for a maker
  const mh3 = MH(M2, '654321');
  ok((await req('PATCH', '', { ['rallyMk/' + AH + '/' + M2 + '/mh']: mh3, ['rallyMkI/' + mh2]: null, ['rallyMkI/' + mh3]: { ph: M2, n: 'Saleem', s: '4' }, 'rallyProof/mk': { k: good, t: TS } })).ok, 'admin gives a maker a new PIN');
  ok((await req('PATCH', '', { ['rallyMProof/m' + M2 + '_login']: { k: mh2, p: M2, t: TS } })).ok === false && (await req('PATCH', '', { ['rallyMProof/m' + M2 + '_login']: { k: mh3, p: M2, t: TS } })).ok, 'old maker PIN stops, new PIN works');
  ok((await req('PATCH', '', { ['rallyPend/4/' + Q9]: null, ['rallyImg/' + Q9]: null, ['rallyProof/' + Q9]: { k: good, t: TS } })).ok, 'admin deletes a pending question');

  // ---------- rooms v6
  const now = Date.now(), room = { v: 6, code: 'ABC234', host: 'p1', createdAt: now, status: 'lobby', set: 'OPTIONAL QUESTIONS 1', players: { p1: { name: 'A', role: 'r', col: 0, online: true, joinedAt: now }, p2: { name: 'B', role: 'r', col: 1, online: true, joinedAt: now } } };
  ok((await req('PUT', 'rallyRooms/ABC234', Object.assign({}, room, { v: 5 }))).ok === false, 'old v5 rooms (app 3.2) refused');
  ok((await req('PUT', 'rallyRooms/ABC234', Object.assign({}, room, { adm: 'p1' }))).ok === false, 'cannot create a room claiming admin without PIN');
  ok((await req('PUT', 'rallyRooms/ABC234', room)).ok, 'anyone can create a v6 room (no admin)');
  ok((await req('PUT', 'rallyRooms/ABC234/adm', 'p9')).ok === false, 'a player cannot make himself admin');
  ok((await req('PATCH', '', { 'rallyRooms/ABC234/adm': 'pA', 'rallyProof/rABC234': { k: good, t: TS } })).ok, 'admin phone claims the room with the PIN');
  ok((await req('PUT', 'rallyRooms/ABC234/players/p1/ph', '12345')).ok === false, 'phone must be 10 digits starting 6-9');
  const car = { d: 0, b: 100, q: 0, mk: 0, pit: 0, qa: now, ph: '9000000033' }, car2 = Object.assign({}, car, { ph: '8888888888' });
  ok((await req('PUT', 'rallyRooms/ABC234/g', { cars: { p1: Object.assign({}, car, { mk: 5, d: 5 }) }, phase: 'q' })).ok === false, 'a race cannot start with marks already given');
  ok((await req('PUT', 'rallyRooms/ABC234/g', { cars: { p1: car, p2: car2 }, phase: 'q', seq: 0 })).ok, 'race starts: cars with 0 marks');
  ok((await req('PUT', 'rallyRooms/ABC234/g/cars/p1/mk', 5)).ok === false, 'a player cannot give himself marks');
  ok((await req('PUT', 'rallyRooms/ABC234/g/cars/p1/d', 5)).ok === false, 'a player cannot move his own car (steps = marks)');
  ok((await req('PUT', 'rallyRooms/ABC234/g/cars/p1/pit', 1)).ok === false && (await req('PUT', 'rallyRooms/ABC234/g/cars/p1/q', 3)).ok === false, 'a player cannot change his question or pit');
  ok((await req('PUT', 'rallyRooms/ABC234/g/cars/p1/win', 1)).ok === false, 'a player cannot give himself a 🏆 place');
  ok((await req('PUT', 'rallyRooms/ABC234/g/cars/p1/b', 80)).ok, 'other car fields still update (transactions keep working)');
  // answer time = server time only
  ok((await req('PUT', 'rallyRooms/ABC234/g/ans/p1', { k: 'q0', i: 1, at: now - 50000 })).ok === false, 'answer time must be the server time (no faked press time)');
  const qa0 = (await req('GET', 'rallyRooms/ABC234/g/cars/p1/qa')).v;
  // p1 takes ~2.5 s to answer -> admin has ~2.5 s (+2 s network allowance)
  await wait(2500);
  ok((await req('PUT', 'rallyRooms/ABC234/g/ans/p1', { k: 'q0', i: 1, at: TS })).ok, 'player answers (server time)');
  ok((await req('PUT', 'rallyRooms/ABC234/g/ans/p1', { k: 'q0', i: 2, at: TS })).ok === false, 'an answer cannot be changed');
  const cur = () => req('GET', 'rallyRooms/ABC234/g/cars/p1').then(r => r.v);
  const dec = async (dk, add, pk, extra) => { const c = await cur(); return req('PATCH', '', { 'rallyRooms/ABC234/g/cars/p1': Object.assign({}, c, { d: c.d + add, mk: c.mk + add, q: c.q + 1, dk, qa: TS }, extra || {}), 'rallyRooms/ABC234/g/ans/p1': null, 'rallyProof/mABC234': { k: pk, t: TS } }); };
  ok((await dec('n1', 5, bad)).ok === false, 'wrong PIN cannot decide');
  ok((await dec('n1', 9, good)).ok === false, 'at most +8 per decision (5 + nitro 3)');
  { const c = await cur(); ok((await req('PATCH', '', { 'rallyRooms/ABC234/g/cars/p1': Object.assign({}, c, { d: c.d + 3, mk: c.mk + 5, q: 1, dk: 'nx', qa: TS }), 'rallyRooms/ABC234/g/ans/p1': null, 'rallyProof/mABC234': { k: good, t: TS } })).ok === false, 'steps must equal marks (one score)'); }
  { const c = await cur(); ok((await req('PATCH', '', { 'rallyRooms/ABC234/g/cars/p1': Object.assign({}, c, { d: 5, mk: 5, q: 1, dk: 'ny', qa: now }), 'rallyRooms/ABC234/g/ans/p1': null, 'rallyProof/mABC234': { k: good, t: TS } })).ok === false, 'a decision must restart the clock (qa = server time)'); }
  ok((await dec('n1', 5, good)).ok, 'admin ശരി within the window: +5 marks, +5 steps');
  ok((await dec('n2', 3, good)).ok === false, 'a second admin tap on the same answer is refused (first tap stands)');
  // late ശരി: p3's question is shown now; he answers after ~0.5 s; the admin waits ~3.5 s (> 0.5 s + 2 s allowance)
  ok((await req('PUT', 'rallyRooms/ABC234/g/cars/p3', Object.assign({}, car, { ph: '7000000044', qa: TS }))).ok, 'a car can be created with the server time as question time');
  await wait(500); await req('PUT', 'rallyRooms/ABC234/g/ans/p3', { k: 'q0', i: 1, at: TS }); await wait(3500);
  const c2 = (await req('GET', 'rallyRooms/ABC234/g/cars/p3')).v;
  const d2 = (o, dk) => req('PATCH', '', { 'rallyRooms/ABC234/g/cars/p3': Object.assign({}, c2, o, { dk, qa: TS }), 'rallyRooms/ABC234/g/ans/p3': null, 'rallyProof/mABC234': { k: good, t: TS } });
  ok((await d2({ d: 5, mk: 5, q: 1 }, 'L1')).ok === false, 'late ശരി refused (the verify window is over)');
  ok((await d2({ pit: 1, b: 85, brk: 1 }, 'L2')).ok, 'after the window: pit stop (0 marks) is accepted');
  ok((await req('GET', 'rallyRooms/ABC234/g/cars/p3')).v.pit === 1, 'p3 in the pit');
  // repair: getting out of the pit late is refused too; in time it works
  await wait(400); await req('PUT', 'rallyRooms/ABC234/g/ans/p3', { k: 'p0', i: 1, at: TS }); await wait(3500);
  const c3 = (await req('GET', 'rallyRooms/ABC234/g/cars/p3')).v;
  ok((await req('PATCH', '', { 'rallyRooms/ABC234/g/cars/p3': Object.assign({}, c3, { pit: 0, q: 1, dk: 'L3', qa: TS }), 'rallyRooms/ABC234/g/ans/p3': null, 'rallyProof/mABC234': { k: good, t: TS } })).ok === false, 'late repair ശരി refused too');
  ok((await req('PATCH', '', { 'rallyRooms/ABC234/g/cars/p3': Object.assign({}, c3, { pq: 1, dk: 'L4', qa: TS }), 'rallyRooms/ABC234/g/ans/p3': null, 'rallyProof/mABC234': { k: good, t: TS } })).ok, 'late repair: stays in the pit with a new repair question');
  await wait(3000); await req('PUT', 'rallyRooms/ABC234/g/ans/p3', { k: 'p1', i: 1, at: TS }); await wait(1000);
  const c4 = (await req('GET', 'rallyRooms/ABC234/g/cars/p3')).v;
  ok((await req('PATCH', '', { 'rallyRooms/ABC234/g/cars/p3': Object.assign({}, c4, { pit: 0, q: 1, dk: 'L5', qa: TS }), 'rallyRooms/ABC234/g/ans/p3': null, 'rallyProof/mABC234': { k: good, t: TS } })).ok, 'repair ശരി within its window (3 s taken, decided after 1 s): back on track');
  // 🏆 place needs the admin proof
  { const c = await cur(); ok((await req('PATCH', '', { 'rallyRooms/ABC234/g/cars/p1': Object.assign({}, c, { win: 1, wn: 'A' }), 'rallyRooms/ABC234/players/p1': null, 'rallyProof/mABC234': { k: good, t: TS } })).ok, 'admin gives 🏆 place 1 and removes the player'); }
  // score card (admin only) + standing
  const card = { t: TS, code: 'ABC234', rows: [{ p: 1, n: 'A', m: 5, ph: '9000000033' }] };
  ok((await req('PUT', 'rallyCards/' + bad + '/k1', card)).ok === false, 'score card: only the admin can save');
  ok((await req('PUT', 'rallyCards/' + good + '/k1', card)).ok, 'score card saved under the admin PIN (date/time, room code)');
  ok((await req('GET', 'rallyCards/' + good)).v.k1.rows[0].n === 'A' && (await req('GET', 'rallyCards')).ok === false && (await req('GET', 'rallyCards/' + bad)).ok === false, 'old score cards: admin only');
  const SP = 'rallyStand/' + good;
  ok((await req('GET', 'rallyStand')).ok === false && (await req('GET', 'rallyStand/' + bad)).ok === false, 'standing list cannot be read without the admin PIN');
  const add = (m, c, extra) => Object.assign({ [SP + '/g/ABC234']: { t: now }, [SP + '/p/9000000033']: { n: 'A', m, c, lc: 'ABC234', lp: 'p1', lt: now } }, extra || {});
  ok((await req('PATCH', '', add(5, 1))).ok === false, 'standing: refused while the race is not finished');
  await req('PUT', 'rallyRooms/ABC234/status', 'finished');
  ok((await req('PATCH', '', add(50, 1))).ok === false, 'standing: cannot add more than the race marks');
  ok((await req('PATCH', '', add(5, 1))).ok, 'standing: admin adds the finished race marks (winner removed from the room still counts)');
  ok((await req('PATCH', '', { [SP + '/p/9000000033']: { n: 'A', m: 10, c: 2, lc: 'ABC234', lp: 'p1', lt: now } })).ok === false, 'standing: the same race cannot be added twice');
  // v4.1: several games in ONE room («▶ അടുത്ത കളി»): the old game is cleared, new cars are created, the room finishes again.
  // No rules change needed: the same published rules accept all of it.
  ok((await req('PATCH', '', { 'rallyRooms/ABC234/status': 'lobby', 'rallyRooms/ABC234/g': null, 'rallyRooms/ABC234/gm': 3 })).ok, 'next game: finished room goes back to the lobby (game cleared, game number stored)');
  const carNG = { d: 0, q: 0, mk: 0, pit: 0, b: 100, st: 0, ok: 0, tt: 0, nit: 0, brk: 0, lane: 0, rn: 5, ph: '9000000033', qa: TS };
  ok((await req('PATCH', '', { 'rallyRooms/ABC234/status': 'racing', 'rallyRooms/ABC234/g': { set: 'OPTIONAL QUESTIONS 3', gm: 3, order: ['p1'], cars: { p1: carNG }, phase: 'count', startAt: now + 3000, seq: 0 } })).ok, 'next game: new cars start at 0 in the same room (new field rn = 5 accepted)');
  ok((await req('PATCH', '', { 'rallyRooms/ABC234/g/cars/p1/mk': 40, 'rallyRooms/ABC234/g/cars/p1/d': 40 })).ok === false, 'next game: marks still cannot be changed without an admin decision');
  await req('PATCH', '', { 'rallyRooms/ABC234/g/cars/p1/mk': 3, 'rallyRooms/ABC234/g/cars/p1/d': 3, 'rallyRooms/ABC234/status': 'finished' }, true); // (owner = what the admin decisions did)
  const add2 = (m, c, extra) => Object.assign({ [SP + '/g/ABC234_2']: { t: now, gm: 3 }, [SP + '/p/9000000033']: { n: 'A', m, c, lc: 'ABC234', lp: 'p1', lt: now } }, extra || {});
  ok((await req('PATCH', '', add2(8, 2))).ok === false, 'standing, game 2 of the same room: the strict once-per-room check alone refuses it (so the app adds the admin proof)');
  ok((await req('PATCH', '', add2(8, 2, { 'rallyProof/pin': { k: bad, t: TS } }))).ok === false, 'standing, game 2: wrong PIN proof refused');
  ok((await req('PATCH', '', add2(8, 2, { 'rallyProof/pin': { k: good, t: TS } }))).ok, 'standing, game 2: accepted with the admin PIN proof');
  ok((await req('GET', SP + '/p/9000000033')).v.m === 8, 'standing = game 1 (5) + game 2 (3)');
  ok((await req('PUT', 'rallyCards/' + good + '/k2', { t: TS, code: 'ABC234', set: 'OPTIONAL QUESTIONS 3', gm: 3, rows: [{ p: 1, n: 'A', m: 3 }] })).ok && (await req('GET', 'rallyCards/' + good)).v.k2.gm === 3, 'score card with set + game saved (same room code again)');
  // change PIN: standing, makers and score cards move to the new PIN
  const nw = H('new-pin-456');
  const stv = (await req('GET', SP)).v, mkv = (await req('GET', 'rallyMk/' + good)).v, cdv = (await req('GET', 'rallyCards/' + good)).v;
  ok((await req('PATCH', '', { 'rallyAdmin/h': nw, 'rallyProof/pin': { k: bad, t: TS } })).ok === false, 'change PIN needs the old PIN');
  ok((await req('PATCH', '', { 'rallyAdmin/h': nw, 'rallyProof/pin': { k: good, t: TS }, ['rallyStand/' + nw]: stv, [SP]: null, ['rallyMk/' + nw]: mkv, ['rallyMk/' + good]: null, ['rallyCards/' + nw]: cdv, ['rallyCards/' + good]: null })).ok, 'change PIN: standing, makers and score cards move to the new PIN');
  ok((await req('GET', 'rallyStand/' + nw)).v.p['9000000033'].m === 8 && (await req('GET', 'rallyMk/' + nw)).v[M2].n === 'Saleem' && (await req('GET', 'rallyCards/' + nw)).v.k1.code === 'ABC234', 'all kept after PIN change');
  ok((await req('PATCH', '', { ['rallyMProof/m' + M2 + '_login']: { k: mh3, p: M2, t: TS } })).ok, 'makers keep working after an admin PIN change');
  ok((await req('PUT', 'rallyProof/u1', { k: good, t: TS })).ok === false && (await req('PUT', 'rallyProof/u1', { k: nw, t: TS })).ok, 'old PIN stops working, new PIN works');
  // ---------- v4.2: ONE super admin (current PIN = nw) + sub-admins, verify queue (sh)
  {
  const SAH = (ph, pin) => crypto.createHash('sha256').update('zrr-subadm-v42|' + ph + '|' + pin).digest('hex');
  const SPH = '9000000077', SPIN = '730215', ah = SAH(SPH, SPIN), now2 = Date.now();
  const addAd = (k, a) => ({ ['rallyAd/' + nw + '/' + SPH]: { n: 'Faizal', ah: a || ah, t: TS }, ['rallyAdI/' + (a || ah)]: { ph: SPH, n: 'Faizal' }, 'rallyProof/ad': { k, t: TS } });
  ok((await req('PATCH', '', addAd(good))).ok === false, 'old super PIN cannot add an admin');
  ok((await req('PUT', 'rallyAdI/' + ah, { ph: SPH, n: 'X' })).ok === false, 'nobody can add himself as admin');
  ok((await req('PATCH', '', addAd(nw))).ok, 'super admin adds a sub-admin (name, phone, PIN hash)');
  ok((await req('GET', 'rallyAd')).ok === false && (await req('GET', 'rallyAdI')).ok === false, 'admin lists are not readable');
  ok((await req('GET', 'rallyAdI/' + ah)).v.ph === SPH, 'sub-admin login: own record by PIN hash only');
  const sp = (id, k, p, d) => ({ ['rallySProof/' + id]: Object.assign({ k, p: p || SPH, t: TS }, d ? { d } : {}) });
  ok((await req('PATCH', '', sp('l' + SPH, SAH(SPH, '111111')))).ok === false, 'sub-admin login with a wrong PIN refused');
  ok((await req('PATCH', '', sp('l' + SPH, ah))).ok, 'sub-admin login with phone + own PIN');
  ok((await req('PATCH', '', sp('l8888888888', ah, '8888888888'))).ok === false, 'a sub-admin proof works only for his own phone');
  ok((await req('PATCH', '', { ['rallyMk/' + nw + '/' + SPH]: { n: 'Faizal', mh: 'f'.repeat(64), s: '4', t: TS } }, false)).ok, 'super admin also gives the same phone a question-maker record (set 4)');
  // sub-admin cannot do super admin things
  ok((await req('PATCH', '', Object.assign({ ['rallyAd/' + nw + '/9000000088']: { n: 'X', ah: 'e'.repeat(64), t: TS }, ['rallyAdI/' + 'e'.repeat(64)]: { ph: '9000000088', n: 'X' } }, sp('ad', ah)))).ok === false, 'a sub-admin cannot add admins');
  ok((await req('PATCH', '', { ['rallyQ/4/-S1']: { q: 'x', o: ['a', 'b', 'c', 'd'], a: 0, t: TS, sl: '3' }, 'rallySlot/4/3': '-S1', 'rallySProof/-S1': { k: ah, p: SPH, t: TS } })).ok === false, 'a sub-admin cannot approve / add questions directly');
  ok((await req('PATCH', '', { 'rallyAdmin/h': H('x-pin-999'), 'rallySProof/pin': { k: ah, p: SPH, t: TS } })).ok === false, 'a sub-admin cannot change the super PIN');
  // rooms: super room (sa = 1) vs sub-admin room
  const sroom = { v: 6, code: 'SUB234', host: 'pS', createdAt: now2, status: 'lobby', set: 'OPTIONAL QUESTIONS 1', adm: 'pS', vq: 1, players: { pS: { name: 'F', role: 's', col: 0, online: true, joinedAt: now2 }, p1: { name: 'A', role: 'r', col: 0, online: true, joinedAt: now2, ph: '9000000033' }, p2: { name: 'B', role: 'r', col: 1, online: true, joinedAt: now2, ph: '8888888888' } } };
  ok((await req('PATCH', '', Object.assign({ 'rallyRooms/SUB234': sroom }, sp('rSUB234', ah, SPH, 'pX')))).ok === false, 'sub-admin proof must name the admin phone of the room');
  ok((await req('PATCH', '', Object.assign({ 'rallyRooms/SUB234': Object.assign({}, sroom, { sa: 1 }) }, sp('rSUB234', ah, SPH, 'pS')))).ok === false, 'a sub-admin cannot mark a room as super admin room');
  ok((await req('PATCH', '', Object.assign({ 'rallyRooms/SUB234': sroom }, sp('rSUB234', ah, SPH, 'pS')))).ok, 'sub-admin creates his room (admin = his phone, verify queue on)');
  ok((await req('PATCH', '', { 'rallyRooms/SUB234/vq': null })).ok === false, 'verify queue cannot be switched off later');
  const xroom = Object.assign({}, sroom, { code: 'SUP234', adm: 'pZ', sa: 1 });
  ok((await req('PATCH', '', { 'rallyRooms/SUP234': xroom, 'rallyProof/rSUP234': { k: nw, t: TS } })).ok, 'super admin room (sa = 1)');
  ok((await req('PATCH', '', Object.assign({ 'rallyRooms/SUP234/adm': 'pS' }, sp('rSUP234', ah, SPH, 'pS')))).ok === false, 'a sub-admin cannot take a super admin room');
  ok((await req('PATCH', '', Object.assign({ 'rallyRooms/SUP234/adm': 'pS', 'rallyRooms/SUP234/sa': null }, sp('rSUP234', ah, SPH, 'pS')))).ok === false, 'a sub-admin cannot remove the super mark');
  ok((await req('PATCH', '', { 'rallyRooms/SUB234/adm': 'pZ', 'rallyRooms/SUB234/sa': 1, 'rallyProof/rSUB234': { k: nw, t: TS } })).ok, 'super admin can take any room');
  ok((await req('PATCH', '', Object.assign({ 'rallyRooms/SUB234/adm': 'pS' }, sp('rSUB234', ah, SPH, 'pS')))).ok === false, '…and then the sub-admin cannot take it back');
  // fresh sub-admin room for decisions
  const s2 = Object.assign({}, sroom, { code: 'SUB345' });
  ok((await req('PATCH', '', Object.assign({ 'rallyRooms/SUB345': s2 }, sp('rSUB345', ah, SPH, 'pS')))).ok, 'second sub-admin room');
  const cA = { d: 0, b: 100, q: 0, mk: 0, pit: 0, qa: now2, ph: '9000000033' }, cB = Object.assign({}, cA, { ph: '8888888888' });
  await req('PATCH', '', { 'rallyRooms/SUB345/status': 'racing', 'rallyRooms/SUB345/g': { cars: { p1: cA, p2: cB }, phase: 'q', seq: 0, order: ['p1', 'p2'] } });
  await req('PATCH', '', { 'rallyRooms/SUB345/g/cars/p1/qa': TS, 'rallyRooms/SUB345/g/cars/p2/qa': TS }, true);
  await wait(1500); await req('PUT', 'rallyRooms/SUB345/g/ans/p1', { k: 'q0', i: 1, at: TS }); await wait(300); await req('PUT', 'rallyRooms/SUB345/g/ans/p2', { k: 'q0', i: 1, at: TS });
  ok((await req('PUT', 'rallyRooms/SUB345/g/ans/p1/sh', { '.sv': 'timestamp' })).ok === false, 'a player cannot start the admin clock (sh)');
  const r0 = (await req('GET', 'rallyRooms/SUB345/g')).v;
  const decS = (id, o, proofObj) => req('PATCH', '', Object.assign({ ['rallyRooms/SUB345/g/cars/' + id]: Object.assign({}, r0.cars[id], o, { qa: TS }), ['rallyRooms/SUB345/g/ans/' + id]: null }, proofObj));
  ok((await decS('p1', { d: 5, mk: 5, q: 1, dk: 'v1' }, sp('mSUB345', ah, SPH, 'pS'))).ok === false, 'verify queue: ശരി refused before the answer is shown (no sh)');
  ok((await req('PATCH', '', Object.assign({ 'rallyRooms/SUB345/g/ans/p1/sh': TS }, sp('mSUB345', ah, SPH, 'pX')))).ok === false, 'sh only by the room admin phone');
  await wait(2500); // the answer waited 2.5 s in the queue: that time is NOT lost
  ok((await req('PATCH', '', Object.assign({ 'rallyRooms/SUB345/g/ans/p1/sh': TS }, sp('mSUB345', ah, SPH, 'pS')))).ok, 'sub-admin shows answer 1: its clock starts now (sh)');
  ok((await req('PATCH', '', Object.assign({ 'rallyRooms/SUB345/g/ans/p1/sh': now2 }, sp('mSUB345', ah, SPH, 'pS')))).ok === false, 'sh cannot be changed');
  ok((await decS('p1', { d: 5, mk: 5, q: 1, dk: 'v1' }, Object.assign(sp('mSUB345', ah, SPH, 'pS'), { 'rallyRooms/SUB345/g/ans/p2/sh': TS }))).ok, 'sub-admin ശരി inside the shown window (+ next answer shown in the same write)');
  ok(typeof (await req('GET', 'rallyRooms/SUB345/g/ans/p2/sh')).v === 'number', 'answer 2 got its own start time');
  // removed admin: PIN stops at once
  ok((await req('PATCH', '', { ['rallyAd/' + nw + '/' + SPH]: null, ['rallyAdI/' + ah]: null, 'rallyProof/ad': { k: nw, t: TS } })).ok, 'super admin removes the sub-admin');
  const r1 = (await req('GET', 'rallyRooms/SUB345/g')).v;
  ok((await req('PATCH', '', Object.assign({ 'rallyRooms/SUB345/g/cars/p2': Object.assign({}, r1.cars.p2, { d: 3, mk: 3, q: 1, dk: 'v2', qa: TS }), 'rallyRooms/SUB345/g/ans/p2': null }, sp('mSUB345', ah, SPH, 'pS')))).ok === false, 'removed admin: decisions refused at once (rules, not just the screen)');
  ok((await req('PATCH', '', sp('l' + SPH, ah))).ok === false, 'removed admin: login refused');
  ok((await req('PATCH', '', { 'rallyRooms/SUB345/adm': 'pZ', 'rallyRooms/SUB345/sa': 1, 'rallyProof/rSUB345': { k: nw, t: TS } })).ok, 'super admin takes over the room');
  // sub-admin score cards
  const ah2 = SAH(SPH, '555777');
  ok((await req('PATCH', '', addAd(nw, ah2))).ok, 'super admin adds him again with a new PIN');
  const card = { t: TS, code: 'SUB345', rows: [{ p: 1, n: 'A', m: 5, ph: '9000000033' }], st: [{ ph: '9000000033', n: 'A', m: 5 }], gk: 'SUB345_1', lt: now2 };
  ok((await req('PATCH', '', Object.assign({ ['rallyCardsA/' + ah2 + '/c1']: card }, sp('c' + SPH, ah)))).ok === false, 'old PIN cannot save score cards');
  ok((await req('PATCH', '', Object.assign({ ['rallyCardsA/' + ah2 + '/c1']: card }, sp('c' + SPH, ah2)))).ok, 'sub-admin saves his score card');
  ok((await req('GET', 'rallyCardsA/' + ah2)).v.c1.code === 'SUB345' && (await req('GET', 'rallyCardsA')).ok === false && (await req('GET', 'rallyCardsA/' + ah)).ok === false, 'cards: readable only with the current sub-admin hash');
  ok((await req('PATCH', '', Object.assign({ ['rallyCardsA/' + ah2 + '/c1']: null }, sp('c' + SPH, ah2)))).ok === false, 'a sub-admin cannot delete cards');
  ok((await req('PATCH', '', { ['rallyCardsA/' + ah2 + '/c1/sd']: 1, ['rallyStand/' + nw + '/g/SUB345_1']: { t: now2, gm: 1 }, ['rallyStand/' + nw + '/p/9000000033']: { n: 'A', m: 13, c: 3, lc: 'SUB345', lp: 'sub', lt: now2 }, 'rallyProof/pin': { k: nw, t: TS }, 'rallyProof/cs': { k: nw, t: TS } })).ok, 'super admin adds the sub-admin game to the standing');
  ok((await req('GET', 'rallyStand/' + nw + '/p/9000000033')).v.m === 13, 'standing includes the sub-admin game');
  ok((await req('PATCH', '', { ['rallyCardsA/' + ah2 + '/c1']: null, ['rallyCards/' + nw + '/ac1']: card, ['rallyAd/' + nw + '/' + SPH]: null, ['rallyAdI/' + ah2]: null, 'rallyProof/ad': { k: nw, t: TS }, 'rallyProof/cs': { k: nw, t: TS } })).ok, 'remove: his cards move to the super admin list');
  // super PIN change: sub-admin list moves too, old PIN out
  ok((await req('PATCH', '', addAd(nw, ah2))).ok, 'admin added again');
  const nw2 = H('third-pin-789'), adv = (await req('GET', 'rallyAd/' + nw)).v;
  ok((await req('PATCH', '', { 'rallyAdmin/h': nw2, 'rallyProof/pin': { k: nw, t: TS }, ['rallyAd/' + nw2]: adv, ['rallyAd/' + nw]: null })).ok, 'super PIN change moves the admin list');
  ok((await req('PATCH', '', sp('l' + SPH, ah2))).ok, 'sub-admins keep working after a super PIN change');
  ok((await req('PUT', 'rallyProof/u1', { k: nw, t: TS })).ok === false && (await req('PATCH', '', addAd(nw, ah2))).ok === false, 'old super PIN cannot unlock or add admins any more');
  }
  // cricket paths unchanged
  ok((await req('PUT', 'rooms/ABC234', { v: 2, code: 'ABC234', host: 'p1', createdAt: now, status: 'lobby', players: { p1: { name: 'A' } } })).ok, 'cricket quiz rooms still work');
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
