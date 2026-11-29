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
  const now = Date.now(), room = { v: 4, code: 'ABC234', host: 'p1', createdAt: now, status: 'lobby', set: 'OPTIONAL QUESTIONS 1', players: { p1: { name: 'A', role: 'r', col: 0, online: true, joinedAt: now } } };
  ok((await req('PUT', 'rallyRooms/ABC234', Object.assign({}, room, { v: 1 }))).ok === false && (await req('PUT', 'rallyRooms/ABC234', Object.assign({}, room, { v: 3 }))).ok === false, 'old rooms (v1 = v2 app, v3 = 3.0.0) refused');
  ok((await req('PUT', 'rallyRooms/ABC234', Object.assign({}, room, { adm: 'p1' }))).ok === false, 'cannot create a room claiming admin without PIN');
  ok((await req('PUT', 'rallyRooms/ABC234', room)).ok, 'anyone can create a v4 room (no admin)');
  ok((await req('PUT', 'rallyRooms/ABC234/adm', 'p9')).ok === false, 'a player cannot make himself admin');
  ok((await req('PATCH', '', { 'rallyRooms/ABC234/adm': 'pA', 'rallyProof/rABC234': { k: bad, t: TS } })).ok === false, 'wrong PIN cannot claim room admin');
  ok((await req('PATCH', '', { 'rallyRooms/ABC234/adm': 'pA', 'rallyProof/rABC234': { k: good, t: TS } })).ok, 'admin phone claims the room with the PIN');
  const cur = (await req('GET', 'rallyRooms/ABC234')).v; cur.status = 'racing';
  ok((await req('PUT', 'rallyRooms/ABC234', cur)).ok, 'normal room updates keep working (admin unchanged)');
  cur.adm = 'p1'; ok((await req('PUT', 'rallyRooms/ABC234', cur)).ok === false, 'room update cannot change the admin');
  // change PIN
  const nw = H('new-pin-456');
  ok((await req('PATCH', '', { 'rallyAdmin/h': nw, 'rallyProof/pin': { k: bad, t: TS } })).ok === false, 'change PIN needs the old PIN');
  ok((await req('PATCH', '', { 'rallyAdmin/h': nw, 'rallyProof/pin': { k: good, t: TS } })).ok, 'change PIN with the old PIN');
  ok((await req('PUT', 'rallyProof/u1', { k: good, t: TS })).ok === false && (await req('PUT', 'rallyProof/u1', { k: nw, t: TS })).ok, 'old PIN stops working, new PIN works');
  // cricket paths unchanged
  ok((await req('PUT', 'rooms/ABC234', { v: 2, code: 'ABC234', host: 'p1', createdAt: now, status: 'lobby', players: { p1: { name: 'A' } } })).ok, 'cricket quiz rooms still work');
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
