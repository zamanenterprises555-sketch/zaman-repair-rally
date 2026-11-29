/* Zaman Repair Rally - race engine (v3)
 * Pure rules shared by Solo and Multiplayer. Solo applies actions to a local
 * copy; multiplayer applies the SAME actions inside a Firebase transaction.
 * Questions: questions.js (the same file as Zaman Cricket Quiz, sets 1-2) plus
 * custom OPTIONAL sets 3, 4, ... added in the app (Firebase rallyQ/).
 * v3 rules: no answer time limit and no reading time. Answering does not move a car.
 * The game admin marks every car (ശരി / തെറ്റ്) after testing outside the app, then shows the result.
 * Among the cars marked correct, the first to press the app's correct option gets the most steps.
 */
(function (root) {
  'use strict';
  var LAPS = 3, CPS = 10, ROUNDS = LAPS * CPS, LAP_STEPS = 50, FINISH = LAPS * LAP_STEPS;
  var MAX_RACERS = 11, MIN_RACERS = 2, SET_SIZE = 30, MAX_PLAYERS = 40, ROOM_V = 3, FIRST_CUSTOM = 3;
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
  var RANK_STEPS = [5, 4, 3], MIN_STEPS = 2;
  var COLORS = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#fb8c00', '#8e24aa', '#00acc1', '#f06292', '#ffffff', '#6d4c41', '#c0ca33'];
  var COLOR_ML = ['ചുവപ്പ്', 'നീല', 'മഞ്ഞ', 'പച്ച', 'ഓറഞ്ച്', 'വയലറ്റ്', 'സിയാൻ', 'പിങ്ക്', 'വെള്ള', 'ബ്രൗൺ', 'ലൈം'];
  var TOPIC = /ബാറ്ററ|ചാർജ|പവർ|വോൾട്ട|battery|charg|power|volt|mah/i;
  var MK_OK = 1, MK_BAD = 2, MK_NONE = 3; // admin marks: correct / wrong / skipped (no answer)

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

  function racerIds(room) {
    return Object.keys(room.players || {}).filter(function (id) { return room.players[id].role === 'r'; })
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
    r.players[o.pid] = { name: o.name, role: 'r', col: 0, online: true, joinedAt: o.now || 0 };
    if (o.th) r.players[o.pid].th = o.th;
    return r;
  }
  function normalize(room) {
    if (!room) return room;
    room.players = room.players || {};
    Object.keys(room.players).forEach(function (id) { var p = room.players[id]; if (!p.role) p.role = 's'; if (p.col == null) p.col = 0; });
    var g = room.g;
    if (g) {
      g.order = g.order || []; g.cars = g.cars || {}; g.ans = g.ans || {}; g.mk = g.mk || {}; g.res = g.res || {}; g.miss = g.miss || {}; g.pool = g.pool || []; g.pq = g.pq || {}; g.prank = g.prank || []; g.qo = g.qo || []; g.qp = g.qp || []; g.pp = g.pp || [];
      g.order.forEach(function (id) {
        var c = g.cars[id] = g.cars[id] || {};
        ['d', 'st', 'pit', 'fin', 'ok', 'tt', 'nit', 'brk', 'lane'].forEach(function (k) { c[k] = c[k] || 0; });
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
  function questionFor(room, id, qs) {
    var g = room.g, c = g.cars[id];
    if (!c) return null;
    var x;
    if (c.pit) { var k = (g.pq[id] || 0) % g.pool.length; x = qOf(qs, g.pool[k], (g.pp || [])[k]); x.pit = true; return x; }
    if (g.qo && g.qo.length) { x = qOf(qs, g.qo[g.r % g.qo.length], (g.qp || [])[g.r % g.qo.length]); x.pit = false; return x; }
    return { s: g.set, i: g.r, q: (qs[g.set] || [])[g.r], pit: false, pm: '' };
  }
  function activeIds(room) { var g = room.g; return g.order.filter(function (id) { return !g.cars[id].fin; }); }
  function waitIds(room) { return activeIds(room).filter(function (id) { var p = room.players[id]; return p && (p.bot || p.online !== false); }); }
  function answered(room, id) { var a = room.g.ans[id]; return !!(a && a.r === room.g.r); }
  function allAnswered(room) { return activeIds(room).every(function (id) { return answered(room, id); }); }
  function marked(room, id) { var m = room.g.mk[id]; return !!(m && m.r === room.g.r && m.v); }
  function allMarked(room) { return activeIds(room).every(function (id) { return marked(room, id); }); }
  function pressAt(an) { return (an && typeof an.at === 'number') ? an.at : (an ? (+an.t || 0) * 1000 : Infinity); }
  // admin view: every active car in the order they pressed an answer (earliest first), then cars still thinking
  function pressOrder(room, qs) {
    var g = room.g, list = activeIds(room).map(function (id) {
      var an = answered(room, id) ? g.ans[id] : null, x = questionFor(room, id, qs), q = x && x.q;
      var m = marked(room, id) ? g.mk[id].v : 0;
      return { id: id, ans: !!an, i: an ? +an.i : -1, at: pressAt(an), t: an ? +an.t || 0 : 0, appOk: !!(an && q && +an.i === q.a), pit: !!g.cars[id].pit, mk: m, x: x };
    });
    list.sort(function (A, B) { return (A.ans === B.ans ? 0 : A.ans ? -1 : 1) || A.at - B.at || (A.id < B.id ? -1 : 1); });
    var firstOk = list.filter(function (e) { return e.appOk; })[0];
    return { list: list, firstOk: firstOk ? firstOk.id : null };
  }
  function ranking(room) {
    var g = room.g;
    return g.order.slice().sort(function (a, b) {
      var A = g.cars[a], B = g.cars[b];
      if (A.fin && B.fin) return A.fin - B.fin;
      if (A.fin || B.fin) return A.fin ? -1 : 1;
      return B.d - A.d || B.ok - A.ok || A.tt - B.tt || (a < b ? -1 : 1);
    });
  }
  function startRound(g, base) {
    g.phase = 'q'; g.ans = {}; g.mk = {}; g.pq = {}; g.qAt = base; g.startAt = base + READ_MS; g.endAt = null;
    g.order.forEach(function (id) { var c = g.cars[id]; if (c.pit && !c.fin) g.pq[id] = g.pptr++; });
  }

  function reduce(roomIn, a, qs) {
    var room = normalize(clone(roomIn)); var P = room.players; var g = room.g;
    function err(m) { return { error: m }; }
    var t = a.type, nowT = a.now || 0;
    if (t === 'join') {
      if (!a.pid) return err('?');
      var p = P[a.pid];
      if (p) { p.online = true; if (a.name) p.name = String(a.name).slice(0, 20); if (a.th) p.th = a.th; return { room: room }; }
      if (Object.keys(P).length >= MAX_PLAYERS) return err('റൂം നിറഞ്ഞു');
      var asRacer = room.status === 'lobby' && racerIds(room).length < MAX_RACERS && !a.spec;
      P[a.pid] = { name: String(a.name || 'കളിക്കാരൻ').slice(0, 20), role: asRacer ? 'r' : 's', col: asRacer ? freeColor(room) : 0, online: true, joinedAt: nowT };
      if (a.th) P[a.pid].th = a.th;
      return { room: room };
    }
    if (t === 'role') { // switch between racer and spectator in the lobby
      var who = a.pid || a.by, pp = P[who];
      if (!pp || room.status !== 'lobby') return err('ലോബിയിൽ മാത്രം മാറ്റാം');
      if (who !== a.by && !isAdmin(room, a.by)) return err('അഡ്മിന് മാത്രം');
      if (a.role === 'r') {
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
      ids.forEach(function (id, k) { cars[id] = { d: 0, b: BAT_START, st: 0, pit: 0, fin: 0, fr: -1, ok: 0, tt: 0, nit: 0, brk: 0, lane: k }; });
      room.status = 'racing';
      room.g = { set: room.set, order: ids, cars: cars, r: 0, phase: 'count', startAt: nowT + COUNT_MS, ans: {}, mk: {}, res: {}, resR: -1, miss: {}, pool: pool, pp: pp2, qo: qo, qp: qp, pptr: 0, pq: {}, finN: 0, seq: 0 };
      return { room: room };
    }
    if (!g) return err('റേസ് ഇല്ല');
    if (t === 'go') {
      if (g.phase !== 'count' || nowT < g.startAt - 50) return err('wait');
      startRound(g, g.startAt); g.seq++; return { room: room };
    }
    if (t === 'answer') { // no time limit: an answer is accepted any time while the question is live
      if (g.phase !== 'q') return err('ഈ ചോദ്യം കഴിഞ്ഞു');
      var aw = (a.by === 'solo' && a.pid) ? a.pid : a.by;
      var c0 = g.cars[aw]; if (!c0 || c0.fin) return err('?');
      if (answered(room, aw)) return err('ഉത്തരം നൽകിക്കഴിഞ്ഞു');
      g.ans[aw] = { r: g.r, i: +a.i, t: Math.max(0, +a.t || 0), at: typeof a.at === 'number' ? a.at : nowT };
      return { room: room };
    }
    if (t === 'mark') { // admin: v 1 = ശരി, മുന്നോട്ട് · 2 = തെറ്റ്, പിറ്റ് സ്റ്റോപ്പ് · 0 = undo
      if (!isAdmin(room, a.by)) return err('അഡ്മിന് മാത്രം');
      if (g.phase !== 'q') return err('wait');
      var mc = g.cars[a.pid]; if (!mc || mc.fin) return err('?');
      var v = +a.v;
      if (!v) { delete g.mk[a.pid]; return { room: room }; }
      if (v !== MK_OK && v !== MK_BAD) return err('?');
      if (!answered(room, a.pid)) return err('ഉത്തരം നൽകിയിട്ടില്ല');
      g.mk[a.pid] = { r: g.r, v: v }; return { room: room };
    }
    if (t === 'skip') { // admin: cars that never answered (offline / not responding) are skipped this round
      if (!isAdmin(room, a.by)) return err('അഡ്മിന് മാത്രം');
      if (g.phase !== 'q') return err('wait');
      activeIds(room).forEach(function (id) { if (!answered(room, id)) g.mk[id] = { r: g.r, v: MK_NONE }; });
      return { room: room };
    }
    if (t === 'resolve') { // admin presses «ഫലം കാണിക്കുക» after marking every car
      if (!isAdmin(room, a.by)) return err('അഡ്മിന് മാത്രം');
      if (g.phase !== 'q') return err('wait');
      if (!allMarked(room)) return err('എല്ലാവർക്കും ശരി / തെറ്റ് അടയാളപ്പെടുത്തുക');
      g.prank = ranking(room);
      var po = pressOrder(room, qs).list, res = {}, finishers = [];
      // racing (non-pit) cars marked correct: app-correct presses first, each group by who pressed first
      var movers = po.filter(function (e) { return e.mk === MK_OK && !e.pit; })
        .sort(function (A, B) { return (A.appOk === B.appOk ? 0 : A.appOk ? -1 : 1) || A.at - B.at; });
      var place = {}; movers.forEach(function (e, k) { place[e.id] = k + 1; });
      po.forEach(function (e) {
        var id = e.id, c = g.cars[id], x = e.x, q = x.q || { q: '', o: [] }, m = e.mk;
        var r = { k: '', d: 0, c: e.i, s: x.s, i: x.i, pm: x.pm || '' };
        if (m === MK_OK) c.tt += e.t;
        if (c.pit) {
          if (m === MK_OK) { c.pit = 0; c.b = Math.max(c.b, BAT_PIT); r.k = 'fix'; c.ok++; }
          else { r.k = m === MK_NONE ? 'na' : 'pitfail'; if (m === MK_BAD) g.miss[id].push({ s: x.s, i: x.i, c: e.i, p: 1, pm: x.pm || '' }); }
        } else if (m === MK_OK) {
          var pl = place[id], steps = RANK_STEPS[pl - 1] || MIN_STEPS;
          if (c.b < BAT_LOW) { steps = Math.max(1, steps - 1); r.lo = 1; }
          c.b = Math.min(100, c.b + BAT_OK + (TOPIC.test((q.q || '') + ' ' + ((q.o || [])[q.a] || '')) ? BAT_TOPIC : 0));
          c.b = Math.max(0, c.b - BAT_DRIVE);
          c.st++; c.ok++;
          if (c.st % NITRO_EVERY === 0) {
            if (c.b >= NITRO_MIN) { steps += NITRO_BONUS; c.b -= NITRO_COST; c.nit++; r.n = 1; }
            else r.nn = 1; // nitro earned, battery too low
          }
          r.d = steps; r.k = 'ok'; r.o = pl; c.d += steps;
          if (c.d >= FINISH) finishers.push({ id: id, o: pl });
        } else if (m === MK_BAD) {
          c.b = Math.max(0, c.b - BAT_WRONG); c.st = 0; c.pit = 1; c.brk++;
          r.k = 'wrong'; if (!e.appOk) r.aw = 1; // aw: the app option was wrong too
          g.miss[id].push({ s: x.s, i: x.i, c: e.i, pm: x.pm || '' });
        } else { r.k = 'na'; c.st = 0; } // skipped: no answer, the car waits (no move, no pit)
        res[id] = r;
      });
      finishers.sort(function (x, y) { return x.o - y.o; }).forEach(function (f) { g.finN++; g.cars[f.id].fin = g.finN; g.cars[f.id].fr = g.r; res[f.id].fin = g.finN; });
      g.res = res; g.resR = g.r; g.ans = {}; g.mk = {}; g.phase = 'rev'; g.revEnd = nowT + REVEAL_MS; g.seq++;
      g.over = (activeIds(room).length === 0 || g.r >= ROUNDS - 1) ? 1 : 0;
      return { room: room };
    }
    if (t === 'next') {
      if (g.phase !== 'rev' || nowT < g.revEnd - 50) return err('wait');
      if (g.over) { room.status = 'finished'; g.phase = 'done'; g.rank = ranking(room); g.seq++; return { room: room }; }
      g.r++; startRound(g, g.revEnd); g.seq++;
      return { room: room };
    }
    if (t === 'reset') {
      if (!isAdmin(room, a.by)) return err('അഡ്മിന് മാത്രം');
      room.status = 'lobby'; room.g = null; return { room: room };
    }
    return err('?');
  }

  var api = {
    LAPS: LAPS, CPS: CPS, ROUNDS: ROUNDS, LAP_STEPS: LAP_STEPS, FINISH: FINISH, MAX_RACERS: MAX_RACERS, MIN_RACERS: MIN_RACERS, SET_SIZE: SET_SIZE, ROOM_V: ROOM_V, FIRST_CUSTOM: FIRST_CUSTOM,
    REVEAL_MS: REVEAL_MS, COUNT_MS: COUNT_MS, READ_MS: READ_MS, NITRO_EVERY: NITRO_EVERY, NITRO_BONUS: NITRO_BONUS, BAT_LOW: BAT_LOW, BAT_PIT: BAT_PIT, RANK_STEPS: RANK_STEPS, MIN_STEPS: MIN_STEPS,
    MK_OK: MK_OK, MK_BAD: MK_BAD, MK_NONE: MK_NONE,
    COLORS: COLORS, COLOR_ML: COLOR_ML, SET_TYPES: SET_TYPES,
    setType: setType, isMcq: isMcq, listSets: listSets, setPlayable: setPlayable, setNumber: setNumber, optName: optName,
    customSets: customSets, mergeSets: mergeSets, nextCustomSet: nextCustomSet,
    newRoom: newRoom, normalize: normalize, reduce: reduce, racerIds: racerIds, ranking: ranking, questionFor: questionFor, qOf: qOf, permute: permute,
    activeIds: activeIds, waitIds: waitIds, answered: answered, allAnswered: allAnswered, marked: marked, allMarked: allMarked, pressOrder: pressOrder, isAdmin: isAdmin, clone: clone
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(this);
