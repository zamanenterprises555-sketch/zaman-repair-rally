// Firebase rules test (REST, local emulator):  firebase emulators:start --only database  then  node tests/rules.test.js
const crypto = require('crypto');
const DB = process.env.DBURL || 'http://127.0.0.1:9000', NS = '?ns=zaman-6587f-default-rtdb';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const req = async (method, path, body, admin) => { const r = await fetch(DB + '/' + path + '.json' + NS, { method, headers: admin ? { Authorization: 'Bearer owner' } : {}, body: body === undefined ? undefined : JSON.stringify(body) }); return { ok: r.ok, v: await r.json().catch(() => null) }; };
const TS = { '.sv': 'timestamp' }, H = s => crypto.createHash('sha256').update('zrr-admin-v3|' + s).digest('hex');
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
  ok((await req('PATCH', '', { 'rallyQ/3/-Kq1': q, 'rallyImg/-Kq1': img, 'rallyProof/-Kq1': { k: good, t: TS } })).ok, 'admin adds question + image in one write');
  ok((await req('GET', 'rallyQ')).v['3']['-Kq1'].q === q.q, 'everyone can read the questions');
  ok((await req('GET', 'rallyImg/-Kq1')).v === img, 'everyone can read the image');
  ok((await req('GET', 'rallyImg')).ok === false, 'image list is not readable (one by one only)');
  ok((await req('PUT', 'rallyQ/3/-Kq1/q', 'hacked')).ok === false, 'non-admin cannot edit later (old proof)');
  ok((await req('DELETE', 'rallyQ/3/-Kq1')).ok === false, 'non-admin cannot delete');
  ok((await req('PUT', 'rallyImg/-Kq1', img)).ok === false, 'non-admin cannot replace an image');
  ok((await req('PATCH', '', { 'rallyQ/3/-Kq2': Object.assign({}, q, { a: 7, img: null }), 'rallyProof/-Kq2': { k: good, t: TS } })).ok === false, 'bad answer index refused');
  ok((await req('PATCH', '', { 'rallyImg/-Kq3': 'data:text/html;base64,AAA', 'rallyProof/-Kq3': { k: good, t: TS } })).ok === false, 'only JPEG data images');
  ok((await req('PATCH', '', { 'rallyImg/-Kq3': 'data:image/jpeg;base64,' + 'A'.repeat(210000), 'rallyProof/-Kq3': { k: good, t: TS } })).ok === false, 'image size limit (200 kB)');
  ok((await req('PATCH', '', { 'rallyQ/3/-Kq1': null, 'rallyImg/-Kq1': null, 'rallyProof/-Kq1': { k: good, t: TS } })).ok, 'admin deletes question + image');
  // rooms: v3, admin claim needs proof
  const now = Date.now(), room = { v: 5, code: 'ABC234', host: 'p1', createdAt: now, status: 'lobby', set: 'OPTIONAL QUESTIONS 1', players: { p1: { name: 'A', role: 'r', col: 0, online: true, joinedAt: now } } };
  ok((await req('PUT', 'rallyRooms/ABC234', Object.assign({}, room, { v: 1 }))).ok === false && (await req('PUT', 'rallyRooms/ABC234', Object.assign({}, room, { v: 3 }))).ok === false && (await req('PUT', 'rallyRooms/ABC234', Object.assign({}, room, { v: 4 }))).ok === false, 'old rooms (v1 = v2 app, v3 = 3.0, v4 = 3.1) refused');
  ok((await req('PUT', 'rallyRooms/ABC234', Object.assign({}, room, { adm: 'p1' }))).ok === false, 'cannot create a room claiming admin without PIN');
  ok((await req('PUT', 'rallyRooms/ABC234', room)).ok, 'anyone can create a v5 room (no admin)');
  ok((await req('PUT', 'rallyRooms/ABC234/adm', 'p9')).ok === false, 'a player cannot make himself admin');
  ok((await req('PATCH', '', { 'rallyRooms/ABC234/adm': 'pA', 'rallyProof/rABC234': { k: bad, t: TS } })).ok === false, 'wrong PIN cannot claim room admin');
  ok((await req('PATCH', '', { 'rallyRooms/ABC234/adm': 'pA', 'rallyProof/rABC234': { k: good, t: TS } })).ok, 'admin phone claims the room with the PIN');
  const cur = (await req('GET', 'rallyRooms/ABC234')).v; cur.status = 'racing';
  ok((await req('PUT', 'rallyRooms/ABC234', cur)).ok, 'normal room updates keep working (admin unchanged)');
  cur.adm = 'p1'; ok((await req('PUT', 'rallyRooms/ABC234', cur)).ok === false, 'room update cannot change the admin');
  // v3.2: phone numbers, protected marks (only an admin decision changes a car's marks)
  ok((await req('PUT', 'rallyRooms/ABC234/players/p1/ph', '12345')).ok === false && (await req('PUT', 'rallyRooms/ABC234/players/p1/ph', '5876543210')).ok === false, 'phone must be 10 digits starting 6-9');
  ok((await req('PUT', 'rallyRooms/ABC234/players/p1/ph', '9876543210')).ok, 'valid phone accepted');
  const car = { d: 0, b: 100, q: 0, mk: 0, ph: '9876543210' };
  ok((await req('PUT', 'rallyRooms/ABC234/g', { cars: { p1: Object.assign({}, car, { mk: 5 }) }, phase: 'q' })).ok === false, 'a race cannot start with marks already given');
  ok((await req('PUT', 'rallyRooms/ABC234/g', { cars: { p1: car, p2: Object.assign({}, car, { ph: '8888888888' }) }, phase: 'q', seq: 0 })).ok, 'race starts: cars with 0 marks');
  ok((await req('PUT', 'rallyRooms/ABC234/g/cars/p1/mk', 5)).ok === false, 'a player cannot give himself marks');
  const rm = (await req('GET', 'rallyRooms/ABC234')).v; rm.g.cars.p1.mk = 20;
  ok((await req('PUT', 'rallyRooms/ABC234', rm)).ok === false, 'a whole-room write cannot change marks either');
  ok((await req('PUT', 'rallyRooms/ABC234/g/cars/p1/dk', 'x')).ok === false, 'a player cannot fake an admin decision');
  ok((await req('PUT', 'rallyRooms/ABC234/g/cars/p1/ph', '7777777777')).ok === false, 'a car phone cannot be changed in the race');
  ok((await req('PUT', 'rallyRooms/ABC234/g/cars/p1/d', 5)).ok, 'other car fields still update (transactions keep working)');
  await req('PUT', 'rallyRooms/ABC234/g/ans/p1', { k: 'q0', i: 1, at: now });
  const dec = (dk, mk, pk) => ({ 'rallyRooms/ABC234/g/cars/p1': Object.assign({}, car, { d: 5, q: 1, mk, dk }), 'rallyRooms/ABC234/g/ans/p1': null, 'rallyProof/mABC234': { k: pk, t: TS } });
  ok((await req('PATCH', '', dec('n1', 5, bad))).ok === false, 'wrong PIN cannot decide');
  ok((await req('PATCH', '', dec('n1', 6, good))).ok === false, 'at most +5 marks per decision');
  ok((await req('PATCH', '', dec('n1', 5, good))).ok, 'admin decision (PIN proof + waiting answer): +5 marks');
  ok((await req('PATCH', '', dec('n2', 3, good))).ok === false, 'a second admin tap on the same answer is refused (first tap stands)');
  ok((await req('PATCH', '', { 'rallyRooms/ABC234/g/cars/p2': Object.assign({}, car, { ph: '8888888888', mk: 3, dk: 'n3' }), 'rallyProof/mABC234': { k: good, t: TS } })).ok === false, 'no marks for a car that has not answered');
  await req('DELETE', 'rallyRooms/ABC234/g/cars/p1/mk');
  ok((await req('PUT', 'rallyRooms/ABC234/g/cars/p1/mk', 3)).ok === false, 'delete + re-add marks cannot inflate (only 0 allowed)');
  await req('PATCH', '', dec('n4', 5, good)); // admin puts it back for the standing test (answer is gone, so refused) -> set 0 then re-decide
  await req('PUT', 'rallyRooms/ABC234/g/cars/p1/mk', 0); await req('PUT', 'rallyRooms/ABC234/g/ans/p1', { k: 'q1', i: 1, at: now });
  ok((await req('PATCH', '', dec('n5', 5, good))).ok, 'admin decides again (+5)');
  // cross-game standing: stored under the PIN hash; only the admin can read; only a finished race adds; no double adding
  const SP = 'rallyStand/' + good;
  ok((await req('GET', 'rallyStand')).ok === false && (await req('GET', 'rallyStand/' + bad)).ok === false, 'standing list cannot be read without the admin PIN');
  const add = (m, c, extra) => Object.assign({ [SP + '/g/ABC234']: { t: now }, [SP + '/p/9876543210']: { n: 'A', m, c, lc: 'ABC234', lp: 'p1', lt: now } }, extra || {});
  ok((await req('PATCH', '', add(5, 1))).ok === false, 'standing: refused while the race is not finished');
  await req('PUT', 'rallyRooms/ABC234/status', 'finished');
  ok((await req('PATCH', '', { ['rallyStand/' + bad + '/g/ABC234']: { t: now }, ['rallyStand/' + bad + '/p/9876543210']: { n: 'A', m: 5, c: 1, lc: 'ABC234', lp: 'p1', lt: now } })).ok === false, 'standing: a player (no PIN) cannot write');
  ok((await req('PATCH', '', add(50, 1))).ok === false, 'standing: cannot add more than the race marks');
  ok((await req('PATCH', '', add(5, 1, { [SP + '/p/8888888888']: { n: 'B', m: 5, c: 1, lc: 'ABC234', lp: 'p1', lt: now } }))).ok === false, 'standing: marks only to the phone that earned them');
  ok((await req('PATCH', '', add(5, 1))).ok, 'standing: admin adds the finished race marks');
  ok((await req('GET', SP)).v.p['9876543210'].m === 5, 'admin reads the standing');
  ok((await req('PATCH', '', { [SP + '/p/9876543210']: { n: 'A', m: 10, c: 2, lc: 'ABC234', lp: 'p1', lt: now } })).ok === false, 'standing: the same race cannot be added twice');
  ok((await req('PUT', SP + '/p/9876543210/m', 99)).ok === false, 'standing: total cannot be edited');
  // a second finished game adds to the same phone
  await req('PUT', 'rallyRooms/XYZ234', Object.assign({}, room, { code: 'XYZ234', createdAt: now + 5 }));
  await req('PUT', 'rallyRooms/XYZ234/g', { cars: { q1: Object.assign({}, car) }, phase: 'q', seq: 0 });
  await req('PUT', 'rallyRooms/XYZ234/g/ans/q1', { k: 'q0', i: 1, at: now });
  ok((await req('PATCH', '', { 'rallyRooms/XYZ234/g/cars/q1': Object.assign({}, car, { mk: 3, dk: 'z1' }), 'rallyRooms/XYZ234/g/ans/q1': null, 'rallyProof/mXYZ234': { k: good, t: TS } })).ok, 'game 2: admin gives 3 marks');
  await req('PUT', 'rallyRooms/XYZ234/status', 'finished');
  ok((await req('PATCH', '', { [SP + '/g/XYZ234']: { t: now + 5 }, [SP + '/p/9876543210']: { n: 'A', m: 8, c: 2, lc: 'XYZ234', lp: 'q1', lt: now + 5 } })).ok, 'game 2 added: total 5 + 3 = 8, games 2');
  // change PIN
  const nw = H('new-pin-456');
  ok((await req('PATCH', '', { 'rallyAdmin/h': nw, 'rallyProof/pin': { k: bad, t: TS } })).ok === false, 'change PIN needs the old PIN');
  const stv = (await req('GET', SP)).v;
  ok((await req('PATCH', '', { 'rallyAdmin/h': nw, 'rallyProof/pin': { k: good, t: TS }, ['rallyStand/' + nw]: stv, [SP]: null })).ok, 'change PIN with the old PIN (standing moves to the new PIN)');
  ok((await req('GET', 'rallyStand/' + nw)).v.p['9876543210'].m === 8, 'standing kept after PIN change');
  ok((await req('PUT', 'rallyProof/u1', { k: good, t: TS })).ok === false && (await req('PUT', 'rallyProof/u1', { k: nw, t: TS })).ok, 'old PIN stops working, new PIN works');
  ok((await req('GET', SP)).ok === false, 'old PIN hash no longer reads the standing');
  // cricket paths unchanged
  ok((await req('PUT', 'rooms/ABC234', { v: 2, code: 'ABC234', host: 'p1', createdAt: now, status: 'lobby', players: { p1: { name: 'A' } } })).ok, 'cricket quiz rooms still work');
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
