/* Zaman Repair Rally - race engine (v3.2)
 * Pure rules shared by Solo and Multiplayer. Solo applies actions to a local
 * copy; multiplayer applies the SAME actions inside a Firebase transaction.
 * Questions: questions.js (the same file as Zaman Cricket Quiz, sets 1-2) plus
 * custom OPTIONAL sets 3, 4, ... added in the app (Firebase rallyQ/).
 * v3.1 rules: no answer time limit and no reading time. Answering does not move a car.
 * Every car has its OWN question number. The game admin tests outside the app and marks one car:
 *  ശരി = that car alone moves +5 and gets its next question at once (nobody waits for anybody);
 *  തെറ്റ് = that car goes to the pit stop and gets a repair question; when the admin approves the repair
 *  the car is back on the track and gets its next question. Who is ahead = who was approved more.
 * v3.2: the room admin (PIN phone) has NO car. The admin decides ONE person at a time, in answer order
 *  (queue = everyone waiting, earliest press first). Marks per checkpoint question, by order of ശരി:
 *  5, 3, 2, then 1. തെറ്റ് = 0 (takes no slot). Repair questions = 0. Racers in a room need a 10-digit phone.
 */
(function (root) {
  'use strict';
  var LAPS = 3, CPS = 10, ROUNDS = LAPS * CPS, LAP_STEPS = 50, FINISH = LAPS * LAP_STEPS;
  var MAX_RACERS = 11, MIN_RACERS = 2, SET_SIZE = 30, MAX_PLAYERS = 40, ROOM_V = 5, FIRST_CUSTOM = 3;
  var MARKS = [5, 3, 2], MARK_REST = 1;
  var REVEAL_MS = 4500, COUNT_MS = 3000, READ_MS = 0; // v3: no reading time, no answer time limit
  var NITRO_EVERY = 3, NITRO_BONUS = 3, NITRO_COST = 12, NITRO_MIN = 15;
  var BAT_START = 100, BAT_DRIVE = 4, BAT_OK = 6, BAT_TOPIC = 14, BAT_WRONG = 15, BAT_LOW = 20, BAT_PIT = 60;
  var SET_TYPES = [
    { key: 'OPTIONAL QUESTIONS', ml: 'ഓപ്ഷൻ ചോദ്യങ്ങൾ', re: /^OPTIONAL/ },
    { key: 'ONE WORD QUESTIONS', ml: 'ഒറ്റവാക്ക് ഉത്തരം', re: /^ONE\s*WORD/ },
    { key: 'MINIMUM 3 SENTENCES', ml: 'കുറഞ്ഞത് 3 വാക്യം', re: /^MINIMUM\s*3/ },
    { key: 'MINIMUM 5 SENTENCES', ml: 'കുറഞ്ഞത് 5 വാക്യം', re: /^MINIMUM\s*5/ },
    { key: 'PICTURE IDENTIFYING', ml: 'ചിത്രം തിരിച്ചറിയൽ', re: /^PICTURE/ }
  ];
  // steps by ORDER among the cars the admin marked correct (1st, 2nd, 3rd, everyone after)
  var STEP = 5; // every approved answer: +5 (30 approvals x 5 = 150 = finish; nitro is a bonus, low battery -1)
  var COLORS = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#fb8c00', '#8e24aa', '#00acc1', '#f06292', '#ffffff', '#6d4c41', '#c0ca33'];
  var COLOR_ML = ['ചുവപ്പ്', 'നീല', 'മഞ്ഞ', 'പച്ച', 'ഓറഞ്ച്', 'വയലറ്റ്', 'സിയാൻ', 'പിങ്ക്', 'വെള്ള', 'ബ്രൗൺ', 'ലൈം'];
  var TOPIC = /ബാറ്ററ|ചാർജ|പവർ|വോൾട്ട|battery|charg|power|volt|mah/i;
  var MK_OK = 1, MK_BAD = 2; // admin marks: correct / wrong

  function setType(name) {
    var n = String(name || '').toUpperCase().replace(/\s+/g, ' ').trim();
    for (var i = 0; i < SET_TYPES.length; i++) if (SET_TYPES[i].re.test(n)) return SET_TYPES[i];
    return null;
  }
  function isMcq(q) { return !!q && Array.isArray(q.o) && q.o.length > 1 && typeof q.a === 'number'; }
  function setNumber(name) { var m = String(name).match(/(\d+)\s*$/); return m ? +m[1] : 0; }
  function optName(n) { return 'OPTIONAL QUESTIONS ' + n; }
  // A race needs 30 multiple-choice questions (one per checkpoint).
  function setPlayable(qs, name) {
    var a = qs && qs[name];
    return !!(a && setType(name) && a.length >= SET_SIZE && a.slice(0, SET_SIZE).every(isMcq));
  }
  function listSets(qs) {
    qs = qs || {};
    return SET_TYPES.map(function (t) {
      var sets = Object.keys(qs).filter(function (k) { var st = setType(k); return st && st.key === t.key; })
        .sort(function (a, b) { return setNumber(a) - setNumber(b); })
        .map(function (k) { return { name: k, count: (qs[k] || []).length, ok: setPlayable(qs, k) }; });
      return { type: t, sets: sets };
    });
  }
  // custom questions (Firebase rallyQ/{setNumber}/{id}) -> question arrays, in the order they were added
  function customSets(raw) {
    var out = {};
    Object.keys(raw || {}).forEach(function (n) {
      if (!/^\d{1,3}$/.test(n) || +n < FIRST_CUSTOM) return;
      var m = raw[n] || {}, arr = Object.keys(m).sort().map(function (id) {
        var x = m[id] || {}, o = Array.isArray(x.o) ? x.o.slice(0, 4) : [0, 1, 2, 3].map(function (k) { return (x.o || {})[k]; });
        var q = { id: id, q: String(x.q || ''), o: o.map(function (v) { return String(v == null ? '' : v); }), a: +x.a, type: 'mcq' };
        if (x.img) q.img = String(x.img);
        return q;
      }).filter(isMcq);
      if (arr.length) out[optName(+n)] = arr;
    });
    return out;
  }
  function mergeSets(base, custom) {
    var out = {}; Object.keys(base || {}).forEach(function (k) { out[k] = base[k]; });
    Object.keys(custom || {}).forEach(function (k) { if (setNumber(k) >= FIRST_CUSTOM) out[k] = custom[k]; });
    return out;
  }
  // where a NEW custom question goes: OPTIONAL QUESTIONS 3 until it has 30, then 4, 5, ...
  function nextCustomSet(raw) {
    for (var n = FIRST_CUSTOM; n < 1000; n++) { var c = Object.keys((raw || {})[n] || {}).length; if (c < SET_SIZE) return { n: n, name: optName(n), count: c }; }
    return null;
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function rnd(seed) { var s = (seed >>> 0) || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

  function validPh(ph) { return /^[6-9][0-9]{9}$/.test(String(ph || '')); }
  function cleanPh(ph) { var d = String(ph || '').replace(/\D/g, ''); if (d.length === 12 && d.slice(0, 2) === '91') d = d.slice(2); if (d.length === 11 && d.charAt(0) === '0') d = d.slice(1); return d; }
  function marksFor(slot) { return slot < MARKS.length ? MARKS[slot] : MARK_REST; }
  // racers = players with a car. The room admin never has a car (controller only).
  function racerIds(room) {
    return Object.keys(room.players || {}).filter(function (id) { return room.players[id].role === 'r' && id !== room.adm; })
      .sort(function (a, b) { return (room.players[a].joinedAt || 0) - (room.players[b].joinedAt || 0) || (a < b ? -1 : 1); });
  }
  function freeColor(room) {
    var used = {}; racerIds(room).forEach(function (id) { used[room.players[id].col] = 1; });
    for (var i = 0; i < COLORS.length; i++) if (!used[i]) return i;
    return 0;
  }
  function newRoom(o) {
    var r = { v: ROOM_V, code: o.code, host: o.pid, createdAt: o.now || 0, solo: !!o.solo, status: 'lobby', set: o.set || 'OPTIONAL QUESTIONS 1', players: {} };
    if (o.adm) r.adm = o.adm;
    r.players[o.pid] = { name: o.name, role: o.adm === o.pid ? 's' : 'r', col: 0, online: true, joinedAt: o.now || 0 }; // admin: no car
    if (validPh(o.ph)) r.players[o.pid].ph = o.ph;
    if (o.th) r.players[o.pid].th = o.th;
    return r;
  }
  function normalize(room) {
    if (!room) return room;
    room.players = room.players || {}; room.ban = room.ban || {};
    Object.keys(room.players).forEach(function (id) { var p = room.players[id]; if (!p || !p.name) { delete room.players[id]; return; } if (!p.role) p.role = 's'; if (p.col == null) p.col = 0; }); // no name = left-over 'online' flag
    var g = room.g;
    if (g) {
      g.order = g.order || []; g.cars = g.cars || {}; g.ans = g.ans || {}; g.miss = g.miss || {}; g.pool = g.pool || []; g.prank = g.prank || []; g.qo = g.qo || []; g.qp = g.qp || []; g.pp = g.pp || []; g.qm = g.qm || {};
      g.order.forEach(function (id) {
        var c = g.cars[id] = g.cars[id] || {};
        ['d', 'st', 'pit', 'fin', 'ok', 'tt', 'nit', 'brk', 'lane', 'q', 'pq', 'qa', 'mk'].forEach(function (k) { c[k] = c[k] || 0; });
        if (c.b == null) c.b = BAT_START;
        if (c.fr == null) c.fr = -1;
        g.miss[id] = g.miss[id] || [];
      });
    }
    return room;
  }
  // The game admin is the phone that unlocked admin with the PIN (room.adm), never just the room creator.
  // In Solo the player is the admin of their own local game.
  function isAdmin(room, by) { return by === 'solo' || (!!room.adm && by === room.adm); }
  // option order for one question, e.g. "2031" (display index -> original index)
  function permute(q, pm) {
    if (!q || !pm || !isMcq(q)) return q;
    var idx = String(pm).split('').map(Number);
    if (idx.length !== q.o.length) return q;
    var r = { q: q.q, o: idx.map(function (k) { return q.o[k]; }), a: idx.indexOf(q.a), type: q.type };
    if (q.img) r.img = q.img; if (q.id) r.id = q.id;
    return r;
  }
  // ref "SET|5" (index) or "SET|#id" (custom question id: stays right even if another question is deleted)
  function qOf(qs, ref, pm) {
    var p = String(ref).split('|'), a = qs[p[0]] || [], tok = p[1] || '0', q;
    if (tok.charAt(0) === '#') { var id = tok.slice(1); for (var k = 0; k < a.length; k++) if (a[k] && a[k].id === id) { q = a[k]; break; } return { s: p[0], i: tok, q: permute(q, pm), pm: pm || '' }; }
    return { s: p[0], i: +tok, q: permute(a[+tok], pm), pm: pm || '' };
  }
  function refOf(set, q, i) { return set + '|' + (q && q.id ? '#' + q.id : i); }
  // question a car must answer this round: the (shuffled) checkpoint question, or its repair question in the pit
  // the question one car must answer NOW: its own checkpoint question c.q, or its repair question in the pit
  function qkey(c) { return c.pit ? 'p' + c.pq : 'q' + c.q; }
  function questionFor(room, id, qs) {
    var g = room.g, c = g.cars[id];
    if (!c) return null;
    var x;
    if (c.pit) { var k = (c.pq || 0) % g.pool.length; x = qOf(qs, g.pool[k], (g.pp || [])[k]); x.pit = true; x.key = qkey(c); return x; }
    if (c.q >= g.qo.length) return null;
    x = qOf(qs, g.qo[c.q], (g.qp || [])[c.q]); x.pit = false; x.key = qkey(c); return x;
  }
  function isDone(c) { return !!(c.out || c.fin || (!c.pit && c.q >= ROUNDS)); }
  function activeIds(room) { var g = room.g; return g.order.filter(function (id) { return id !== room.adm && !isDone(g.cars[id]); }); }
  // the admin's queue: everyone who answered and waits for a decision, earliest press first
  function queue(room) {
    var g = room.g; if (!g || g.phase !== 'q') return [];
    return activeIds(room).filter(function (id) { return answered(room, id); })
      .sort(function (a, b) { return pressAt(g.ans[a]) - pressAt(g.ans[b]) || (a < b ? -1 : 1); });
  }
  // marks the NEXT ശരി on this checkpoint question would get (5, 3, 2, 1); 0 in the pit
  function nextMarks(room, id) { var g = room.g, c = g.cars[id]; if (!c || c.pit) return 0; return marksFor(+(g.qm['q' + c.q] || 0)); }
  // this game's marks: most marks first (then the race position)
  function marksRank(room) {
    var g = room.g, pos = ranking(room);
    return pos.slice().sort(function (a, b) { var A = g.cars[a], B = g.cars[b]; return (A.out ? 1 : 0) - (B.out ? 1 : 0) || (B.mk || 0) - (A.mk || 0) || pos.indexOf(a) - pos.indexOf(b); });
  }
  function answered(room, id) { var a = room.g.ans[id], c = room.g.cars[id]; return !!(a && c && a.k === qkey(c)); }
  function pressAt(an) { return (an && typeof an.at === 'number') ? an.at : (an ? (+an.t || 0) * 1000 : Infinity); }
  // admin view: active cars grouped by the question they are on now; in each group the press order (earliest first)
  function adminView(room, qs) {
    var g = room.g, groups = {}, keys = [];
    activeIds(room).forEach(function (id) {
      var c = g.cars[id], x = questionFor(room, id, qs); if (!x) return;
      var gk = x.pit ? 'pit|' + x.s + '|' + x.i : 'cp|' + c.q;
      var an = answered(room, id) ? g.ans[id] : null, q = x.q;
      var e = { id: id, ans: !!an, i: an ? +an.i : -1, at: pressAt(an), t: an ? +an.t || 0 : 0, appOk: !!(an && q && +an.i === q.a), pit: !!c.pit, x: x, n: c.q };
      if (!groups[gk]) { groups[gk] = { key: gk, pit: !!c.pit, n: c.q, x: x, list: [] }; keys.push(gk); }
      groups[gk].list.push(e);
    });
    var out = keys.map(function (k) {
      var gr = groups[k];
      gr.list.sort(function (A, B) { return (A.ans === B.ans ? 0 : A.ans ? -1 : 1) || A.at - B.at || (A.id < B.id ? -1 : 1); });
      var f = gr.list.filter(function (e) { return e.appOk; })[0]; gr.firstOk = f ? f.id : null;
      gr.waiting = gr.list.filter(function (e) { return e.ans; }).length;
      return gr;
    });
    // groups with answers waiting for a decision first, then by how far along they are
    out.sort(function (A, B) { return (B.waiting ? 1 : 0) - (A.waiting ? 1 : 0) || B.n - A.n || (A.pit ? 1 : 0) - (B.pit ? 1 : 0); });
    return out;
  }
  function ranking(room) {
    var g = room.g;
    return g.order.slice().sort(function (a, b) {
      var A = g.cars[a], B = g.cars[b];
      if (!!A.out !== !!B.out) return A.out ? 1 : -1;
      if (A.fin && B.fin) return A.fin - B.fin;
      if (A.fin || B.fin) return A.fin ? -1 : 1;
      return B.d - A.d || B.ok - A.ok || A.tt - B.tt || (a < b ? -1 : 1);
    });
  }
  function finishIfDone(room) {
    var g = room.g;
    if (activeIds(room).length === 0) { room.status = 'finished'; g.phase = 'done'; g.rank = ranking(room); }
  }

  function reduce(roomIn, a, qs) {
    var room = normalize(clone(roomIn)); var P = room.players; var g = room.g;
    function err(m) { return { error: m }; }
    var t = a.type, nowT = a.now || 0;
    if (t === 'join') {
      if (!a.pid) return err('?');
      var p = P[a.pid], ph = validPh(a.ph) ? a.ph : '';
      if (room.ban[a.pid] || (ph && room.ban['n' + ph])) return err('അഡ്മിൻ നിങ്ങളെ ഈ റൂമിൽ നിന്ന് നീക്കിയിരിക്കുന്നു');
      var dup = ph ? Object.keys(P).filter(function (id) { return id !== a.pid && P[id].ph === ph; })[0] : null;
      if (dup) {
        if (room.status !== 'lobby' || P[dup].online) return err('ഈ ഫോൺ നമ്പർ ഇതിനകം ഈ റൂമിൽ ഉണ്ട്');
        delete P[dup]; // same person, new phone/app: the old (offline) lobby entry goes
      }
      if (p) {
        p.online = true; if (a.name) p.name = String(a.name).slice(0, 20); if (a.th) p.th = a.th;
        if (ph && room.status === 'lobby') p.ph = ph;
        if (!room.solo && p.role === 'r' && !validPh(p.ph) && room.status === 'lobby') p.role = 's'; // racers need a phone number
        return { room: room };
      }
      if (Object.keys(P).length >= MAX_PLAYERS) return err('റൂം നിറഞ്ഞു');
      var asRacer = room.status === 'lobby' && racerIds(room).length < MAX_RACERS && !a.spec && a.pid !== room.adm && (room.solo || !!ph);
      P[a.pid] = { name: String(a.name || 'കളിക്കാരൻ').slice(0, 20), role: asRacer ? 'r' : 's', col: asRacer ? freeColor(room) : 0, online: true, joinedAt: nowT };
      if (ph) P[a.pid].ph = ph;
      if (a.th) P[a.pid].th = a.th;
      return { room: room };
    }
    if (t === 'role') { // switch between racer and spectator in the lobby
      var who = a.pid || a.by, pp = P[who];
      if (!pp || room.status !== 'lobby') return err('ലോബിയിൽ മാത്രം മാറ്റാം');
      if (who !== a.by && !isAdmin(room, a.by)) return err('അഡ്മിന് മാത്രം');
      if (a.role === 'r') {
        if (who === room.adm) return err('അഡ്മിന് കാർ ഇല്ല');
        if (validPh(a.ph) && who === a.by) { var d2 = Object.keys(P).filter(function (id) { return id !== who && P[id].ph === a.ph; })[0]; if (d2) return err('ഈ ഫോൺ നമ്പർ ഇതിനകം ഈ റൂമിൽ ഉണ്ട്'); if (room.ban['n' + a.ph]) return err('അഡ്മിൻ ഈ നമ്പർ നീക്കിയിരിക്കുന്നു'); pp.ph = a.ph; }
        if (!room.solo && !validPh(pp.ph)) return err('റേസറാകാൻ പേരും 10 അക്ക ഫോൺ നമ്പറും വേണം');
        if (pp.role === 'r') return { room: room };
        if (racerIds(room).length >= MAX_RACERS) return err('11 റേസർമാർ ആയി. കാണിയായി ഇരിക്കാം');
        pp.col = freeColor(room); pp.role = 'r';
      } else pp.role = 's';
      return { room: room };
    }
    if (t === 'setSet') {
      if (!isAdmin(room, a.by) || room.status !== 'lobby') return err('അഡ്മിന് മാത്രം');
      if (!setPlayable(qs, a.set)) return err('ഈ സെറ്റ് ഉടൻ വരുന്നു');
      room.set = a.set; return { room: room };
    }
    if (t === 'start') {
      if (!isAdmin(room, a.by)) return err('അഡ്മിന് മാത്രം തുടങ്ങാം');
      if (room.status !== 'lobby') return err('റേസ് തുടങ്ങിക്കഴിഞ്ഞു');
      if (!setPlayable(qs, room.set)) return err('കളിക്കാൻ പറ്റുന്ന സെറ്റ് തിരഞ്ഞെടുക്കുക');
      var ids = racerIds(room).slice(0, MAX_RACERS);
      if (ids.length < (room.solo ? 1 : MIN_RACERS)) return err('കുറഞ്ഞത് 2 റേസർമാർ വേണം');
      // repair (pit) questions: from the other playable sets, else from this set
      var pool = [];
      Object.keys(qs).forEach(function (k) { if (k !== room.set && setPlayable(qs, k)) qs[k].forEach(function (q, i) { if (isMcq(q)) pool.push(refOf(k, q, i)); }); });
      if (!pool.length) qs[room.set].forEach(function (q, i) { pool.push(refOf(room.set, q, i)); });
      // new random order for every race (and every rematch); stored in the room so all phones match
      var R = rnd(a.seed || 12345);
      function shuf(arr) { for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(R() * (i + 1)); var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp; } return arr; }
      function perm(ref) { var q = qOf(qs, ref).q; if (!isMcq(q) || q.o.length > 10) return ''; return shuf(q.o.map(function (o, k) { return k; })).join(''); }
      var qo = shuf(qs[room.set].map(function (q, i) { return refOf(room.set, q, i); })).slice(0, ROUNDS);
      shuf(pool);
      var qp = qo.map(perm), pp2 = pool.map(perm);
      var cars = {};
      ids.forEach(function (id, k) { cars[id] = { d: 0, b: BAT_START, st: 0, pit: 0, fin: 0, fr: -1, ok: 0, tt: 0, nit: 0, brk: 0, lane: k, mk: 0 }; if (validPh(P[id].ph)) cars[id].ph = P[id].ph; });
      room.status = 'racing';
      ids.forEach(function (id) { cars[id].q = 0; cars[id].pq = 0; cars[id].qa = nowT + COUNT_MS; });
      room.g = { set: room.set, order: ids, cars: cars, phase: 'count', startAt: nowT + COUNT_MS, ans: {}, miss: {}, pool: pool, pp: pp2, qo: qo, qp: qp, pptr: 0, finN: 0, seq: 0, qm: {} };
      return { room: room };
    }
    if (t === 'kick') { // admin removes a player (unknown number): lobby -> out of the room; race -> car out, others go on
      if (!isAdmin(room, a.by)) return err('അഡ്മിന് മാത്രം');
      var kp = P[a.pid]; if (!kp || a.pid === room.adm) return err('?');
      room.ban[a.pid] = 1; if (kp.ph) room.ban['n' + kp.ph] = 1;
      if (g && g.cars[a.pid] && room.status === 'racing') { g.cars[a.pid].out = 1; delete g.ans[a.pid]; kp.role = 's'; kp.out = 1; g.seq++; finishIfDone(room); }
      else delete P[a.pid];
      return { room: room };
    }
    if (!g) return err('റേസ് ഇല്ല');
    g.qm = g.qm || {};
    if (t === 'go') { // countdown over: every car gets its first question (phase 'q' for the whole race: chat stays locked)
      if (g.phase !== 'count' || nowT < g.startAt - 50) return err('wait');
      g.phase = 'q'; g.order.forEach(function (id) { g.cars[id].qa = g.startAt; }); g.seq++; return { room: room };
    }
    if (t === 'answer') { // no time limit; the answer belongs to the car's current question (key)
      if (g.phase !== 'q') return err('റേസ് ഇല്ല');
      var aw = (a.by === 'solo' && a.pid) ? a.pid : a.by;
      var c0 = g.cars[aw]; if (!c0 || isDone(c0)) return err('?');
      if (answered(room, aw)) return err('ഉത്തരം നൽകിക്കഴിഞ്ഞു');
      if (a.k != null && a.k !== qkey(c0)) return err('ഈ ചോദ്യം മാറി');
      g.ans[aw] = { k: qkey(c0), i: +a.i, t: Math.max(0, +a.t || 0), at: typeof a.at === 'number' ? a.at : nowT };
      return { room: room };
    }
    if (t === 'mark') { // admin decides ONE car now: 1 = ശരി, മുന്നോട്ട് (move + next question) · 2 = തെറ്റ്, പിറ്റ് സ്റ്റോപ്പ്
      if (!isAdmin(room, a.by)) return err('അഡ്മിന് മാത്രം');
      if (g.phase !== 'q') return err('wait');
      var id = a.pid, c = g.cars[id]; if (!c || isDone(c)) return err('?');
      var v = +a.v; if (v !== MK_OK && v !== MK_BAD) return err('?');
      if (!answered(room, id)) return err('ഉത്തരം നൽകിയിട്ടില്ല');
      if (a.k != null && a.k !== qkey(c)) return err('ഈ ചോദ്യം മാറി');
      if (queue(room)[0] !== id) return err('ക്രമം: ആദ്യം ഉത്തരം നൽകിയ ആൾക്ക് ആദ്യം തീരുമാനം');
      var an = g.ans[id], x = questionFor(room, id, qs), q = x.q || { q: '', o: [] };
      c.dk = String(a.nonce || ('d' + nowT + '-' + g.seq)); // decision id (Firebase rules: marks change only with a new admin decision)
      var lr = { k: '', d: 0, c: +an.i, s: x.s, i: x.i, pm: x.pm || '', q: c.q, at: nowT };
      g.prank = ranking(room);
      if (c.pit) {
        if (v === MK_OK) { c.pit = 0; c.b = Math.max(c.b, BAT_PIT); c.ok++; c.q++; lr.k = 'fix'; } // repaired: next checkpoint question
        else { c.pq = g.pptr++; lr.k = 'pitfail'; g.miss[id].push({ s: x.s, i: x.i, c: +an.i, p: 1, pm: x.pm || '' }); } // another repair question
      } else if (v === MK_OK) {
        var steps = STEP;
        if (c.b < BAT_LOW) { steps = Math.max(1, steps - 1); lr.lo = 1; }
        c.b = Math.min(100, c.b + BAT_OK + (TOPIC.test((q.q || '') + ' ' + ((q.o || [])[q.a] || '')) ? BAT_TOPIC : 0));
        c.b = Math.max(0, c.b - BAT_DRIVE);
        c.st++; c.ok++; c.tt += +an.t || 0;
        if (c.st % NITRO_EVERY === 0) {
          if (c.b >= NITRO_MIN) { steps += NITRO_BONUS; c.b -= NITRO_COST; c.nit++; lr.n = 1; }
          else lr.nn = 1; // nitro earned, battery too low
        }
        var qk = 'q' + c.q, slot = +(g.qm[qk] || 0); lr.mk = marksFor(slot); lr.slot = slot + 1; g.qm[qk] = slot + 1; c.mk = (c.mk || 0) + lr.mk;
        c.d += steps; c.q++; lr.d = steps; lr.k = 'ok';
        if (c.d >= FINISH) { g.finN++; c.fin = g.finN; c.fr = c.q - 1; lr.fin = c.fin; }
      } else {
        c.b = Math.max(0, c.b - BAT_WRONG); c.st = 0; c.pit = 1; c.brk++; c.pq = g.pptr++;
        lr.k = 'wrong'; if (+an.i !== q.a) lr.aw = 1;
        g.miss[id].push({ s: x.s, i: x.i, c: +an.i, pm: x.pm || '' });
      }
      lr.n2 = (c.lr && c.lr.n2 || 0) + 1; c.lr = lr; c.qa = nowT;
      delete g.ans[id]; g.seq++;
      finishIfDone(room);
      return { room: room };
    }
    if (t === 'reset') {
      if (!isAdmin(room, a.by)) return err('അഡ്മിന് മാത്രം');
      room.status = 'lobby'; room.g = null;
      Object.keys(P).forEach(function (id) { if (P[id].out) delete P[id]; });
      return { room: room };
    }
    return err('?');
  }

  var api = {
    LAPS: LAPS, CPS: CPS, ROUNDS: ROUNDS, LAP_STEPS: LAP_STEPS, FINISH: FINISH, MAX_RACERS: MAX_RACERS, MIN_RACERS: MIN_RACERS, SET_SIZE: SET_SIZE, ROOM_V: ROOM_V, FIRST_CUSTOM: FIRST_CUSTOM,
    REVEAL_MS: REVEAL_MS, COUNT_MS: COUNT_MS, READ_MS: READ_MS, NITRO_EVERY: NITRO_EVERY, NITRO_BONUS: NITRO_BONUS, BAT_LOW: BAT_LOW, BAT_PIT: BAT_PIT, STEP: STEP,
    MK_OK: MK_OK, MK_BAD: MK_BAD, MARKS: MARKS, MARK_REST: MARK_REST, validPh: validPh, cleanPh: cleanPh, marksFor: marksFor, queue: queue, nextMarks: nextMarks, marksRank: marksRank,
    COLORS: COLORS, COLOR_ML: COLOR_ML, SET_TYPES: SET_TYPES,
    setType: setType, isMcq: isMcq, listSets: listSets, setPlayable: setPlayable, setNumber: setNumber, optName: optName,
    customSets: customSets, mergeSets: mergeSets, nextCustomSet: nextCustomSet,
    newRoom: newRoom, normalize: normalize, reduce: reduce, racerIds: racerIds, ranking: ranking, questionFor: questionFor, qOf: qOf, permute: permute, qkey: qkey, isDone: isDone,
    activeIds: activeIds, answered: answered, adminView: adminView, isAdmin: isAdmin, clone: clone
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(this);
