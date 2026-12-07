/* Zaman Repair Rally v4 - UI, rooms (Firebase RTDB: rallyRooms/, rallyChat/), Solo, calm race bar + sounds,
 * game admin (PIN lock: rallyAdmin/ + rallyProof/), custom questions + images (rallyQ/, rallyImg/, 30 slots per set in rallySlot/),
 * question makers (rallyMk/, rallyMkI/, rallyMProof/, pending questions in rallyPend/ until the admin approves),
 * score cards (rallyCards/, admin only).
 * v4.2: ONE super admin (Anwar, the PIN above) + sub-admins (rallyAd/, rallyAdI/, rallySProof/, their cards in rallyCardsA/),
 * verify queue: the admin sees one answer at a time, its clock starts when it is shown (ans.sh).
 * Race rules are in engine.js, questions in questions.js (same file as the cricket quiz) + custom sets 3, 4, ... */
(function () {
'use strict';
var firebaseConfig = {
  apiKey: "AIzaSyBKQQRIcz1eEsz-V0r8WYsOCXBjAsR6XNQ",
  authDomain: "zaman-6587f.firebaseapp.com",
  databaseURL: "https://zaman-6587f-default-rtdb.firebaseio.com",
  projectId: "zaman-6587f",
  storageBucket: "zaman-6587f.firebasestorage.app",
  messagingSenderId: "985807833692",
  appId: "1:985807833692:web:4d331bd0b2e8db0fcdb499"
};
var ACADEMY = 'https://zamanenterprises555-sketch.github.io/zaman-smartphone-repair-academy/';
var ROOMS = 'rallyRooms/', CHAT = 'rallyChat/';
var APP_V = '4.2.1';
var E = window.Engine, BASE_QS = (typeof questionSets !== 'undefined') ? questionSets : {}, QS = BASE_QS;
var db = null;
try { if (window.firebase) { firebase.initializeApp(firebaseConfig); db = firebase.database(); var emu = null; try { emu = JSON.parse(localStorage.getItem('zrr_emu') || 'null'); } catch (e) {} if (emu && emu.h) db.useEmulator(emu.h, emu.p); } } catch (e) { db = null; } // zrr_emu: local rules testing only

var $ = function (s) { return document.querySelector(s); };
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
var LS = {
  get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
};
var S = { cq: null, qErr: false, img: {}, imgWait: {}, ed: { set: 0, editId: null, img: null, imgChanged: false, a: -1 }, view: 'home', bot: null, room: null, me: null, solo: false, ref: null, code: null, offset: 0, chat: [], chatUnread: 0, chatOpen: false, wasReading: null, spokenSeq: null, popSeq: null, panelKey: '', tick: null, tryAt: {}, homeSet: null, mySel: null, pend: null, slots: null, makers: null, mkInfo: null, cards: null, lateDone: {}, won: null, rulesOld: false, mkTab: '', rules42: false, admins: null, shTry: {} };
function chatLocked() { var g = S.room && S.room.g; return !!(S.room && S.room.status === 'racing' && g && g.phase === 'q'); }
window.ZRR = { S: S, E: E, chatLocked: chatLocked, V: APP_V, qs: function () { return QS; }, dispatch: function (a, s) { return dispatch(a, s); } };

function deviceId() { var id = LS.get('zrr_pid'); if (!id) { id = 'p' + Math.random().toString(36).slice(2, 10); LS.set('zrr_pid', id); } return id; }
function serverNow() { return Date.now() + (S.solo ? 0 : S.offset); }
function toast(msg, ok) { var t = $('#toast'); t.textContent = msg; t.className = 'toast' + (ok ? ' ok' : ''); t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { t.hidden = true; }, 2800); }
function col(i) { return E.COLORS[(+i || 0) % E.COLORS.length]; }
function nm(id) { var p = S.room && S.room.players[id]; return p ? p.name : '—'; }
function carName(r, id) { var p = r.players[id], c = r.g && r.g.cars[id]; return p ? p.name : (c && c.wn) || '—'; }
function carCol(r, id) { var p = r.players[id], c = r.g && r.g.cars[id]; return p ? p.col : (c ? c.lane + 1 : 0); }
function fmtT(sec) { sec = Math.max(0, sec); if (sec >= 60) { var m = Math.floor(sec / 60), s = Math.floor(sec % 60); return m + ':' + (s < 10 ? '0' : '') + s; } return String(Math.ceil(sec)); }
function limitTxt(L) { return L >= 60 ? (L / 60) + ' മിനിറ്റ്' : L + ' സെക്കൻഡ്'; }
function voiceOn() { return LS.get('zrr_voice', true); }
function mlVoice() { try { return (speechSynthesis.getVoices() || []).filter(function (x) { return /^ml/i.test(x.lang); })[0] || null; } catch (e) { return null; } }
function speak(text) {
  try {
    if (!voiceOn() || !('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(text); u.lang = 'ml-IN'; u.rate = 0.95;
    var v = mlVoice(); if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch (e) {}
}
function speakQ(q) { if (!q) return; var n = ['ഒന്ന്', 'രണ്ട്', 'മൂന്ന്', 'നാല്', 'അഞ്ച്', 'ആറ്']; speak(q.q + '. ' + (q.o || []).map(function (o, i) { return (n[i] || (i + 1)) + ': ' + o; }).join('. ')); }
// side view, FRONT ON THE RIGHT (direction of travel → finish): long hood + slanted windshield + headlight at the right, spoiler + red tail light at the left
function carSvg(c, w) { return '<svg class="carsvg" viewBox="0 0 64 30" width="' + (w || 40) + '" aria-hidden="true">' +
  '<rect x="4" y="8" width="2.4" height="5.5" fill="' + c + '" stroke="rgba(0,0,0,.55)" stroke-width=".6"/><path d="M0.5 6 H11 V9 H0.5Z" fill="' + c + '" stroke="rgba(0,0,0,.55)" stroke-width=".8"/>' +
  '<path d="M3 22 V15 Q3 13 5 13 L14 12 L20 5 Q21 4 23 4 L34 4 Q36 4 38 6 L44 12 L57 13 Q61 14 61 18 V22 Q61 24 59 24 H5 Q3 24 3 22Z" fill="' + c + '" stroke="rgba(0,0,0,.55)" stroke-width="1"/>' +
  '<path d="M17 12 L21.5 6.3 H28 V12Z" fill="#0d1522"/><path d="M30 6.3 H35.5 Q36.6 6.3 37.4 7.2 L41.6 12 H30Z" fill="#0d1522"/>' +
  '<rect class="hl" x="57.5" y="15" width="3.5" height="3" rx="1" fill="#fff3b0" stroke="rgba(0,0,0,.4)" stroke-width=".5"/><rect class="tl" x="3" y="15" width="2.6" height="3" fill="#e53935"/>' +
  '<path d="M56 21 H61.5" stroke="rgba(0,0,0,.45)" stroke-width="1.2"/>' +
  '<circle cx="14" cy="24" r="5.2" fill="#151515"/><circle cx="14" cy="24" r="2" fill="#b8bec8"/><circle cx="50" cy="24" r="5.2" fill="#151515"/><circle cx="50" cy="24" r="2" fill="#b8bec8"/></svg>'; }

// ------------------------------------------------------------ dispatch
function dispatch(a, silent) {
  a.by = a.by || (S.solo ? 'solo' : S.me); a.now = serverNow();
  if (S.solo) {
    var r = E.reduce(S.room, a, QS);
    if (r.error) { if (!silent) toast(r.error); return Promise.resolve(false); }
    S.room = r.room; LS.set('zrr_solo', S.room); render(); return Promise.resolve(true);
  }
  if (!S.ref) return Promise.resolve(false);
  if (a.type === 'mark' || a.type === 'win') return markRemote(a, silent);
  var err = null; S.tx = (S.tx || 0) + 1;
  return S.ref.transaction(function (cur) {
    if (cur === null) return cur;
    var r = E.reduce(E.normalize(cur), a, QS);
    if (r.error) { err = r.error; return; }
    err = null; return r.room;
  }).then(function () { S.tx--; if (err) { if (!silent) toast(err); return false; } return true; })
    .catch(function (e) { S.tx--; console.warn('tx', e && e.message); if (!silent) toast('ഇന്റർനെറ്റ് പ്രശ്നം. വീണ്ടും ശ്രമിക്കുക'); return false; });
}

// An admin decision changes a car's marks, and the Firebase rules allow that only together with the admin
// PIN proof (rallyProof/m{CODE}) and a waiting answer. So a decision is one multi-path update (not a transaction):
// the changed parts of the room + the proof. If another admin phone decided first, the rules refuse this one.
function markRemote(a, silent) {
  var r0 = S.room; if (!r0 || !r0.g) return Promise.resolve(false);
  a.nonce = randTok().slice(0, 12);
  var res = E.reduce(r0, a, QS); if (res.error) { if (!silent) toast(res.error); return Promise.resolve(false); }
  var r1 = JSON.parse(JSON.stringify(res.room)), g0 = r0.g, g1 = r1.g, base = ROOMS + r0.code + '/', u = {}, seen = {};
  var same = function (x, y) { return JSON.stringify(x === undefined ? null : x) === JSON.stringify(y === undefined ? null : y); };
  if (r1.status !== r0.status) u[base + 'status'] = r1.status;
  Object.keys(g1).concat(Object.keys(g0)).forEach(function (k) {
    if (seen[k]) return; seen[k] = 1;
    if (k === 'cars' || k === 'ans' || k === 'miss' || k === 'qm') {
      var A = g0[k] || {}, B = g1[k] || {}, sk = {};
      Object.keys(A).concat(Object.keys(B)).forEach(function (c) { if (sk[c]) return; sk[c] = 1; if (!same(A[c], B[c])) u[base + 'g/' + k + '/' + c] = B[c] === undefined ? null : B[c]; });
    } else if (!same(g0[k], g1[k])) u[base + 'g/' + k] = g1[k] === undefined ? null : g1[k];
  });
  var P0 = r0.players || {}, P1 = r1.players || {}, sp = {};
  Object.keys(P0).concat(Object.keys(P1)).forEach(function (id) { if (sp[id]) return; sp[id] = 1; if (!same(P0[id], P1[id])) u[base + 'players/' + id] = P1[id] === undefined ? null : P1[id]; });
  // a decision restarts that car's clock with the SERVER time (verify window = question shown -> answer pressed)
  var ck = base + 'g/cars/' + a.pid; if (a.type === 'mark' && u[ck]) { u[ck] = JSON.parse(JSON.stringify(u[ck])); u[ck].qa = TS(); }
  // verify queue: the next answer in line is shown now, so its clock starts now (server time)
  if (a.type === 'mark' && r1.vq && !r1.solo) { var nh = E.queue(r1)[0]; if (nh && r1.g.ans[nh] && typeof r1.g.ans[nh].sh !== 'number' && !u[base + 'g/ans/' + nh]) u[base + 'g/ans/' + nh + '/sh'] = TS(); }
  admProof(u, 'm' + r0.code);
  return db.ref().update(u).then(function () { return true; }).catch(function (e) {
    if (!silent) toast(/permission/i.test(e && e.message) ? (a.type === 'mark' && a.v === E.MK_OK ? '⏱️ സമയം കഴിഞ്ഞു / ഇതിനകം തീരുമാനം കിട്ടി (അല്ലെങ്കിൽ PIN മാറി)' : 'ഇതിനകം തീരുമാനം കിട്ടി (അല്ലെങ്കിൽ PIN മാറി)') : 'ഇന്റർനെറ്റ് പ്രശ്നം. വീണ്ടും ശ്രമിക്കുക');
    if (isSub() && /permission/i.test(e && e.message)) saFail(e);
    S.admKey = ''; render(); return false;
  });
}
// verify queue: the first answer in line gets its "shown" time when it appears on the admin screen
function stampShown() {
  var r = S.room; if (!r || S.solo || !r.vq || r.adm !== S.me || !isRoomAdmPhone() || !r.g || r.g.phase !== 'q') return;
  var head = E.queue(r)[0], an = head && r.g.ans[head]; if (!an || typeof an.sh === 'number') return;
  var key = head + ':' + an.at; if (S.shTry[key] && Date.now() - S.shTry[key] < 3000) return; S.shTry[key] = Date.now();
  var u = {}; u[ROOMS + r.code + '/g/ans/' + head + '/sh'] = TS(); admProof(u, 'm' + r.code);
  db.ref().update(u).catch(function (e) { console.warn('sh', e && e.message); });
}

// ------------------------------------------------------------ rooms
function genCode() { var c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = ''; for (var i = 0; i < 6; i++) s += c[Math.floor(Math.random() * c.length)]; return s; }
function myName() { var el = $('#nameIn'); var n = (el ? el.value : LS.get('zrr_name', '')).trim().slice(0, 20); if (n) LS.set('zrr_name', n); return n; }
function myPhone() { var el = $('#phoneIn'); var p = E.cleanPh(el ? el.value : LS.get('zrr_phone', '')); if (E.validPh(p)) LS.set('zrr_phone', p); return p; }
function phTxt(ph) { return ph ? String(ph).replace(/^(\d{5})(\d{5})$/, '$1 $2') : ''; }
function randTok() { var a = new Uint8Array(16); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
function sha(t) { return crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)).then(function (b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }); }
function baseUrl() { return location.origin + location.pathname; }
function rejoinUrl() { var s = LS.get('zrr_session'); if (!s || !s.tok || S.solo) return ''; return baseUrl() + '?r=' + s.code + '&p=' + s.pid + '&k=' + s.tok; }
function setShort(name) { var t = E.setType(name); return t && t.key === 'OPTIONAL QUESTIONS' ? 'സെറ്റ് ' + E.setNumber(name) : name; }
function gameTitle(set, gm) { return setShort(set) + ' · കളി ' + gm; }
function homeSel() { // the set + game chosen on the home screen (solo and new rooms); always a playable game
  if (!S.homeSet) S.homeSet = LS.get('zrr_set', null);
  if (!S.homeSet || !E.setPlayable(QS, S.homeSet)) S.homeSet = firstPlayable();
  if (S.homeGm == null) S.homeGm = +LS.get('zrr_gm', 1) || 1;
  if (!S.homeSet) { S.homeGm = 0; return; }
  if (!E.gamePlayable(QS, S.homeSet, S.homeGm)) S.homeGm = E.firstGame(QS, S.homeSet);
}
function firstPlayable() { var l = E.listSets(QS); for (var i = 0; i < l.length; i++) for (var j = 0; j < l[i].sets.length; j++) if (l[i].sets[j].ok) return l[i].sets[j].name; return null; }

// ------------------------------------------------------------ game admin (PIN lock)
// The PIN itself is never stored. The phone keeps only its SHA-256 hash; Firebase keeps the same hash in
// rallyAdmin/h (nobody can read it). Every admin write carries a rallyProof/{id} = {k: hash, t: now}
// in the same update, and the Firebase rules accept it only when k matches. See database.rules.json.
function pinHash(pin) { return sha('zrr-admin-v3|' + String(pin)); }
function admHash() { return LS.get('zrr_adm', null); }
function isAdmPhone() { return !!admHash(); }
function TS() { return firebase.database.ServerValue.TIMESTAMP; }
// v4.2 sub-admins: added by the super admin with their own phone + PIN. The phone keeps only
// sha('zrr-subadm-v42|' + phone + '|' + PIN); it works only while rallyAdI/{that hash} exists, so when the super
// admin removes someone (or gives a new PIN) the old PIN stops working at once (Firebase rules, not only the screen).
function saHash(ph, pin) { return sha('zrr-subadm-v42|' + ph + '|' + String(pin)); }
function saSes() { return isAdmPhone() ? null : LS.get('zrr_sa', null); }
function isSub() { return !!saSes(); }
function isRoomAdmPhone() { return isAdmPhone() || isSub(); }
function sproof(d) { var a = saSes() || {}, o = { k: a.ah, p: a.ph, t: TS() }; if (d) o.d = String(d); return o; }
function admProof(u, id) { if (isAdmPhone()) u['rallyProof/' + id] = proof(); else u['rallySProof/' + id] = sproof(S.me || deviceId()); } // id: 'r' + CODE (take a room) or 'm' + CODE (decisions)
function saFail(e) {
  if (!/permission/i.test(e && e.message)) return toast('ഇന്റർനെറ്റ് പ്രശ്നം. വീണ്ടും ശ്രമിക്കുക');
  var a = saSes(); if (!a) return;
  db.ref('rallyAdI/' + a.ah).once('value').then(function (s) { if (!s.exists()) saLogout('നിങ്ങളെ അഡ്മിൻ സ്ഥാനത്ത് നിന്ന് മാറ്റി / PIN മാറ്റി'); else toast('പറ്റിയില്ല. വീണ്ടും ശ്രമിക്കുക'); }).catch(function () {});
}
function watchSa() {
  var a = saSes(); if (!db || !a || S.saRef) return;
  S.saRef = db.ref('rallyAdI/' + a.ah);
  S.saRef.on('value', function (s) { if (!s.exists()) saLogout('നിങ്ങളെ അഡ്മിൻ സ്ഥാനത്ത് നിന്ന് മാറ്റി / PIN മാറ്റി. അൻവറിനോട് ചോദിക്കുക'); else { var v = s.val(); if (v.n !== a.n) { a.n = v.n; LS.set('zrr_sa', a); } } }, function () { S.saRef = null; });
}
function saLogout(msg) {
  if (S.saRef) S.saRef.off(); S.saRef = null; LS.del('zrr_sa');
  if (mkSes()) { if (S.mkiRef) S.mkiRef.off(); S.mkiRef = null; LS.del('zrr_mk'); S.mkInfo = null; }
  if (['maker', 'cards'].indexOf(S.view) >= 0) S.view = 'editor'; if (msg) toast(msg); render();
}
function proof(id) { return { k: admHash(), t: TS() }; }
function admFail(e) {
  if (S.qErr) return toast('Firebase നിയമം ഇനിയും പുതുക്കിയിട്ടില്ല (README കാണുക)');
  if (/permission/i.test(e && e.message)) { LS.del('zrr_adm'); render(); return toast('PIN മാറിയിരിക്കുന്നു. വീണ്ടും അഡ്മിൻ തുറക്കുക'); }
  toast('ഇന്റർനെറ്റ് പ്രശ്നം. വീണ്ടും ശ്രമിക്കുക');
}
function admUnlock() {
  if (!db) return toast('ഇന്റർനെറ്റ് വേണം');
  var pin = ($('#pinIn') || {}).value || ''; if (pin.length < 6) return toast('PIN കുറഞ്ഞത് 6 അക്കം / അക്ഷരം');
  pinHash(pin).then(function (h) {
    return db.ref('rallyProof/u' + deviceId()).set({ k: h, t: TS() }).then(function () { LS.set('zrr_adm', h); LS.del('zrr_sa'); toast('👑 സൂപ്പർ അഡ്മിൻ തുറന്നു', true); watchExtra(); render(); });
  }).catch(function (e) { toast(S.qErr ? 'Firebase നിയമം ഇനിയും പുതുക്കിയിട്ടില്ല' : /permission/i.test(e && e.message) ? 'PIN തെറ്റാണ്' : 'ഇന്റർനെറ്റ് പ്രശ്നം'); });
}
function admCreate() {
  if (!db) return toast('ഇന്റർനെറ്റ് വേണം');
  var p1 = ($('#pinNew1') || {}).value || '', p2 = ($('#pinNew2') || {}).value || '';
  if (p1.length < 6) return toast('PIN കുറഞ്ഞത് 6 അക്കം / അക്ഷരം'); if (p1 !== p2) return toast('രണ്ട് PIN-ഉം ഒന്നല്ല');
  pinHash(p1).then(function (h) {
    return db.ref('rallyAdmin/h').set(h).then(function () { return db.ref('rallyProof/u' + deviceId()).set({ k: h, t: TS() }); }).then(function () { LS.set('zrr_adm', h); toast('🛡️ അഡ്മിൻ PIN ഉണ്ടാക്കി. ഇത് മറക്കരുത്, ആർക്കും പറയരുത്', true); render(); });
  }).catch(function (e) { toast(S.qErr ? 'Firebase നിയമം ഇനിയും പുതുക്കിയിട്ടില്ല' : /permission/i.test(e && e.message) ? 'PIN നേരത്തെ ഉണ്ടാക്കിയിട്ടുണ്ട്. ആ PIN നൽകി തുറക്കുക' : 'ഇന്റർനെറ്റ് പ്രശ്നം'); });
}
function admChangePin() {
  var p1 = ($('#pinCh1') || {}).value || '', p2 = ($('#pinCh2') || {}).value || '';
  if (p1.length < 6) return toast('PIN കുറഞ്ഞത് 6 അക്കം / അക്ഷരം'); if (p1 !== p2) return toast('രണ്ട് PIN-ഉം ഒന്നല്ല');
  pinHash(p1).then(function (h) {
    var old = admHash();
    var u = { 'rallyAdmin/h': h, 'rallyProof/pin': proof() };
    // standing, question makers and score cards live under the PIN hash: move them to the new PIN
    return Promise.all(['rallyStand/', 'rallyMk/', 'rallyCards/', 'rallyAd/'].map(function (pth) { return db.ref(pth + old).once('value').then(function (s) { if (s.exists() && h !== old) { u[pth + h] = s.val(); u[pth + old] = null; } }); }))
      .then(function () { return db.ref().update(u); }).then(function () { LS.set('zrr_adm', h); stopMakers(); stopAdmins(); toast('👑 സൂപ്പർ അഡ്മിൻ PIN മാറ്റി. പഴയ PIN ഇനി ഒരിടത്തും പ്രവർത്തിക്കില്ല', true); render(); });
  }).catch(admFail);
}
function admLock() { LS.del('zrr_adm'); stopMakers(); stopAdmins(); toast('ഈ ഫോണിൽ അഡ്മിൻ പൂട്ടി', true); S.view = 'editor'; render(); }
// make this (PIN-unlocked) phone the admin of the room it is in
function canClaim(r, auto) { // super: any room (automatically only when nobody else is running it); sub-admin: not a super admin room
  if (!r || S.solo || !isRoomAdmPhone() || r.adm === S.me) return false;
  if (isSub() && r.sa === 1) return false;
  if (!auto || !r.adm) return true;
  var ap = r.players[r.adm]; if (!ap || !ap.online) return true; // the admin phone left
  return isAdmPhone() && r.sa === 1; // another phone of the super admin
}
function takeoverHtml() { // super admin only: take a room another admin is running (lobby or mid-race). No rules change: rallyProof/r{CODE} already can change adm + sa at any time.
  if (!isAdmPhone() || !canClaim(S.room)) return '';
  var r = S.room, who = r.adm && r.players[r.adm] ? esc(nm(r.adm)) : '';
  return '<div class="card takebox" id="takeBox"><p>👑 ഈ റൂം ഇപ്പോൾ ' + (who ? '<b>' + who + '</b>' : 'മറ്റൊരു അഡ്മിൻ') + ' നടത്തുകയാണ്. ഏറ്റെടുത്താൽ അവർക്ക് ഇനി ശരി / തെറ്റ് കൊടുക്കാൻ പറ്റില്ല. സമയവും ക്യൂവും ഇവിടെ തുടരും; സ്കോർ കാർഡ് നിങ്ങളുടെ ലിസ്റ്റിലേക്ക് വരും.</p><button class="btn gold" data-act="claimRoom">👑 ഈ റൂം ഞാൻ ഏറ്റെടുക്കാം</button></div>';
}
function claimRoom(auto) {
  var r = S.room; if (!S.ref || !canClaim(r, auto) || S.claiming) return;
  S.claiming = true; var u = {}; u[ROOMS + r.code + '/adm'] = S.me; admProof(u, 'r' + r.code); if (isAdmPhone() && r.sa !== 1) u[ROOMS + r.code + '/sa'] = 1;
  if (r.status === 'lobby' && r.players[S.me]) u[ROOMS + r.code + '/players/' + S.me + '/role'] = 's'; // admin = controller only, no car
  db.ref().update(u).then(function () { S.claiming = false; toast(isAdmPhone() ? '👑 നിങ്ങൾ ഈ റൂമിന്റെ അഡ്മിൻ' : '🛡️ നിങ്ങൾ ഈ റൂമിന്റെ അഡ്മിൻ', true); }).catch(function (e) { S.claimFailed = true; S.claiming = false; if (isSub()) saFail(e); else admFail(e); });
}

// ------------------------------------------------------------ custom questions (Firebase rallyQ/, images in rallyImg/)
function applyCustom(raw) {
  S.cq = raw || {}; QS = E.mergeSets(BASE_QS, E.customSets(S.cq));
}
function watchCustom() {
  var cached = LS.get('zrr_cq', null); if (cached) applyCustom(cached);
  if (!db) return;
  db.ref('rallyQ').on('value', function (s) {
    S.qErr = false; var raw = s.val() || {}; applyCustom(raw); LS.set('zrr_cq', raw);
    if (!S.room) maybeMigrate(); // old (v3) questions get slots even while the admin is typing
    if (!S.room) softRender(); else if (S.room.status !== 'racing') render();
  }, function (e) { S.qErr = /permission/i.test(e && e.message); if (S.view === 'editor') render(); });
}
function imgSrc(id) { return S.img[id] || ''; }
function loadImg(id) {
  if (!id || S.img[id] || S.imgWait[id]) return;
  if (/[\/.]/.test(id)) { S.img[id] = id; return; } // a file path (questions.js picture questions)
  if (!db) return;
  S.imgWait[id] = 1;
  db.ref('rallyImg/' + id).once('value').then(function (s) { delete S.imgWait[id]; var v = s.val(); if (!v) return; S.img[id] = v; fillImgs(); }).catch(function () { delete S.imgWait[id]; });
}
function fillImgs() {
  var els = document.querySelectorAll('img[data-img]');
  for (var i = 0; i < els.length; i++) { var id = els[i].dataset.img, v = imgSrc(id); if (v && els[i].getAttribute('src') !== v) { els[i].src = v; els[i].parentNode.classList.remove('loading'); } else if (!v) loadImg(id); }
}
function imgHtml(id, cls) { if (!id) return ''; loadImg(id); var v = imgSrc(id); return '<div class="' + (cls || 'qimg') + (v ? '' : ' loading') + '"><img data-img="' + esc(id) + '" alt="ചോദ്യ ചിത്രം"' + (v ? ' src="' + v + '"' : '') + '></div>'; }
function prefetchRace() {
  var g = S.room && S.room.g; if (!g || S.prefetched === g.qo.join()) return; S.prefetched = g.qo.join();
  g.qo.forEach(function (ref) { var q = E.qOf(QS, ref).q; if (q && q.img) loadImg(q.img); });
}
// phone photo -> small JPEG data URL (max 800 px, about 100 kB) so it fits the free Firebase plan
function compressImg(file) {
  return new Promise(function (res, rej) {
    var url = URL.createObjectURL(file), im = new Image();
    im.onload = function () {
      var max = 800, w = im.naturalWidth, h = im.naturalHeight, data = '';
      for (var pass = 0; pass < 6; pass++) {
        var k = Math.min(1, max / Math.max(w, h)), cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
        var cv = document.createElement('canvas'); cv.width = cw; cv.height = ch; var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cw, ch); cx.drawImage(im, 0, 0, cw, ch);
        data = cv.toDataURL('image/jpeg', 0.72 - pass * 0.07);
        if (data.length <= 140000) break; max = Math.round(max * 0.8);
      }
      URL.revokeObjectURL(url); res(data);
    };
    im.onerror = function () { URL.revokeObjectURL(url); rej(new Error('img')); };
    im.src = url;
  });
}

function createRoom() {
  if (!db) return toast('ഇന്റർനെറ്റ് ഇല്ല. സോളോ കളിക്കാം');
  var name = myName(); if (!name) return toast('ആദ്യം നിങ്ങളുടെ പേര് നൽകുക');
  var ph = myPhone(); if (!isRoomAdmPhone() && !E.validPh(ph)) return toast('10 അക്ക മൊബൈൽ നമ്പർ നൽകുക (6, 7, 8, 9 ൽ തുടങ്ങണം)');
  var code = genCode(), pid = deviceId(), tok = randTok();
  var ref = db.ref(ROOMS + code);
  Promise.all([ref.once('value'), sha(tok)]).then(function (res) {
    if (res[0].exists()) return createRoom();
    homeSel();
    var adm = isRoomAdmPhone(), room = E.newRoom({ code: code, pid: pid, name: name, now: serverNow(), th: res[1], set: S.homeSet || firstPlayable(), gm: S.homeGm || 1, adm: adm ? pid : null, ph: adm ? '' : ph, vq: S.rules42 ? 1 : 0, sa: isAdmPhone() ? 1 : 0 });
    var u = {}; u[ROOMS + code] = room; if (adm) { S.me = pid; admProof(u, 'r' + code); }
    return db.ref().update(u).then(function () { connect(code, pid, name, tok, false, adm ? '' : ph); });
  }).catch(function (e) { console.warn(e); toast(/permission/i.test(e && e.message) ? 'മൾട്ടിപ്ലെയർ ഇപ്പോൾ തയ്യാറായിട്ടില്ല (Firebase നിയമം ഇടണം). സോളോ കളിക്കാം' : 'റൂം ഉണ്ടാക്കാൻ പറ്റിയില്ല'); });
}
function joinRoom(codeIn, spec) {
  if (!db) return toast('ഇന്റർനെറ്റ് ഇല്ല');
  var code = String(codeIn || ($('#codeIn') ? $('#codeIn').value : '')).trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  var name = myName();
  if (!name) return toast('ആദ്യം നിങ്ങളുടെ പേര് നൽകുക');
  var ph = myPhone(); if (!spec && !isRoomAdmPhone() && !E.validPh(ph)) return toast('റേസറായി ചേരാൻ 10 അക്ക മൊബൈൽ നമ്പർ വേണം (6, 7, 8, 9 ൽ തുടങ്ങണം)');
  if (code.length !== 6) return toast('ശരിയായ 6 അക്ഷര റൂം കോഡ് നൽകുക');
  var pid = deviceId();
  db.ref(ROOMS + code).once('value').then(function (s) {
    if (!s.exists()) return toast('ഈ കോഡിൽ റൂം ഇല്ല');
    var ses = LS.get('zrr_session');
    var tok = (ses && ses.code === code && ses.pid === pid && ses.tok) ? ses.tok : randTok();
    connect(code, pid, name, tok, spec, spec ? '' : ph);
  }).catch(function (e) { toast(/permission/i.test(e && e.message) ? 'മൾട്ടിപ്ലെയർ ഇപ്പോൾ തയ്യാറായിട്ടില്ല' : 'ജോയിൻ ചെയ്യാൻ പറ്റിയില്ല'); });
}
function useRejoinLink(code, pid, k) {
  return Promise.all([db.ref(ROOMS + code).once('value'), sha(k)]).then(function (res) {
    var v = res[0].val(), p = v && v.players && v.players[pid];
    if (!p || !p.th || p.th !== res[1]) { toast('ഈ ലിങ്ക് ശരിയല്ല / റൂം ഇല്ല'); render(); return; }
    LS.set('zrr_pid', pid); connect(code, pid, p.name, k, false, p.ph || '');
  }).catch(function () { toast('ലിങ്ക് തുറക്കാൻ പറ്റിയില്ല'); render(); });
}
function connect(code, pid, name, tok, spec, ph) {
  ph = E.validPh(ph) ? ph : '';
  disconnect();
  S.solo = false; S.claimFailed = false; S.claiming = false; S.code = code; S.me = pid; S.lastLr = null; S.spokenSeq = null; S.popSeq = null; S.panelKey = ''; S.tryAt = {};
  LS.set('zrr_session', { code: code, pid: pid, name: name, left: false, tok: tok, ph: ph });
  S.ref = db.ref(ROOMS + code);
  var onl = S.ref.child('players/' + pid + '/online'), ref = S.ref, joined = false, th = null, first = false;
  sha(tok).then(function (h) { th = h; tryJoin(); });
  db.ref('.info/serverTimeOffset').on('value', function (s) { S.offset = s.val() || 0; });
  function tryJoin() {
    if (joined || !first || !th || ref !== S.ref) return;
    joined = true;
    dispatch({ type: 'join', pid: pid, name: name, th: th, spec: !!spec, ph: ph });
    db.ref('.info/connected').on('value', function (s) {
      if (s.val() === true && ref === S.ref) { onl.onDisconnect().set(false); dispatch({ type: 'join', pid: pid, name: name, th: th, spec: !!spec, ph: ph }, true); }
    });
  }
  ref.on('value', function (snap) {
    if (ref !== S.ref) return;
    var v = snap.val();
    if (!v) {
      if (S.tx > 0) return;
      ref.get().then(function (s2) { if (s2.exists() || ref !== S.ref) return; toast('റൂം ഇല്ലാതായി'); LS.del('zrr_session'); disconnect(); S.room = null; render(); }).catch(function () {});
      return;
    }
    if (!first) { first = true; tryJoin(); }
    if (v.ban && v.ban[pid]) { toast('അഡ്മിൻ നിങ്ങളെ ഈ റൂമിൽ നിന്ന് നീക്കി'); LS.del('zrr_session'); disconnect(true); S.room = null; render(); return; }
    if (!v.players || !v.players[pid] || !v.players[pid].name) {
      var gc = v.g && v.g.cars && v.g.cars[pid];
      // a winner is removed from the room but this phone keeps listening: when the admin opens the next game it comes back by itself
      if (gc && gc.win) { S.won = { p: gc.win, m: gc.mk || 0, n: gc.wn || name, code: code, set: v.g.set, gm: v.g.gm }; S.room = null; S.view = 'won'; render(); }
      else if (S.won && S.won.code === code && v.status === 'lobby' && !S.rejoining) {
        S.rejoining = true;
        dispatch({ type: 'join', pid: pid, name: name, th: th, spec: false, ph: ph }, true).then(function () { S.rejoining = false; });
      }
      return;
    }
    if (S.won) { S.won = null; if (S.view === 'won') S.view = 'home'; }
    S.room = E.normalize(v); render();
    if (isRoomAdmPhone() && S.room.adm !== pid && !S.claimFailed && v.players[pid].online) claimRoom(true);
  }, function (e) { toast('റൂം തുറക്കാൻ പറ്റിയില്ല'); console.warn(e); });
  chatStart(code);
}
function disconnect(gone) {
  if (S.ref) { S.ref.off(); try { S.ref.child('players/' + S.me + '/online').onDisconnect().cancel(); if (!gone && S.room && S.room.players[S.me]) S.ref.child('players/' + S.me + '/online').set(false); } catch (e) {} }
  if (db) { db.ref('.info/connected').off(); db.ref('.info/serverTimeOffset').off(); }
  chatStop(); S.ref = null;
}
function leave() {
  try { speechSynthesis.cancel(); } catch (e) {}
  if (S.solo) { S.room = null; S.solo = false; render(); return; }
  var ses = LS.get('zrr_session'); if (ses) { ses.left = true; LS.set('zrr_session', ses); }
  disconnect(); S.room = null; render();
}
// delete rally rooms (and their chat) older than 24 hours
function cleanupOld() {
  if (!db) return;
  db.ref('.info/serverTimeOffset').once('value').then(function (s) {
    var cutoff = Date.now() + (s.val() || 0) - 864e5 - 120000;
    return db.ref('rallyRooms').orderByChild('createdAt').endAt(cutoff).limitToFirst(25).once('value');
  }).then(function (snap) {
    snap.forEach(function (c) { if (c.key === S.code) return; c.ref.remove().then(function () { return db.ref(CHAT + c.key).remove(); }).catch(function () {}); });
  }).catch(function (e) { console.warn('cleanup', e && e.message); });
}

// ------------------------------------------------------------ chat (free text, locked while a question is live)
function chatStart(code) {
  chatStop();
  S.chat = []; S.chatUnread = 0; S.chatSeen = LS.get('zrr_chatseen_' + code, 0);
  S.chatRef = db.ref(CHAT + code); S.chatQ = S.chatRef.limitToLast(100);
  S.chatQ.on('child_added', function (s) {
    var m = s.val(); if (!m || typeof m.text !== 'string') return;
    m.key = s.key; S.chat.push(m); if (S.chat.length > 100) S.chat.shift();
    if (S.chatOpen) { S.chatSeen = Math.max(S.chatSeen, m.ts || 0); LS.set('zrr_chatseen_' + code, S.chatSeen); }
    else if (m.pid !== S.me && (m.ts || 0) > S.chatSeen) S.chatUnread++;
    renderChat(true);
  }, function () {});
  S.chatQ.on('child_removed', function (s) { S.chat = S.chat.filter(function (m) { return m.key !== s.key; }); renderChat(true); });
}
function chatStop() { if (S.chatQ) S.chatQ.off(); S.chatQ = null; S.chatRef = null; S.chat = []; S.chatUnread = 0; S.chatOpen = false; var b = $('#chat'); if (b) { b.innerHTML = ''; b.hidden = true; } }
function chatSend() {
  var el = $('#chatIn'); if (!el || !S.chatRef || !S.room) return;
  if (chatLocked()) { toast('ചോദ്യം നടക്കുമ്പോൾ ചാറ്റ് പൂട്ടിയിരിക്കുന്നു'); return; }
  var text = el.value.replace(/\s+/g, ' ').trim().slice(0, 300); if (!text) return;
  if (S.chatBusy) return; S.chatBusy = true; setTimeout(function () { S.chatBusy = false; }, 800);
  var p = S.room.players[S.me] || {}, tm = p.role === 'r' ? 'റേസർ' : 'കാണി';
  el.value = ''; updateChatCount();
  var ref = S.chatRef;
  ref.push({ pid: S.me, name: String(p.name || '').slice(0, 24), tm: tm, text: text, ts: firebase.database.ServerValue.TIMESTAMP }).then(function () {
    if (S.chat.length >= 100) { var oldest = S.chat[0].key; ref.orderByKey().endAt(oldest).once('value').then(function (s) { s.forEach(function (c) { if (c.key !== oldest) c.ref.remove(); }); }); }
  }).catch(function () { toast(chatLocked() ? 'ചോദ്യം നടക്കുമ്പോൾ ചാറ്റ് പൂട്ടിയിരിക്കുന്നു' : 'മെസേജ് അയക്കാൻ പറ്റിയില്ല'); });
}
function updateChatCount() { var el = $('#chatIn'), c = $('#chatCount'); if (el && c) c.textContent = el.value.length + '/300'; }
function applyChatLock() {
  var locked = chatLocked(), form = document.querySelector('.chatform'), inp = $('#chatIn'), btn = document.querySelector('.chatform [data-act=chatSend]'), note = $('#chatLockNote');
  if (form) form.classList.toggle('locked', locked);
  if (inp) { inp.disabled = locked; inp.placeholder = locked ? 'ചോദ്യം നടക്കുമ്പോൾ ചാറ്റ് പൂട്ടിയിരിക്കുന്നു' : 'മെസേജ് എഴുതുക…'; }
  if (btn) btn.disabled = locked;
  if (note) note.hidden = !locked;
}
function renderChat(fromData) {
  var box = $('#chat'), btn = $('#chatBtn');
  var inRoom = !!(S.room && !S.solo && S.chatRef);
  if (btn) { btn.hidden = !inRoom; var b = $('#chatBadge'); if (b) { b.textContent = S.chatUnread > 9 ? '9+' : String(S.chatUnread); b.hidden = !S.chatUnread || S.chatOpen; } }
  if (!box) return;
  if (!inRoom || !S.chatOpen) { box.hidden = true; return; }
  box.hidden = false;
  var list = $('#chatList');
  if (!list) {
    box.innerHTML = '<div class="chathead"><b>💬 റൂം ചാറ്റ്</b><span class="small">എല്ലാവർക്കും കാണാം</span><button class="btn sec sm" data-act="chatToggle">അടയ്ക്കുക</button></div>' +
      '<div id="chatList" class="chatlist"></div><div class="chatform"><input id="chatIn" maxlength="300" placeholder="മെസേജ് എഴുതുക…" autocomplete="off"><button class="btn sm" data-act="chatSend">അയക്കുക</button></div>' +
      '<div class="chatlock" id="chatLockNote" hidden>ചോദ്യം നടക്കുമ്പോൾ ചാറ്റ് പൂട്ടിയിരിക്കുന്നു</div><div class="small" id="chatCount" style="text-align:right">0/300</div>';
    list = $('#chatList');
  }
  applyChatLock();
  var atBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 40;
  list.innerHTML = S.chat.length ? S.chat.map(function (m) {
    return '<div class="msg' + (m.pid === S.me ? ' mine' : '') + '"><div class="who">' + esc(m.name) + ' <span>· ' + esc(m.tm || '') + '</span></div><div class="tx">' + esc(m.text) + '</div></div>';
  }).join('') : '<div class="small" style="text-align:center;padding:10px">ഇതുവരെ മെസേജ് ഇല്ല</div>';
  if (atBottom || !fromData) list.scrollTop = list.scrollHeight;
}
function chatToggle() {
  S.chatOpen = !S.chatOpen;
  if (S.chatOpen) { S.chatUnread = 0; S.chat.forEach(function (m) { S.chatSeen = Math.max(S.chatSeen, m.ts || 0); }); LS.set('zrr_chatseen_' + S.code, S.chatSeen); }
  else $('#chat').innerHTML = '';
  renderChat(false);
}

// ------------------------------------------------------------ solo
var BOT_SKILL = [0.82, 0.7, 0.6, 0.75, 0.65, 0.55, 0.8, 0.68, 0.58, 0.72];
function startSolo() {
  var name = myName() || 'ഞാൻ';
  var nb = Math.min(10, Math.max(0, +(($('#soloBots') || {}).value || LS.get('zrr_bots', 3))));
  homeSel(); var set = S.homeSet, gm = S.homeGm;
  if (!set || !E.gamePlayable(QS, set, gm)) return toast('കളിക്കാൻ പറ്റുന്ന സെറ്റും കളിയും തിരഞ്ഞെടുക്കുക');
  LS.set('zrr_bots', nb);
  var t = Date.now(), me = deviceId();
  var room = E.newRoom({ code: 'SOLO', pid: me, name: name, now: t, solo: true, set: set, gm: gm });
  for (var i = 1; i <= nb; i++) room.players['bot' + i] = { name: E.COLOR_ML[i] + ' കാർ', role: 'r', col: i, bot: true, skill: BOT_SKILL[i - 1], online: true, joinedAt: t + i };
  disconnect(); S.solo = true; S.me = me; S.code = 'SOLO'; S.room = room; S.spokenSeq = null; S.popSeq = null; S.panelKey = ''; S.admKey = ''; S.tryAt = {}; S.bot = null; S.lastLr = null; S.view = 'home';
  dispatch({ type: 'start', seed: (Math.random() * 4294967295) >>> 0 });
}
// computer cars answer after varied delays (some quick, some slow, sometimes wrong): they are not always first
function botPlan() { // one plan per car per question: answer after a varied delay (sometimes wrong)
  var r = S.room, g = r.g; S.bot = S.bot || {};
  g.order.forEach(function (id) {
    var p = r.players[id], c = g.cars[id]; if (!p || !p.bot || E.isDone(c)) return;
    var k = id + '|' + E.qkey(c) + '|' + (c.lr ? c.lr.n2 : 0); if (S.bot[k]) return;
    var x = E.questionFor(r, id, QS); if (!x || !x.q) return;
    var n = x.q.o.length, okk = Math.random() < (p.skill || 0.65), slow = Math.random() < 0.3, ms = slow ? 9000 + Math.random() * 12000 : 2500 + Math.random() * 7000;
    S.bot[k] = { id: id, key: E.qkey(c), at: Math.max(c.qa || 0, g.startAt || 0) + Math.round(ms), i: okk ? x.q.a : (x.q.a + 1 + Math.floor(Math.random() * (n - 1))) % n };
  });
  return S.bot;
}
function botTick(now) {
  var r = S.room, g = r.g, b = botPlan();
  Object.keys(b).forEach(function (k) {
    var e = b[k]; if (e.done || now < e.at) return;
    var c = g.cars[e.id]; if (!c || E.qkey(c) !== e.key) { e.done = 1; return; }
    e.done = 1; if (E.answered(r, e.id)) return;
    dispatch({ type: 'answer', pid: e.id, k: e.key, i: e.i, t: Math.max(0, (e.at - (c.qa || g.startAt)) / 1000), at: e.at }, true);
  });
}
function resumeSolo() { var r = LS.get('zrr_solo'); if (!r) return; disconnect(); S.solo = true; S.me = deviceId(); S.code = 'SOLO'; S.room = E.normalize(r); S.panelKey = ''; S.admKey = ''; S.tryAt = {}; S.bot = null; S.lastLr = null; render(); }

// ------------------------------------------------------------ answering + auto steps
function answer(i) {
  var r = S.room, g = r && r.g; if (!g || g.phase !== 'q') return;
  var c = g.cars[S.me]; if (!c || E.isDone(c) || E.answered(r, S.me)) return;
  var now = serverNow(), t = Math.max(0, (now - (c.qa || g.startAt)) / 1000), k = E.qkey(c); // no time limit; t is only shown to the admin
  try { speechSynthesis.cancel(); } catch (e) {}
  if (S.solo) { dispatch({ type: 'answer', pid: S.me, k: k, i: i, t: t, at: now }); return; }
  // own answer slot only (no transaction needed). 'at' = server time of the press (fair order).
  S.room.g.ans[S.me] = { k: k, i: i, t: t, at: now }; render();
  var slot = S.ref.child('g/ans/' + S.me), val = { k: k, i: i, t: t, at: TS() };
  (function save(n) { slot.set(val).catch(function () { slot.once('value').then(function (s2) { var v2 = s2.val(); if (v2 && v2.k === k) return; if (n < 3) setTimeout(function () { save(n + 1); }, 1500); else toast('ഉത്തരം അയക്കാൻ പറ്റിയില്ല. ഇന്റർനെറ്റ് നോക്കുക'); }).catch(function () { if (n < 3) setTimeout(function () { save(n + 1); }, 1500); }); }); })(0);
}
function tryStep(kind, extra) {
  var r = S.room, g = r.g, key = kind + ':' + g.seq, t = Date.now();
  var delay = 0;
  if (!S.solo && r.adm !== S.me) { var on = E.racerIds(r).concat(Object.keys(r.players)).indexOf(S.me); delay = 1200 + Math.max(0, on) * 250; }
  if (!S.tryAt[key]) S.tryAt[key] = t + delay;
  if (t < S.tryAt[key]) return;
  S.tryAt[key] = t + 2000;
  var a = { type: kind }; if (extra) for (var k in extra) a[k] = extra[k];
  dispatch(a, true);
}
function tick() {
  var r = S.room; if (!r || r.status !== 'racing' || !r.g) return;
  var g = r.g, now = serverNow();
  if (g.phase === 'count') {
    var left = Math.ceil((g.startAt - now) / 1000), el = $('#countN'); if (el) el.textContent = left > 0 ? left : '…';
    if (now >= g.startAt) tryStep('go');
  } else if (g.phase === 'q' && S.solo) botTick(now); // no timer: each car waits for its own answer and the admin's decision
  else if (g.phase === 'q' && amAdmin()) { stampShown(); winTick(now); autoLate(now); }
}
// verify window countdowns on the admin screen (no re-render: only the numbers change)
function winTick(now) {
  var els = document.querySelectorAll('[data-dl]');
  for (var i = 0; i < els.length; i++) {
    var el = els[i], left = (+el.dataset.dl - now) / 1000, w = +el.dataset.w || 1, t = el.querySelector('.vt'), bar = el.querySelector('.vbar i');
    if (t) t.textContent = left > 0 ? fmtT(left) : '0';
    if (bar) bar.style.width = Math.max(0, Math.min(100, left * 1000 / w * 100)) + '%';
    el.classList.toggle('over', left <= 0); el.classList.toggle('soon', left > 0 && left <= 5);
  }
  var okb = $("#okBtn"); if (okb && okb.dataset.okdl && now > +okb.dataset.okdl) okb.disabled = true;
}
// the window is over and no ശരി came: that car goes to the pit stop automatically (only the admin phone can write it)
function autoLate(now) {
  var r = S.room; if (!r || S.solo || S.lateBusy || r.adm !== S.me || !isRoomAdmPhone()) return;
  var ids = E.queue(r).filter(function (id) { return now > E.deadline(r, id) + 300; }); if (!ids.length) return;
  var id = ids[0], c = r.g.cars[id], key = id + ':' + E.qkey(c) + ':' + r.g.ans[id].at;
  if (S.lateDone[key] && Date.now() - S.lateDone[key] < 8000) return;
  S.lateDone[key] = Date.now(); S.lateBusy = true;
  dispatch({ type: 'mark', pid: id, k: E.qkey(c), v: E.MK_BAD, late: 1 }, true).then(function () { S.lateBusy = false; }, function () { S.lateBusy = false; });
}
// ------------------------------------------------------------ engine sounds (Web Audio, made in code, no files)
function soundOn() { return LS.get('zrr_sound', true); }
var AC = null;
function audio() {
  if (!AC) { try { var C = window.AudioContext || window.webkitAudioContext; if (C) AC = new C(); } catch (e) { AC = null; } }
  if (AC && AC.state === 'suspended') { try { AC.resume(); } catch (e) {} }
  return AC;
}
function noiseBuf(ac, sec) { var b = ac.createBuffer(1, Math.floor(ac.sampleRate * sec), ac.sampleRate), d = b.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
function sfx(kind) {
  if (!soundOn()) return; var ac = audio(); if (!ac) return;
  try {
    var t = ac.currentTime + 0.02, out = ac.createGain(); out.gain.value = 0.32; out.connect(ac.destination);
    if (kind === 'vroom') { // short engine rev
      var o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
      o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(1400, t + 0.35);
      o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(190, t + 0.35); o.frequency.exponentialRampToValueAtTime(120, t + 0.7);
      o2.frequency.setValueAtTime(35, t); o2.frequency.exponentialRampToValueAtTime(95, t + 0.35); o2.frequency.exponentialRampToValueAtTime(60, t + 0.7);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 0.06); g.gain.setValueAtTime(0.9, t + 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.75);
      o.connect(f); o2.connect(f); f.connect(g); g.connect(out); o.start(t); o2.start(t); o.stop(t + 0.8); o2.stop(t + 0.8);
    } else if (kind === 'sputter') { // breakdown "tuk tuk"
      [0, 0.17, 0.34, 0.56].forEach(function (d, i) {
        var o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(); o.type = 'square'; f.type = 'lowpass'; f.frequency.value = 420;
        o.frequency.setValueAtTime(i === 3 ? 48 : 62, t + d); o.frequency.exponentialRampToValueAtTime(38, t + d + 0.1);
        g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(i === 3 ? 0.5 : 0.85, t + d + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.12);
        o.connect(f); f.connect(g); g.connect(out); o.start(t + d); o.stop(t + d + 0.14);
      });
    } else if (kind === 'whoosh') { // small nitro whoosh
      var n = ac.createBufferSource(), bp = ac.createBiquadFilter(), g2 = ac.createGain(); n.buffer = noiseBuf(ac, 0.7);
      bp.type = 'bandpass'; bp.Q.value = 1.2; bp.frequency.setValueAtTime(500, t); bp.frequency.exponentialRampToValueAtTime(3500, t + 0.45);
      g2.gain.setValueAtTime(0.0001, t); g2.gain.exponentialRampToValueAtTime(0.7, t + 0.12); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      n.connect(bp); bp.connect(g2); g2.connect(out); n.start(t); n.stop(t + 0.7);
    } else if (kind === 'fix') { // repair done: two soft clicks
      [0, 0.12].forEach(function (d) { var o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = 880; g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.4, t + d + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.09); o.connect(g); g.connect(out); o.start(t + d); o.stop(t + d + 0.1); });
    }
    window.ZRR.lastSfx = kind; (window.ZRR.sfxLog = window.ZRR.sfxLog || []).push(kind + '@' + (S.room && S.room.g ? S.room.g.phase : '-'));
  } catch (e) {}
}
function resultSound(x) {
  if (!x) return;
  if (x.k === 'ok') { sfx('vroom'); if (x.n) setTimeout(function () { sfx('whoosh'); }, 250); }
  else if (x.k === 'wrong') sfx('sputter');
  else if (x.k === 'fix') sfx('fix');
}
// ------------------------------------------------------------ render
function show(id) { ['home', 'editor', 'lobby', 'game', 'result'].forEach(function (x) { $('#' + x).hidden = x !== id; }); }
function render() {
  document.body.classList.toggle('inroom', !!S.room);
  renderTop();
  var r = S.room;
  if (!r) {
    var pages = { stand: renderStanding, editor: renderEditor, makers: renderMakers, admins: renderAdmins, approve: renderApprove, qs: renderQs, cards: renderCards, maker: renderMaker, won: renderWon };
    if (pages[S.view]) { show('editor'); pages[S.view](); } else { show('home'); renderHome(); }
    renderChat(); return;
  }
  if ($('#editor').innerHTML) $('#editor').innerHTML = '';
  if (r.status === 'racing' && (S.cardErr || S.standErr)) { S.cardErr = ''; S.standErr = ''; }
  if (r.status === 'lobby') { show('lobby'); renderLobby(); }
  else if (r.status === 'racing') { show('game'); renderGame(); }
  else { show('result'); renderResult(); }
  renderChat();
}
function renderTop() {
  var r = S.room, h = '';
  h += '<button class="chip" data-act="sound" title="എഞ്ചിൻ ശബ്ദം">' + (soundOn() ? '🔊' : '🔇') + '</button><button class="chip' + (voiceOn() ? '' : ' off') + '" data-act="voice" title="ചോദ്യം വായിക്കൽ">🗣️</button>';
  if (r && !S.solo) h += '<span class="chip gold">' + esc(r.code) + '</span><button class="chip" id="chatBtn" data-act="chatToggle">💬<b id="chatBadge" class="badge" hidden>0</b></button>';
  if (r && S.solo) h += '<span class="chip green">സോളോ</span>';
  if (isAdmPhone()) h += '<span class="chip gold" title="സൂപ്പർ അഡ്മിൻ">👑</span>';
  else if (isSub() || (r && S.solo)) h += '<span class="chip gold" title="അഡ്മിൻ">🛡️</span>';
  $('#topRight').innerHTML = h;
}
function setPicker(selected, canPick, act) {
  return E.listSets(QS).filter(function (grp) { return grp.type.key === 'OPTIONAL QUESTIONS' || grp.sets.length; }).map(function (grp) {
    var h = '<div class="setgrp"><div class="setgrp-h">' + esc(grp.type.ml) + '</div>';
    h += grp.sets.filter(function (s) { return s.ok; }).map(function (s) {
      return '<button class="setbtn' + (s.name === selected ? ' sel' : '') + '"' + (canPick ? ' data-act="' + act + '" data-set="' + esc(s.name) + '"' : ' disabled') + '>' + (s.name === selected ? '✓ ' : '') + esc(s.name) + '</button>';
    }).join('');
    h += grp.sets.filter(function (s) { return !s.ok; }).map(function (s) { return '<div class="soon">' + esc(s.name) + ' · ഉടൻ വരുന്നു (' + Math.min(s.count, E.SET_SIZE) + '/' + E.SET_SIZE + ')</div>'; }).join('');
    if (!grp.sets.length) h += '<div class="soon">ഉടൻ വരുന്നു</div>';
    return h + '</div>';
  }).join('');
}
// set, then game 1-6 (5 questions each). A game that does not have its 5 questions yet is greyed out and cannot be chosen.
function gamePicker(set, gm, canPick, act) {
  if (!set) return '';
  var gs = E.setGames(QS, set);
  return '<div class="gmgrp"><div class="setgrp-h">കളി തിരഞ്ഞെടുക്കുക · ' + esc(setShort(set)) + ' (ഓരോ കളിയിലും ' + E.GAME_Q + ' ചോദ്യം)</div><div class="gmrow">' + gs.map(function (x) {
    var on = x.ok && x.gm === +gm;
    return x.ok ? '<button class="gmbtn' + (on ? ' sel' : '') + '"' + (canPick ? ' data-act="' + act + '" data-gm="' + x.gm + '"' : ' disabled') + '><b>' + (on ? '✓ ' : '') + 'കളി ' + x.gm + '</b><small>' + E.GAME_Q + ' ചോദ്യം</small></button>'
      : '<button class="gmbtn off" disabled aria-disabled="true"><b>കളി ' + x.gm + '</b><small>' + x.count + '/' + E.GAME_Q + ' · ഉടൻ</small></button>';
  }).join('') + '</div></div>';
}
function setGamePicker(set, gm, canPick, setAct, gmAct) { return setPicker(set, canPick, setAct) + gamePicker(set, gm, canPick, gmAct); }
function rulesHtml() {
  return '<details class="card rules"><summary><b>🏁 കളിക്കുന്ന വിധം</b></summary>' +
    '<ul><li>🎯 <b>ഓരോ സെറ്റിലും 30 ചോദ്യം = 6 കളി.</b> ഓരോ കളിയിലും 5 ചോദ്യം: കളി 1 = ചോദ്യം 1-5, കളി 2 = 6-10, … കളി 6 = 26-30. റൂം ഉണ്ടാക്കുമ്പോൾ ആദ്യം സെറ്റ്, പിന്നെ കളി തിരഞ്ഞെടുക്കും. 5 ചോദ്യം തികയാത്ത കളി ചാരനിറത്തിൽ കാണും, തിരഞ്ഞെടുക്കാൻ പറ്റില്ല. ഒരു കളിയിൽ എല്ലാവർക്കും ഒരേ 5 ചോദ്യം (ക്രമം മാത്രം മാറും). <b>ഉത്തരം അമർത്താൻ സമയപരിധി ഇല്ല.</b></li>' +
    '<li>റൂമിൽ റേസറായി കളിക്കാൻ <b>പേരും 10 അക്ക മൊബൈൽ നമ്പറും</b> വേണം (OTP ഇല്ല). ഇതേ നമ്പർ = ഇതേ ആൾ, ഫോൺ മാറിയാലും.</li>' +
    '<li>🛡️ അഡ്മിൻ (👑 അൻവർ, അല്ലെങ്കിൽ അൻവർ ചേർത്ത അഡ്മിൻ) <b>കളിക്കില്ല, അഡ്മിന് കാർ ഇല്ല</b>. അഡ്മിൻ റൂം തുറക്കും, റേസ് തുടങ്ങും, ഉത്തരങ്ങൾക്ക് തീരുമാനം കൊടുക്കും.</li>' +
    '<li>ഉത്തരം അമർത്തിയാൽ കാർ തനിയെ നീങ്ങില്ല. «അനുവാദം കാത്തിരിക്കുന്നു» എന്ന് കാണും. ഉത്തരം അമർത്തിയ ക്രമത്തിൽ ഒരാൾക്ക് ഒരു സമയം അഡ്മിൻ തീരുമാനം കൊടുക്കും.</li>' +
    '<li>⏱️ <b>അഡ്മിന്റെ സമയം</b>: അഡ്മിൻ സ്ക്രീനിൽ ഒരു സമയം ഒരു ഉത്തരം മാത്രം വരും (ഉത്തരം അമർത്തിയ ക്രമത്തിൽ). നിങ്ങളുടെ ഉത്തരം അഡ്മിൻ സ്ക്രീനിൽ വരുമ്പോൾ മുതൽ, ചോദ്യം വന്നതു മുതൽ ഉത്തരം അമർത്തുന്നതു വരെ നിങ്ങൾ എടുത്ത അതേ സമയം അഡ്മിന് കിട്ടും. ആ സമയത്തിനുള്ളിൽ «ശരി» തന്നില്ലെങ്കിൽ, ഉത്തരം ശരിയായാലും കാർ തനിയെ 🔧 പിറ്റ് സ്റ്റോപ്പിലേക്ക്. മാർക്ക് ഉത്തരം അമർത്തിയ ക്രമത്തിൽ തന്നെ.</li>' +
    '<li>⭐ <b>ഒരേ ഒരു സ്കോർ: മാർക്ക് = ചുവട്.</b> ഓരോ ചോദ്യത്തിലും ശരി കിട്ടിയ ക്രമത്തിൽ 1-ആം ആൾക്ക് 5, 2-ആം ആൾക്ക് 3, 3-ആം ആൾക്ക് 2, ബാക്കി ശരി കിട്ടിയവർക്ക് 1. തെറ്റിന് 0. റിപ്പയർ ചോദ്യത്തിന് 0. കിട്ടുന്ന മാർക്ക് അത്രയും ചുവട് കാർ മുന്നോട്ട്.</li>' +
    '<li>🔥 തുടർച്ചയായി 3 ശരി = നൈട്രോ: +3 (മാർക്കിലും ചുവടിലും), ബാറ്ററിയിൽ നിന്ന് 12%. 🔋 ബാറ്ററി 20%-ൽ താഴെയായാൽ −1 (മാർക്കിലും ചുവടിലും, കുറഞ്ഞത് 1). ബാറ്ററി: ഓരോ ഓട്ടത്തിനും 4% പോകും, ശരിക്ക് +6%, ബാറ്ററി/ചാർജിങ്/പവർ ചോദ്യം ശരിയായാൽ +14% കൂടി, തെറ്റിന് −15%, പിറ്റിൽ 60% വരെ ചാർജ്.</li>' +
    '<li>«തെറ്റ്, പിറ്റ് സ്റ്റോപ്പ്» കിട്ടിയാൽ 💥 ബ്രേക്ക്ഡൗൺ. ഒരു റിപ്പയർ ചോദ്യം വരും. അതിന് അഡ്മിൻ ശരി തന്നാൽ കാർ തിരികെ ട്രാക്കിൽ, പിന്നെ അടുത്ത ചോദ്യം.</li>' +
    '<li>🏁 <b>ഫിനിഷ് ലൈൻ ഇല്ല.</b> കളിയിലെ 5 ചോദ്യവും കഴിഞ്ഞാൽ നിങ്ങൾ പൂർത്തിയാക്കി. അഡ്മിൻ «🏆 വിജയി» അമർത്തുന്ന ക്രമത്തിൽ സ്ഥാനം 1, 2, 3… കിട്ടും, നിങ്ങൾ റൂമിൽ നിന്ന് പുറത്താകും. എല്ലാവരും പോയാൽ സ്കോർ കാർഡ് (സെറ്റ്, കളി, സ്ഥാനം, പേര്, മാർക്ക്) കാണാം.</li><li>▶ <b>അടുത്ത കളി:</b> കളി കഴിഞ്ഞാൽ അഡ്മിൻ «▶ അടുത്ത കളി» അമർത്തും. അതേ റൂമിൽ തന്നെ, കോഡ് വീണ്ടും അടിക്കാതെ, പുറത്തായ വിജയികളുടെ ഫോണും തനിയെ തിരികെ വരും.</li>' +
    '<li>കളി കഴിഞ്ഞാൽ മാർക്ക് ആ ഫോൺ നമ്പറിന്റെ ആകെ സ്റ്റാൻഡിംഗിൽ ചേരും.</li>' +
    '<li>ഒരു റൂമിൽ 2 മുതൽ 11 വരെ റേസർമാർ (അഡ്മിനെ എണ്ണില്ല). സോളോയിൽ നിങ്ങൾ തന്നെ അഡ്മിൻ (സമയപരിധി ഇല്ല), എല്ലാ കാറും കളിയിലെ 5 ചോദ്യം കഴിഞ്ഞാൽ മാർക്ക് അനുസരിച്ച് സ്ഥാനം.</li>' +
    '<li>റേസ് നടക്കുമ്പോൾ ചാറ്റ് പൂട്ടിയിരിക്കും.</li></ul></details>';
}
function academyBtn() { return '<a class="btn gold academy" href="' + ACADEMY + '" target="_blank" rel="noopener">🎓 Zaman Smartphone Repair Academy-യിൽ ചേരൂ</a>'; }
function pickHomeSet(name) {
  if (!E.setPlayable(QS, name)) return;
  S.homeSet = name; if (!E.gamePlayable(QS, name, S.homeGm)) S.homeGm = E.firstGame(QS, name);
  LS.set('zrr_set', name); LS.set('zrr_gm', S.homeGm); renderHome(); toast(gameTitle(name, S.homeGm));
}
function pickHomeGame(gm) {
  if (!E.gamePlayable(QS, S.homeSet, gm)) return;
  S.homeGm = gm; LS.set('zrr_gm', gm); renderHome(); toast(gameTitle(S.homeSet, gm));
}
function renderHome() {
  var ses = LS.get('zrr_session'), solo = LS.get('zrr_solo'), name = LS.get('zrr_name', '');
  var pre = (new URLSearchParams(location.search)).get('room') || '';
  homeSel();
  var keepName = $('#nameIn') ? $('#nameIn').value : null, keepBots = $('#soloBots') ? $('#soloBots').value : null, keepPh = $('#phoneIn') ? $('#phoneIn').value : null, phone = LS.get('zrr_phone', '');
  var nb = LS.get('zrr_bots', 3);
  var h = '<div class="hero"><div class="heroCar">' + carSvg('#e53935', 120) + '</div><h1>ZAMAN <span>REPAIR RALLY</span></h1><p>സ്മാർട്ട്ഫോൺ ടെക്നോളജി ക്വിസ് കാർ റേസ് 🏁</p></div>';
  var mks = mkSes();
  h += '<div class="card addq"><h3>📝 ചോദ്യം ചേർക്കുക</h3><p class="mut">പുതിയ ഓപ്ഷൻ ചോദ്യങ്ങളും ചിത്രങ്ങളും ചേർക്കാം. ' + (isAdmPhone() ? '👑 ഈ ഫോണിൽ സൂപ്പർ അഡ്മിൻ തുറന്നിട്ടുണ്ട്.' : isSub() ? '🛡️ ' + esc(saSes().n) + ': അഡ്മിൻ.' : mks ? '✍️ ' + esc(mks.n) + ': ചോദ്യം ഉണ്ടാക്കുന്ന ആൾ.' : 'അൻവർ തന്ന ഫോൺ + PIN വേണം.') + '</p>' + customProgress(true) +
    (mks && !isRoomAdmPhone() ? '<button class="btn gold" data-act="view" data-v="maker">✍️ എന്റെ ചോദ്യങ്ങൾ</button>' : '<button class="btn gold" data-act="editor">' + (isAdmPhone() ? '👑 സൂപ്പർ അഡ്മിൻ' : isSub() ? '🛡️ അഡ്മിൻ മെനു' : '📝 ചോദ്യം ചേർക്കുക / ലോഗിൻ') + '</button>') + '</div>';
  if (ses && ses.code && db) h += '<div class="card rejoin"><b>🔁 നിങ്ങളുടെ റൂം: ' + esc(ses.code) + '</b><button class="btn" data-act="rejoin">തിരികെ റേസിലേക്ക്</button><button class="btn sec sm" data-act="forget" style="margin-top:8px">മറക്കുക</button></div>';
  if (solo && solo.status === 'racing') h += '<div class="card rejoin"><b>🔁 സോളോ റേസ് പാതിയിലാണ്</b><button class="btn" data-act="resumeSolo">സോളോ തുടരുക</button></div>';
  h += '<div class="card joinf"><label class="lbl">നിങ്ങളുടെ പേര്</label><input id="nameIn" maxlength="20" placeholder="ഉദാ: അൻവർ" value="' + esc(name) + '">' +
    '<label class="lbl">മൊബൈൽ നമ്പർ (10 അക്കം)</label><input id="phoneIn" type="tel" inputmode="numeric" maxlength="14" autocomplete="tel-national" placeholder="ഉദാ: 98xxxxxxxx" value="' + esc(phone) + '">' +
    '<p class="small">റൂമിൽ റേസറായി കളിക്കാൻ പേരും നമ്പറും വേണം. ഇതേ നമ്പർ = ഇതേ ആൾ, ഫോൺ മാറിയാലും എല്ലാ കളികളിലെയും മാർക്ക് ഈ നമ്പറിൽ ചേരും. OTP ഇല്ല. നമ്പർ അഡ്മിന് മാത്രം കാണാം.' + (isRoomAdmPhone() ? ' 🛡️ അഡ്മിന് നമ്പർ വേണ്ട (അഡ്മിന് കാർ ഇല്ല).' : '') + '</p>' +
    '<button class="btn" data-act="create">🏁 പുതിയ റേസ് റൂം ഉണ്ടാക്കുക</button>' +
    '<div class="or">അല്ലെങ്കിൽ</div><label class="lbl">റൂം കോഡ്</label><div class="row"><input id="codeIn" maxlength="6" placeholder="ABC123" value="' + esc(pre) + '" style="text-transform:uppercase"><button class="btn blue" data-act="join" style="margin:0;flex:none;width:auto">ജോയിൻ</button></div>' +
    '<button class="btn sec sm" data-act="joinSpec" style="margin-top:8px">👀 കാണിയായി മാത്രം ജോയിൻ</button></div>';
  h += '<div class="card"><h3>🎮 സോളോ റേസ് (പരീക്ഷിച്ചു നോക്കാൻ)</h3><p class="mut">പുതിയ എല്ലാ നിയമങ്ങളും ഉണ്ട്. നിങ്ങളുടെ കാറും കമ്പ്യൂട്ടർ കാറുകളും. നിങ്ങൾ തന്നെ അഡ്മിൻ: ഓരോ കാറിനും ഓരോ ചോദ്യത്തിലും ശരി / തെറ്റ് കൊടുക്കണം.</p>' +
    '<label class="lbl">കമ്പ്യൂട്ടർ കാറുകൾ (0–10)</label><select id="soloBots">' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (i) { return '<option value="' + i + '"' + (i === nb ? ' selected' : '') + '>' + i + (i === 10 ? ' (ആകെ 11 കാർ)' : '') + '</option>'; }).join('') + '</select>' +
    '<label class="lbl">ചോദ്യ സെറ്റ്, പിന്നെ കളി (തൊട്ട് തിരഞ്ഞെടുക്കുക)</label>' + setGamePicker(S.homeSet, S.homeGm, true, 'homeSet', 'homeGame') + '<p class="small">തിരഞ്ഞെടുത്തത്: <b id="soloSetNow">' + esc(S.homeSet ? gameTitle(S.homeSet, S.homeGm) : '') + '</b>. പുതിയ റേസ് റൂമിനും ഇതേ സെറ്റും കളിയും ആകും (റൂമിൽ മാറ്റാം).</p>' +
    '<button class="btn gold" data-act="solo">സോളോ റേസ് തുടങ്ങുക</button></div>';
  h += '<div class="card"><h3>⚙️ ക്രമീകരണം</h3><div class="row"><button class="btn ' + (soundOn() ? '' : 'sec') + ' sm" data-act="sound">' + (soundOn() ? '🔊 എഞ്ചിൻ ശബ്ദം: ഓൺ' : '🔇 എഞ്ചിൻ ശബ്ദം: ഓഫ്') + '</button></div>' +
    '<div class="row" style="margin-top:8px"><button class="btn ' + (voiceOn() ? '' : 'sec') + ' sm" data-act="voice">' + (voiceOn() ? '🗣️ ചോദ്യം വായിക്കും' : '🗣️ ചോദ്യം വായിക്കില്ല') + '</button></div>' +
    (('speechSynthesis' in window) && !mlVoice() ? '<p class="small" id="voiceNote">ഈ ഫോണിൽ മലയാളം ശബ്ദം കണ്ടില്ല. ഉണ്ടെങ്കിൽ മാത്രം വായിക്കും.</p>' : '') + '<p class="small">എഞ്ചിൻ ശബ്ദം ഫലം വരുമ്പോൾ മാത്രം, ചോദ്യ സമയത്ത് ഇല്ല.</p><p class="small">പതിപ്പ് v' + APP_V + '</p></div>';
  h += rulesHtml() + academyBtn() + '<p class="small foot">© Zaman Enterprises, Valanchery · ചോദ്യങ്ങൾ: Zaman Cricket Quiz</p>';
  $('#home').innerHTML = h;
  if (keepName !== null && $('#nameIn')) $('#nameIn').value = keepName;
  if (keepBots !== null && $('#soloBots')) $('#soloBots').value = keepBots;
  if (keepPh !== null && $('#phoneIn')) $('#phoneIn').value = keepPh;
}
function renderLobby() {
  var r = S.room, me = r.players[S.me] || {}, admin = E.isAdmin(r, S.me), racers = E.racerIds(r);
  var specs = Object.keys(r.players).filter(function (id) { return r.players[id].role !== 'r'; });
  var link = baseUrl() + '?room=' + r.code;
  var h = '<div class="card center"><div class="mut">റൂം കോഡ്</div><div class="code">' + esc(r.code) + '</div>' +
    '<div class="row"><button class="btn sec sm" data-act="copyLink">🔗 ലിങ്ക് കോപ്പി</button><a class="btn sec sm" href="https://wa.me/?text=' + encodeURIComponent('Zaman Repair Rally-യിൽ എന്നോടൊപ്പം റേസ് ചെയ്യൂ! റൂം കോഡ്: ' + r.code + ' ' + link) + '" target="_blank" rel="noopener">WhatsApp</a></div>' +
    '<button class="btn sec sm" data-act="myLink" style="margin-top:8px">🔑 എന്റെ റീജോയിൻ ലിങ്ക്</button></div>';
  h += '<div class="card"><h3>🏎️ റേസർമാർ (' + racers.length + '/' + E.MAX_RACERS + ')</h3>' + racers.map(function (id) {
    var p = r.players[id];
    return '<div class="prow">' + carSvg(col(p.col), 38) + '<span class="pn">' + esc(p.name) + (id === S.me ? ' (ഞാൻ)' : '') + (admin && p.ph ? '<small class="ph">📱 ' + esc(phTxt(p.ph)) + '</small>' : '') + '</span>' + (p.online ? '' : '<span class="tag">ഓഫ്‌ലൈൻ</span>') + (admin ? '<button class="btn sec sm kick" data-act="kick" data-id="' + esc(id) + '">നീക്കുക</button>' : '') + '</div>';
  }).join('') + (racers.length < 2 ? '<p class="mut">കുറഞ്ഞത് 2 റേസർമാർ വേണം. കോഡ് / ലിങ്ക് കൂട്ടുകാർക്ക് അയക്കൂ.</p>' : '') + '</div>';
  if (r.adm) h += '<div class="card"><div class="prow"><span class="pn">🛡️ ' + esc(nm(r.adm)) + (r.adm === S.me ? ' (ഞാൻ)' : '') + '</span><span class="tag gold">അഡ്മിൻ · കാർ ഇല്ല</span></div></div>';
  specs = specs.filter(function (id) { return id !== r.adm; });
  if (specs.length) h += '<div class="card"><h3>👀 കാണികൾ (' + specs.length + ')</h3>' + specs.map(function (id) { var p = r.players[id]; return '<div class="prow"><span class="pn">' + esc(p.name) + (id === S.me ? ' (ഞാൻ)' : '') + '</span>' + (p.online ? '' : '<span class="tag">ഓഫ്‌ലൈൻ</span>') + (admin ? '<button class="btn sec sm kick" data-act="kick" data-id="' + esc(id) + '">നീക്കുക</button>' : '') + '</div>'; }).join('') + '</div>';
  if (!admin) h += '<div class="card">' + (me.role === 'r' ? '<button class="btn sec" data-act="role" data-r="s">👀 കാണിയായി മാറുക</button>' : (racers.length < E.MAX_RACERS ? (E.validPh(me.ph) ? '' : '<label class="lbl">റേസറാകാൻ മൊബൈൽ നമ്പർ (10 അക്കം)</label><input id="lobPh" type="tel" inputmode="numeric" maxlength="14" value="' + esc(LS.get('zrr_phone', '')) + '">') + '<button class="btn" data-act="role" data-r="r">🏎️ റേസറായി ചേരുക</button>' : '<p class="mut">11 റേസർമാർ ആയി. നിങ്ങൾ കാണിയാണ്.</p>')) + '</div>';
  h += '<div class="card"><h3>ചോദ്യ സെറ്റും കളിയും</h3>' + (admin ? '' : '<p class="small">അഡ്മിൻ തിരഞ്ഞെടുക്കും.</p>') + setGamePicker(r.set, r.gm || E.firstGame(QS, r.set), admin, 'roomSet', 'roomGame') + '<p class="small">ഇത്തവണത്തെ കളി: <b>' + esc(gameTitle(r.set, r.gm || E.firstGame(QS, r.set))) + '</b></p></div>';
  if (admin) h += '<div class="card admnote"><p>🛡️ <b>നിങ്ങൾ അഡ്മിൻ. നിങ്ങൾക്ക് കാർ ഇല്ല</b>, നിങ്ങൾ കളിക്കില്ല; റേസ് നിയന്ത്രിക്കാൻ മാത്രം.</p><p class="small">റേസ് സമയത്ത് ട്രാക്കും «സ്ഥാനങ്ങൾ»-ഉം ഓരോരുത്തരുടെയും മാർക്കും നിങ്ങളുടെ സ്ക്രീനിൽ എപ്പോഴും കാണാം. ഉത്തരം അമർത്തിയ ക്രമത്തിൽ ഒരാളെ മാത്രം കാണിക്കും; അയാൾക്ക് തീരുമാനം കൊടുത്താൽ അടുത്ത ആൾ. അറിയാത്ത നമ്പർ ഉണ്ടെങ്കിൽ «നീക്കുക».</p></div><button class="btn gold" data-act="start"' + (racers.length < 2 ? ' disabled' : '') + '>🏁 റേസ് തുടങ്ങുക</button>' + (racers.length < 2 ? '<p class="small center">കുറഞ്ഞത് 2 റേസർമാർ വേണം (അഡ്മിനെ എണ്ണില്ല)</p>' : '');
  else if (!r.adm) h += '<div class="card wait">🛡️ അഡ്മിൻ ഇതുവരെ റൂമിൽ ഇല്ല. അഡ്മിൻ ജോയിൻ ചെയ്താലേ റേസ് തുടങ്ങൂ.' + (canClaim(r) ? '<button class="btn" data-act="claimRoom">🛡️ ഞാൻ അഡ്മിൻ</button>' : '') + '</div>';
  else h += '<div class="card wait">⏳ അഡ്മിൻ (' + esc(nm(r.adm)) + ') റേസ് തുടങ്ങാൻ കാത്തിരിക്കുന്നു…' + (isAdmPhone() && canClaim(r) ? '<button class="btn sec sm" data-act="claimRoom" style="margin-top:8px">👑 ഈ റൂം ഞാൻ ഏറ്റെടുക്കാം</button>' : '') + '</div>';
  h += rulesHtml() + '<button class="btn sec" data-act="leave">റൂം വിടുക</button>';
  $('#lobby').innerHTML = h;
}
function myCar() { var g = S.room.g; return g.cars[S.me] || null; }
function renderGame() {
  var r = S.room, g = r.g, c = myCar();
  if (!$('#lapline')) $('#game').innerHTML = '<div id="lapline" class="lapline"></div><div id="panel"></div><div id="adm"></div><div id="board"><div id="racebar" class="card racebar"></div><div id="lead" class="card lead"></div></div><div id="gameFoot"></div>';
  var thinking = g.phase === 'q' && c && !E.isDone(c) && !E.answered(r, S.me);
  renderLapline();
  // while I am answering, only the question is on screen; after answering (waiting) the race bar + leaderboard show
  var bd = $('#board'); bd.hidden = thinking;
  if (!thinking) { renderRaceBar(S.boardSeq !== g.seq && S.boardSeq != null); renderLead(); S.boardSeq = g.seq; }
  prefetchRace();
  renderPanel(); renderAdmin();
  var lr = c && c.lr, n2 = lr ? lr.n2 : 0;
  if (S.lastLr == null) S.lastLr = n2; else if (n2 !== S.lastLr) { S.lastLr = n2; resultSound(lr); }
  var k = c && !E.isDone(c) ? E.qkey(c) + ':' + n2 : '';
  if (g.phase === 'q' && k && S.spokenSeq !== k) {
    S.spokenSeq = k; try { window.scrollTo(0, 0); } catch (e) {}
    var x = E.questionFor(r, S.me, QS); if (x) speakQ(x.q);
  }
}
function renderLapline() {
  var r = S.room, g = r.g, c = myCar(), rank = E.ranking(r), pos = rank.indexOf(S.me) + 1;
  var h;
  if (c) { var rn = E.roundsOf(c); h = '<span class="lc">🏁 ' + esc(gameTitle(g.set || r.set, g.gm || r.gm || 1)) + ' · ചോദ്യം ' + Math.min(c.q + 1, rn) + '/' + rn + '</span>'; }
  else h = '<span class="lc">🏁 റേസ് നടക്കുന്നു</span>';
  if (c) h += '<span class="mini mk">⭐' + (c.mk || 0) + '</span>';
  if (c) h += '<span class="mini"><b>' + pos + '</b>/' + g.order.length + '</span><span class="mini ' + (c.b < E.BAT_LOW ? 'low' : '') + '">🔋' + Math.round(c.b) + '%</span><span class="mini">🔥' + [0, 1, 2].map(function (k) { return k < (c.st % 3) ? '●' : '○'; }).join('') + '</span>';
  else h += '<span class="mini">' + (amAdmin() ? '🛡️ അഡ്മിൻ' : '👀 കാണി') + '</span>';
  $('#lapline').innerHTML = h;
}
function renderRaceBar(slide) {
  var r = S.room, g = r.g, el = $('#racebar'), key = g.order.join(',');
  if (el.dataset.key !== key) {
    el.dataset.key = key;
    el.innerHTML = '<div class="rbhead"><span>START</span><span>⭐ മാർക്ക് = ചുവട്</span></div>' + g.order.map(function (id) {
      return '<div class="lane' + (id === S.me ? ' me' : '') + '" data-id="' + esc(id) + '"><span class="ln">' + esc(carName(r, id)) + '</span><span class="lt"><span class="lcar">' + carSvg(col(carCol(r, id)), 34) + '</span></span><span class="ls"></span></div>';
    }).join('');
  }
  el.classList.toggle('slide', !!slide);
  if (slide) void el.offsetWidth; // apply the old position first, then slide once
  // no finish line: the leader sets the scale (at least 40), so the gaps between cars stay visible
  var top = 40; g.order.forEach(function (id) { top = Math.max(top, g.cars[id].d || 0); });
  g.order.forEach(function (id) {
    var row = el.querySelector('.lane[data-id="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]'); if (!row) return;
    var c = g.cars[id], pct = Math.max(0, Math.min(1, c.d / top));
    row.querySelector('.lcar').style.left = 'calc(' + (pct * 100) + '% - ' + (pct * 34) + 'px)';
    row.querySelector('.ls').textContent = c.win ? '🏆' + c.win : c.out ? '—' : c.pit ? '🔧' + c.d : E.isComplete(c) ? '✅' + c.d : String(c.d);
    row.classList.toggle('pit', !!c.pit);
  });
}
function renderLead() {
  var r = S.room, g = r.g, rank = E.ranking(r), prev = g.prank && g.prank.length ? g.prank : null;
  $('#lead').innerHTML = '<div class="leadh">സ്ഥാനങ്ങൾ</div><div class="leadg">' + rank.map(function (id, i) {
    var c = g.cars[id], ch = prev ? prev.indexOf(id) - i : 0;
    var arrow = ch > 0 ? '<b class="up">▲' + ch + '</b>' : ch < 0 ? '<b class="dn">▼' + (-ch) + '</b>' : '<b class="eq">–</b>';
    return '<div class="lr' + (id === S.me ? ' me' : '') + '"><span class="lp">' + (i + 1) + '</span>' + carSvg(col(carCol(r, id)), 20) + '<span class="lnm">' + esc(carName(r, id)) + '</span><span class="ld">' + (c.win ? '🏆' + c.win : '⭐' + c.d) + '</span>' + arrow + '</div>';
  }).join('') + '</div>';
}
function speedoHtml(x) {
  var ok = x && x.k === 'ok', v = ok ? Math.min(1, x.d / 8) : 0, kmh = ok ? x.d * 25 : 0, ang = -90 + 180 * v;
  var ticks = ''; for (var i = 0; i <= 8; i++) { var a = (-90 + 22.5 * i) * Math.PI / 180, x1 = 60 + Math.sin(a) * 42, y1 = 62 - Math.cos(a) * 42, x2 = 60 + Math.sin(a) * 50, y2 = 62 - Math.cos(a) * 50; ticks += '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '" stroke="' + (i >= 6 ? '#e5484d' : '#93a3c4') + '" stroke-width="2"/>'; }
  return '<div class="speedo"><svg viewBox="0 0 120 72" width="150" aria-hidden="true"><path d="M10 62 A50 50 0 0 1 110 62" fill="none" stroke="#26355a" stroke-width="8" stroke-linecap="round"/>' +
    (v > 0 ? '<path d="M10 62 A50 50 0 0 1 ' + (60 + Math.sin(ang * Math.PI / 180) * 50).toFixed(1) + ' ' + (62 - Math.cos(ang * Math.PI / 180) * 50).toFixed(1) + '" fill="none" stroke="' + (x.n ? '#ff8a00' : '#19b46b') + '" stroke-width="8" stroke-linecap="round"/>' : '') + ticks +
    '<line x1="60" y1="62" x2="' + (60 + Math.sin(ang * Math.PI / 180) * 40).toFixed(1) + '" y2="' + (62 - Math.cos(ang * Math.PI / 180) * 40).toFixed(1) + '" stroke="#f5b301" stroke-width="3.5" stroke-linecap="round"/><circle cx="60" cy="62" r="5" fill="#f5b301"/></svg>' +
    '<div class="kmh"><b>' + kmh + '</b> km/h</div></div>';
}
function ringHtml(L, rem) {
  return '<div class="ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" stroke="#26355a" stroke-width="9" fill="none"/><circle id="tarc" cx="50" cy="50" r="44" stroke="#19b46b" stroke-width="9" fill="none" stroke-linecap="round" stroke-dasharray="276.5" stroke-dashoffset="0"/></svg><div class="num"><span id="tnum">' + fmtT(rem) + '</span><small>' + (L >= 60 ? (L / 60) + ' മി.' : L + ' സെ.') + '</small></div></div>';
}
function qCard(x, mode, sel, revealA) {
  var q = x.q || { q: '?', o: [] };
  var h = imgHtml(q.img) + '<div class="qtext">' + esc(q.q) + '</div>';
  h += (q.o || []).map(function (o, i) {
    var cls = 'opt'; if (sel === i) cls += ' sel'; if (revealA != null && i === revealA) cls += ' good'; else if (revealA != null && sel === i) cls += ' bad';
    return '<button class="' + cls + '"' + (mode === 'answer' ? ' data-act="ans" data-i="' + i + '"' : ' disabled') + '><span class="k">' + (i + 1) + '</span><span>' + esc(o) + '</span></button>';
  }).join('');
  return h;
}
function renderPanel() {
  var r = S.room, g = r.g, c = myCar(), h = '', key;
  if (g.phase === 'count') { key = 'count' + g.seq; h = '<div class="card wait center">🚦 റേസ് തുടങ്ങുന്നു… <b id="countN"></b><div class="small">സമയപരിധി ഇല്ല. ഉത്തരം അമർത്തിയ ശേഷം അഡ്മിന്റെ അനുവാദം കാത്തിരിക്കുക. അഡ്മിൻ ശരി തന്നാൽ നിങ്ങൾക്ക് മാത്രം അടുത്ത ചോദ്യം ഉടൻ.</div></div>'; }
  else if (g.phase === 'q') {
    var mine = c && !E.isDone(c), done = mine && E.answered(r, S.me), lr = c && c.lr;
    key = 'q' + (c ? E.qkey(c) + ':' + (lr ? lr.n2 : 0) + ':' + c.q : 'spec') + (done ? 'd' : '');
    if (S.panelKey === key) return;
    h = '';
    if (lr) { var xq = E.qOf(QS, lr.s + '|' + lr.i, lr.pm).q || { q: '', o: [] }, good = lr.k === 'ok' || lr.k === 'fix';
      h += '<div class="card lastres"><div class="resrow">' + speedoHtml(lr) + '<div class="resline ' + lr.k + '">' + resText(lr) + '</div></div>' + (!good && lr.c >= 0 ? '<div class="small">' + esc(xq.q) + '</div><div class="ra bad">നിങ്ങൾ: ' + esc(xq.o[lr.c]) + '</div><div class="ra good">ശരിയുത്തരം: ' + esc(xq.o[xq.a]) + '</div>' : '') + '</div>'; }
    if (mine) {
      var x = E.questionFor(r, S.me, QS);
      var tag = c.pit ? '<div class="tagline pit">🔧 പിറ്റ് സ്റ്റോപ്പ്: റിപ്പയർ ചോദ്യം. അഡ്മിൻ ശരി തന്നാൽ കാർ തിരികെ റേസിൽ</div>' : '<div class="tagline">ചോദ്യം ' + (c.q + 1) + '/' + E.roundsOf(c) + ' · സമയപരിധി ഇല്ല</div>';
      h += '<div class="card qcard">' + tag + '<div class="qhead nq"><button class="btn sec sm" data-act="speakQ">🗣️ വീണ്ടും കേൾക്കുക</button></div>';
      if (!done) h += qCard(x, 'answer');
      else h += qCard(x, 'view', (g.ans[S.me] || {}).i) + '<div class="wait waitp">✅ ഉത്തരം കിട്ടി.<br>⏳ അഡ്മിന്റെ അനുവാദം കാത്തിരിക്കുന്നു…<div class="small">അഡ്മിൻ ശരി തന്നാൽ നിങ്ങളുടെ കാർ മുന്നോട്ട് പോകും, ഉടൻ അടുത്ത ചോദ്യം വരും. മറ്റുള്ളവരെ കാത്തിരിക്കേണ്ട.</div></div>';
      h += '</div>';
    } else if (c && E.isComplete(c)) h += '<div class="card wait done30">✅ ' + E.roundsOf(c) + ' ചോദ്യവും കഴിഞ്ഞു! ⭐ <b>' + (c.mk || 0) + '</b> മാർക്ക്.<div class="small">' + (S.solo ? 'മറ്റ് കാറുകൾ കഴിയുന്നതു വരെ കാത്തിരിക്കുക.' : 'അഡ്മിൻ 🏆 സ്ഥാനം തരുന്നതു വരെ കാത്തിരിക്കുക. സ്ഥാനം കിട്ടിയാൽ നിങ്ങൾ റൂമിൽ നിന്ന് പുറത്താകും.') + '</div></div>';
    else if (c) h += '<div class="card wait">റേസിൽ നിന്ന് പുറത്തായി.</div>';
    else if (amAdmin()) h += '';
    else if ((r.players[S.me] || {}).out) h += '<div class="card wait">അഡ്മിൻ നിങ്ങളെ ഈ റേസിൽ നിന്ന് നീക്കി.</div>';
    else h += '<div class="card wait">👀 കാണി: റേസ് കാണാം. ഓരോരുത്തരും അവരവരുടെ ചോദ്യത്തിൽ.</div>';
  } else { key = 'x'; h = ''; }
  if (S.panelKey === key) return;
  S.panelKey = key;
  $('#panel').innerHTML = h;
  var gf = $('#gameFoot'); if (gf && !gf.innerHTML) gf.innerHTML = '<button class="btn sec sm leavebtn" data-act="leave">' + (S.solo ? 'സോളോ നിർത്തുക' : 'റൂം വിടുക') + '</button>';
  tick();
}
// ------------------------------------------------------------ admin panel: ONE person at a time, in answer order
function amAdmin() { return !!S.room && E.isAdmin(S.room, S.solo ? 'solo' : S.me); }
function slotTxt(n) { return 'ഈ ചോദ്യത്തിൽ ശരി കിട്ടുന്നവരിൽ ക്രമം ' + n; }
function marksTable(r, admin) {
  var g = r.g, ids = E.marksRank(r);
  return '<div class="card marks"><h3>⭐ മാർക്ക് (ഈ കളി)</h3><p class="small">ശരി കിട്ടിയ ക്രമത്തിൽ: 1-ആം ആൾ 5, 2-ആം 3, 3-ആം 2, ബാക്കി 1. തെറ്റ് = 0. റിപ്പയർ = 0. മാർക്ക് = ചുവട്.</p><table class="tbl mtbl"><tr><th>#</th><th>പേര്</th><th>ചോദ്യം</th><th>⭐</th>' + (admin && !r.solo ? '<th></th>' : '') + '</tr>' + ids.map(function (id, i) {
    var p = r.players[id] || {}, c = g.cars[id], where = c.out ? 'നീക്കി' : c.win ? '🏆 ' + c.win : E.isComplete(c) ? '✅ ' + E.roundsOf(c) + '/' + E.roundsOf(c) : c.pit ? '🔧 പിറ്റ്' : Math.min(c.q + 1, E.roundsOf(c)) + '/' + E.roundsOf(c);
    return '<tr class="' + (id === S.me ? 'me' : '') + (c.out ? ' out' : '') + '"><td>' + (i + 1) + '</td><td><i class="dot" style="background:' + col(carCol(r, id)) + '"></i>' + esc(carName(r, id)) + (p.bot ? ' 🤖' : '') + (admin && (p.ph || c.ph) ? '<br><small class="ph">📱 ' + esc(phTxt(p.ph || c.ph)) + '</small>' : '') + '</td><td>' + where + '</td><td><b>' + (c.mk || 0) + '</b></td>' +
      (admin && !r.solo ? '<td>' + (c.out || c.win ? '' : '<button class="btn sec sm kick" data-act="kick" data-id="' + esc(id) + '">നീക്കുക</button>') + '</td>' : '') + '</tr>';
  }).join('') + '</table></div>';
}
// verify window box: seconds left for the admin (same time the player took); the numbers update in winTick()
function winBox(r, id, big) {
  if (!isFinite(E.deadline(r, id))) return '<div class="vwin wait' + (big ? ' big' : '') + '">⏳ സമയം തുടങ്ങുന്നു… <span class="small">(ഈ ഉത്തരം സ്ക്രീനിൽ വന്നതു മുതൽ, കളിക്കാരൻ എടുത്ത ' + fmtT(E.windowMs(r, id) / 1000) + ' സെ.)</span></div>';
  var dl = E.deadline(r, id), w = E.windowMs(r, id), left = Math.max(0, (dl - serverNow()) / 1000);
  return '<div class="vwin' + (big ? ' big' : '') + (left <= 0 ? ' over' : '') + '" data-dl="' + dl + '" data-w="' + Math.max(1, w) + '">⏱️ <b class="vt">' + (left > 0 ? fmtT(left) : '0') + '</b> സെ.' + (big ? ' ബാക്കി <span class="small">(കളിക്കാരൻ എടുത്ത സമയം ' + fmtT(w / 1000) + ' സെ.)</span>' : '') + '<span class="vbar"><i style="width:' + Math.min(100, left * 1000 / Math.max(1, w) * 100) + '%"></i></span><span class="vover">⏱️ സമയം കഴിഞ്ഞു → പിറ്റ്</span></div>';
}
// players who finished their game's questions: the admin gives places in press order (🏆 1, 2, 3 ...) and removes them
function doneList(r) {
  var g = r.g, ready = g.order.filter(function (id) { return E.isComplete(g.cars[id]); }).sort(function (a, b) { return (g.cars[a].ct || 0) - (g.cars[b].ct || 0); });
  var won = g.order.filter(function (id) { return g.cars[id].win; }).sort(function (a, b) { return g.cars[a].win - g.cars[b].win; });
  if (!ready.length && !won.length) return '';
  var h = '<div class="donebox"><h3>🏆 എല്ലാ ചോദ്യവും കഴിഞ്ഞവർ</h3>';
  h += ready.map(function (id) { var c = g.cars[id]; return '<div class="dn"><span><b>' + esc(carName(r, id)) + '</b> · ⭐ ' + (c.mk || 0) + '</span><button class="btn gold sm" data-act="win" data-id="' + esc(id) + '">🏆 വിജയി – റൂമിൽ നിന്ന് നീക്കുക</button></div>'; }).join('');
  if (ready.length) h += '<p class="small">അമർത്തുന്ന ക്രമത്തിൽ സ്ഥാനം: അടുത്തത് ' + ((g.winN || 0) + 1) + '-ആം സ്ഥാനം.</p>';
  if (won.length) h += '<div class="wonlist">' + won.map(function (id) { var c = g.cars[id]; return '<span>🏆 ' + c.win + '. ' + esc(carName(r, id)) + ' (⭐ ' + (c.mk || 0) + ')</span>'; }).join('') + '</div>';
  return h + '</div>';
}
function renderAdmin() {
  var el = $('#adm'); if (!el) return;
  var r = S.room, g = r.g;
  if (!amAdmin() || g.phase !== 'q') {
    var tk = 'take:' + (r.adm || '') + ':' + (g && g.phase || '') + ':' + (isAdmPhone() && canClaim(r) ? 1 : 0);
    if (S.admKey === tk) return; S.admKey = tk;
    el.innerHTML = takeoverHtml(); return;
  }
  var qu = E.queue(r), head = qu[0], myC = g.cars[S.me];
  // solo: the player is also racing; the next person's answer stays hidden while he is on the same question
  var hide = head && head !== S.me && myC && !E.isDone(myC) && !E.answered(r, S.me) && !myC.pit && !g.cars[head].pit && g.cars[head].q === myC.q;
  var key = g.seq + ':' + qu.join(',') + ':' + (head ? JSON.stringify(g.ans[head]) : '') + ':' + hide + ':' + g.order.map(function (id) { var c = g.cars[id]; return c.q + '.' + c.mk + '.' + c.pit + '.' + (c.out || 0) + '.' + (c.win || 0) + '.' + (c.qa || 0); }).join(',');
  if (S.admKey === key) return; S.admKey = key;
  var h = '<div class="card admin"><div class="admh"><b>🛡️ അഡ്മിൻ · അടുത്ത ആൾ</b><span class="small">കാത്തിരിക്കുന്നവർ: <b id="qcount">' + qu.length + '</b></span></div>' +
    '<p class="small">ഒരു സമയം ഒരു ഉത്തരം മാത്രം. ആദ്യം ഉത്തരം അമർത്തിയ ആളെ ആദ്യം കാണിക്കും. തീരുമാനം കൊടുത്താൽ (അല്ലെങ്കിൽ സമയം കഴിഞ്ഞ് പിറ്റ്) ഉടൻ അടുത്ത ആൾ.' + (r.vq ? ' ⏱️ ഓരോ ഉത്തരത്തിന്റെയും സമയം അത് ഇവിടെ വന്നതു മുതൽ.' : '') + '</p>';
  if (!E.activeIds(r).length) h += '<p class="mut">എല്ലാവരും കളിയിലെ എല്ലാ ചോദ്യവും കഴിഞ്ഞു.' + (S.solo ? '' : ' താഴെ «🏆 വിജയി» അമർത്തി സ്ഥാനം കൊടുക്കുക.') + '</p>';
  else if (!head) h += '<div class="nextp none">⏳ ഇപ്പോൾ ആരും ഉത്തരം അമർത്തി കാത്തിരിക്കുന്നില്ല. ഉത്തരം വന്നാൽ ഇവിടെ കാണും.</div>';
  else if (hide) h += '<div class="nextp none">ആദ്യം നിങ്ങളുടെ ഉത്തരം അമർത്തുക. അതിനു ശേഷം അടുത്ത ആളുടെ ഉത്തരം കാണാം.</div>';
  else {
    var p = r.players[head] || {}, c = g.cars[head], x = E.questionFor(r, head, QS), q = x.q || { o: [] }, an = g.ans[head], appOk = +an.i === q.a, nm2 = E.nextMarks(r, head);
    var slot = +(g.qm['q' + c.q] || 0) + 1;
    h += '<div class="nextp" data-id="' + esc(head) + '"><div class="npwho"><i class="dot big" style="background:' + col(p.col) + '"></i><b class="anm">' + esc(p.name) + (head === S.me ? ' (ഞാൻ)' : '') + (p.bot ? ' 🤖' : '') + '</b>' + (p.ph ? '<span class="ph">📱 ' + esc(phTxt(p.ph)) + '</span>' : '') + '</div>' +
      '<div class="npq">' + (x.pit ? '🔧 റിപ്പയർ ചോദ്യം (പിറ്റ് സ്റ്റോപ്പ്)' : 'ചോദ്യം ' + (c.q + 1) + '/' + E.roundsOf(c)) + ' · ⭐ ഇതുവരെ ' + (c.mk || 0) + ' മാർക്ക്</div>' +
      '<div class="admq">' + esc(q.q) + '<br>ആപ്പിലെ ശരിയുത്തരം: <b>' + esc(q.o[q.a]) + '</b></div>' +
      '<div class="ainfo">അമർത്തിയത്: <b>' + esc(q.o[an.i]) + '</b> ' + (appOk ? '<span class="tag okt">ആപ്പിൽ ശരി</span>' : '<span class="tag badt">ആപ്പിൽ തെറ്റ്</span>') + '</div>' +
      '<div class="small npm">' + (x.pit ? 'റിപ്പയർ: ശരി കൊടുത്താൽ കാർ തിരികെ ട്രാക്കിൽ, മാർക്ക് ഇല്ല.' : 'ശരി കൊടുത്താൽ: ⭐ +' + nm2 + ' മാർക്ക് = +' + nm2 + ' ചുവട് (' + slotTxt(slot) + ', നൈട്രോ / ബാറ്ററി മാറ്റം രണ്ടിലും). തെറ്റ് = 0, പിറ്റ് സ്റ്റോപ്പ്.') + '</div>' +
      (S.solo ? '' : winBox(r, head, true)) +
      '<div class="abtn"><button class="btn" id="okBtn" data-act="mark" data-id="' + esc(head) + '" data-k="' + esc(x.key) + '" data-v="1"' + (S.solo ? '' : ' data-okdl="' + E.deadline(r, head) + '"') + (!S.solo && !isFinite(E.deadline(r, head)) ? ' disabled' : '') + '>✅ ശരി, മുന്നോട്ട്</button><button class="btn red" data-act="mark" data-id="' + esc(head) + '" data-k="' + esc(x.key) + '" data-v="2">❌ തെറ്റ്, പിറ്റ് സ്റ്റോപ്പ്</button></div></div>';
    if (qu.length > 1 && (S.solo || r.vq)) h += '<div class="waitlist"><p class="small">⏳ ഇതിനു ശേഷം ' + (qu.length - 1) + ' പേർ കൂടി കാത്തിരിക്കുന്നു. ഉത്തരം അമർത്തിയ ക്രമത്തിൽ ഓരോരുത്തരായി ഇവിടെ വരും; അവരുടെ സമയം അപ്പോൾ മാത്രം തുടങ്ങും.</p></div>';
    else if (qu.length > 1) h += '<div class="waitlist"><p class="small">ഇതിനു ശേഷം ' + (qu.length - 1) + ' പേർ കൂടി (ഉത്തരം അമർത്തിയ ക്രമത്തിൽ വരും). ഓരോരുത്തരുടെയും സമയം:</p>' + (S.solo ? '' : qu.slice(1).map(function (id) { return '<div class="wl"><span>' + esc(carName(r, id)) + '</span>' + winBox(r, id, false) + '</div>'; }).join('')) + '</div>';
  }
  if (!S.solo) h += doneList(r);
  if (isAdmPhone() && !S.solo) h += '<button class="btn sec" data-act="addqRace">➕ ചോദ്യം ചേർക്കുക (ഈ റേസ് മാറില്ല)</button>';
  h += '</div>' + marksTable(r, true);
  el.innerHTML = h;
}
function resText(x) {
  if (x.k === 'ok') return (x.n ? '🔥 നൈട്രോ ബൂസ്റ്റ്! ' : '✅ അഡ്മിൻ: ശരി! ') + '⭐ +' + x.d + ' മാർക്ക് = +' + x.d + ' ചുവട്' + (x.slot ? ' (ശരി കിട്ടിയവരിൽ ക്രമം ' + x.slot + ')' : '') + (x.lo ? ' (ബാറ്ററി കുറവ്: −1)' : '') + (x.nn ? ' · നൈട്രോയ്ക്ക് ബാറ്ററി പോരാ' : '') + (x.done ? ' · ✅ 30 ചോദ്യവും കഴിഞ്ഞു' : '');
  if (x.k === 'wrong' && x.late) return '⏱️ സമയം കഴിഞ്ഞു: അഡ്മിൻ സമയത്ത് ശരി തന്നില്ല (0 മാർക്ക്). കാർ പിറ്റ് സ്റ്റോപ്പിലേക്ക്';
  if (x.k === 'pitfail' && x.late) return '⏱️ റിപ്പയർ: സമയം കഴിഞ്ഞു. കാർ ഇനിയും പിറ്റിൽ, പുതിയ റിപ്പയർ ചോദ്യം';
  if (x.k === 'wrong') return '💥 അഡ്മിൻ: തെറ്റ് (0 മാർക്ക്). ബ്രേക്ക്ഡൗൺ. കാർ പിറ്റ് സ്റ്റോപ്പിലേക്ക്';
  if (x.k === 'fix') return '🔧 റിപ്പയർ ശരിയായി! ബാറ്ററി ചാർജ് ചെയ്തു, കാർ തിരികെ റേസിൽ (റിപ്പയറിന് മാർക്ക് ഇല്ല)';
  if (x.k === 'pitfail') return '🔧 റിപ്പയർ: അഡ്മിൻ തെറ്റ് തന്നു. കാർ ഇനിയും പിറ്റിൽ';
  if (x.k === 'na') return '⏸️ ഈ ചോദ്യത്തിന് ഉത്തരം ഇല്ല. കാർ ഈ തവണ നിന്നു';
  return '';
}
function shortRes(x) { return x.k === 'ok' ? (x.n ? '🔥 +' : '+') + x.d : x.k === 'wrong' ? '💥 തെറ്റ്' : x.k === 'na' ? '⏸️' : x.k === 'fix' ? '🔧 ശരിയായി' : '🔧 പിറ്റിൽ'; }
function cardTable(rows, admin) {
  return '<table class="tbl ctbl"><tr><th>സ്ഥാനം</th><th>പേര്</th><th>⭐ മാർക്ക്</th></tr>' + (rows.length ? rows.map(function (x) {
    return '<tr><td><b>' + (x.p <= 3 ? ['🥇', '🥈', '🥉'][x.p - 1] + ' ' : '') + x.p + '</b></td><td>' + esc(x.n) + (admin && x.ph ? '<br><small class="ph">📱 ' + esc(phTxt(x.ph)) + '</small>' : '') + '</td><td><b>' + (+x.m || 0) + '</b></td></tr>';
  }).join('') : '<tr><td colspan="3" class="mut">ആർക്കും സ്ഥാനം ഇല്ല.</td></tr>') + '</table>';
}
function renderResult() {
  var r = S.room, g = r.g, rank = g.rank || E.ranking(r), admin = E.isAdmin(r, S.me), card = g.card || [];
  $('#game').innerHTML = '';
  var pod = [1, 0, 2].map(function (k) {
    var row = card[k]; if (!row) return '<div class="pod p' + (k + 1) + ' empty"></div>';
    var id = g.order.filter(function (i) { return (g.cars[i].win === row.p && !S.solo) || (S.solo && carName(r, i) === row.n); })[0];
    return '<div class="pod p' + (k + 1) + '"><div class="pcar">' + carSvg(col(id ? carCol(r, id) : k), 70) + '</div><div class="pname">' + esc(row.n) + '</div><div class="pblock"><b>' + row.p + '</b><small>⭐ ' + row.m + '</small></div></div>';
  }).join('');
  var gt = gameTitle(g.set || r.set, g.gm || r.gm || 1);
  var h = '<div class="card center"><h2>🏆 കളി കഴിഞ്ഞു!</h2><div class="gtag">' + esc(gt) + '</div><div class="podium">' + pod + '</div></div>';
  h += '<div class="card scard"><h3>📋 സ്കോർ കാർഡ് · ' + esc(gt) + '</h3><p class="small">' + (S.solo ? 'സോളോ: മാർക്ക് അനുസരിച്ച് സ്ഥാനം.' : 'റൂം ' + esc(r.code) + ' · അഡ്മിൻ 🏆 അമർത്തിയ ക്രമത്തിൽ സ്ഥാനം.') + '</p>' + cardTable(card, admin && !S.solo) + '</div>';
  h += '<div class="card"><h3>മുഴുവൻ ഫലം</h3><table class="tbl"><tr><th>#</th><th>കാർ</th><th>⭐</th><th>ശരി</th><th>🔥</th><th>💥</th></tr>' + rank.map(function (id, i) {
    var c = g.cars[id];
    return '<tr' + (id === S.me ? ' class="me"' : '') + '><td>' + (c.win ? '🏆' + c.win : c.out ? '—' : i + 1) + '</td><td><i class="dot" style="background:' + col(carCol(r, id)) + '"></i>' + esc(carName(r, id)) + (c.out ? ' <small>(നീക്കി)</small>' : '') + '</td><td><b>' + (c.mk || 0) + '</b></td><td>' + c.ok + '</td><td>' + c.nit + '</td><td>' + c.brk + '</td></tr>';
  }).join('') + '</table></div>';
  if (!S.solo && isAdmPhone() && canClaim(r)) h += takeoverHtml();
  if (!S.solo && admin) {
    var sub = !isAdmPhone();
    h += g.cs ? '<div class="card ok">✅ സ്കോർ കാർഡ് സേവ് ചെയ്തു (തീയതി, സമയം, റൂം കോഡ്).<button class="btn sec sm" data-act="view" data-v="cards" style="margin-top:8px">📜 പഴയ സ്കോർ കാർഡുകൾ</button></div>' : S.cardErr ? '<div class="card warn">സ്കോർ കാർഡ് സേവ് ചെയ്യാൻ പറ്റിയില്ല: ' + esc(S.cardErr) + '<button class="btn sm" data-act="saveCard" style="margin-top:8px">വീണ്ടും ശ്രമിക്കുക</button></div>' : '<div class="card wait">സ്കോർ കാർഡ് സേവ് ചെയ്യുന്നു…</div>';
    if (sub) h += '<p class="small center">⭐ ഈ കളിയിലെ മാർക്ക് സൂപ്പർ അഡ്മിൻ (അൻവർ) ആപ്പ് തുറക്കുമ്പോൾ സ്റ്റാൻഡിംഗിൽ തനിയെ ചേരും.</p>';
    else if (g.sv) h += '<div class="card ok">✅ ഈ കളിയിലെ മാർക്ക് ഓരോ ഫോൺ നമ്പറിന്റെയും സ്റ്റാൻഡിംഗിൽ ചേർത്തു.<button class="btn sec sm" data-act="stand" style="margin-top:8px">🏆 സ്റ്റാൻഡിംഗ് കാണുക</button></div>';
    else if (S.standErr) h += '<div class="card warn">സ്റ്റാൻഡിംഗിൽ ചേർക്കാൻ പറ്റിയില്ല: ' + esc(S.standErr) + '<button class="btn sm" data-act="saveStand" style="margin-top:8px">വീണ്ടും ശ്രമിക്കുക</button></div>';
    else h += '<div class="card wait">സ്റ്റാൻഡിംഗിൽ ചേർക്കുന്നു…</div>';
  } else if (!S.solo && g.sv) h += '<p class="small center">ഈ കളിയിലെ മാർക്ക് സ്റ്റാൻഡിംഗിൽ ചേർത്തു.</p>';
  h += reviewHtml(r);
  var ng = E.nextGame(QS, g.set || r.set, g.gm || r.gm || 1);
  var nbtn = '<button class="btn gold" id="nextBtn" data-act="nextGame">▶ അടുത്ത കളി' + (ng ? ' (' + esc(gameTitle(g.set || r.set, ng)) + ')' : '') + '</button>' + (ng ? '' : '<p class="small center">ഈ സെറ്റിൽ ഇനി കളിക്കാൻ പറ്റുന്ന കളി ഇല്ല. ലോബിയിൽ വേറെ സെറ്റോ കളിയോ തിരഞ്ഞെടുക്കാം.</p>');
  if (S.solo) h += nbtn + '<button class="btn" data-act="solo">🔁 ഇതേ കളി വീണ്ടും (പുതിയ ചോദ്യ ക്രമം)</button>';
  else if (admin) h += nbtn + '<p class="small center">കളിക്കാരെല്ലാം ഇതേ റൂമിൽ തിരികെ വരും. കോഡ് വീണ്ടും അടിക്കേണ്ട. ലോബിയിൽ സെറ്റും കളിയും മാറ്റാം.</p>';
  else h += '<div class="card wait">അഡ്മിൻ അടുത്ത കളി തുടങ്ങാൻ കാത്തിരിക്കുക</div>';
  h += academyBtn();
  h += '<button class="btn sec" data-act="leave">ഹോമിലേക്ക്</button>';
  $('#result').innerHTML = h;
  if (!S.solo && admin && !g.cs && !S.cardErr) saveCard();
  if (!S.solo && admin && !g.sv && !S.standErr && isAdmPhone()) saveStanding();
}
// score card: saved automatically by the admin phone (admin-only path rallyCards/{PIN hash}/, date + time + room code)
function nextGameClick() {
  var r = S.room; if (!r || !r.g) return;
  var g = r.g;
  if (S.solo) { var nx = E.nextGame(QS, g.set || r.set, g.gm || r.gm || 1); S.homeSet = g.set || r.set; S.homeGm = nx || g.gm || r.gm || 1; LS.set('zrr_set', S.homeSet); LS.set('zrr_gm', S.homeGm); return startSolo(); }
  if (!E.isAdmin(r, S.me)) return;
  if (!g.cs || (!g.sv && isAdmPhone())) { if (!confirm('സ്കോർ കാർഡോ സ്റ്റാൻഡിംഗോ ഇതുവരെ സേവ് ആയിട്ടില്ല. എങ്കിലും അടുത്ത കളിയിലേക്ക് പോകണോ?')) return; }
  dispatch({ type: 'reset' });
}
function saveCard() {
  var r = S.room; if (!r || S.solo || !db || !isRoomAdmPhone() || r.status !== 'finished' || !r.g || r.g.cs || r.adm !== S.me) return;
  var id = r.code + '-' + (r.g.startAt || r.createdAt); if (S.cardBusy === id) return; S.cardBusy = id;
  var key = db.ref('rallyCards').push().key, u = {}, rows = (r.g.card || []).map(function (x) { var o = { p: x.p, n: x.n, m: x.m }; if (x.ph) o.ph = x.ph; return o; });
  var card = { t: TS(), code: r.code, set: String(r.g.set || r.set || ''), gm: +(r.g.gm || r.gm || 1), rows: rows };
  if (isAdmPhone()) { if (rows.length) u['rallyCards/' + admHash() + '/' + key] = card; }
  else if (rows.length) { // sub-admin: own card path + what the super admin needs to add this game to the standing later
    var sa = saSes(), st = [];
    r.g.order.forEach(function (id) { var c = r.g.cars[id], p = r.players[id] || {}; if (c && !c.out && E.validPh(c.ph)) st.push({ ph: c.ph, n: String(p.name || c.wn || '').slice(0, 20), m: c.mk || 0 }); });
    card.st = st; card.gk = r.code + '_' + (r.g.startAt || r.createdAt); card.lt = r.createdAt; card.by = sa.n || '';
    u['rallyCardsA/' + sa.ah + '/' + key] = card; u['rallySProof/c' + sa.ph] = sproof();
  }
  u[ROOMS + r.code + '/g/cs'] = key;
  db.ref().update(u).then(function () { if (rows.length) toast('📋 സ്കോർ കാർഡ് സേവ് ചെയ്തു', true); })
    .catch(function (e) { S.cardErr = /permission/i.test(e && e.message) ? 'Firebase നിയമം പുതുക്കിയിട്ടില്ല / PIN മാറി' : 'ഇന്റർനെറ്റ് പ്രശ്നം'; S.cardBusy = null; if (isSub()) saFail(e); render(); });
}
// super admin: games run by sub-admins go into the standing (once per game, guard key g/{CODE}_{startAt})
function syncSubStand() {
  if (!db || !isAdmPhone() || !S.rules42) return Promise.resolve(0);
  var AH = admHash(), sp = standPath(), n = 0;
  return db.ref('rallyAd/' + AH).once('value').then(function (s) {
    var ads = s.val() || {}, ahs = Object.keys(ads).map(function (ph) { return (ads[ph] || {}).ah; }).filter(Boolean);
    return Promise.all(ahs.map(function (ah) { return db.ref('rallyCardsA/' + ah).once('value').then(function (x) { return { ah: ah, c: x.val() || {} }; }).catch(function () { return { ah: ah, c: {} }; }); }));
  }).then(function (list) {
    var todo = []; list.forEach(function (x) { Object.keys(x.c).forEach(function (k) { var c = x.c[k]; if (c && !c.sd) todo.push({ ah: x.ah, k: k, c: c }); }); });
    if (!todo.length) return 0;
    return Promise.all([db.ref(sp + '/p').once('value'), db.ref(sp + '/g').once('value')]).then(function (res) {
      var cur = res[0].val() || {}, gs = res[1].val() || {}, u = {}, add = {};
      todo.sort(function (a, b) { return (a.c.t || 0) - (b.c.t || 0); }).forEach(function (x) {
        var c = x.c, gk = String(c.gk || ''); u['rallyCardsA/' + x.ah + '/' + x.k + '/sd'] = 1;
        if (!/^[A-Z0-9]{6}_\d+$/.test(gk) || gs[gk] || add[gk]) return; add[gk] = 1; n++;
        u[sp + '/g/' + gk] = { t: +c.lt || +c.t || 0, gm: +c.gm || 1 };
        (Array.isArray(c.st) ? c.st : Object.keys(c.st || {}).map(function (k) { return c.st[k]; })).forEach(function (y) {
          if (!y || !E.validPh(y.ph)) return; var o = cur[y.ph] || {};
          cur[y.ph] = { n: String(y.n || o.n || '').slice(0, 20), m: (+o.m || 0) + (+y.m || 0), c: (+o.c || 0) + 1, lc: String(c.code), lp: 'sub', lt: +c.lt || +c.t || 0 };
          u[sp + '/p/' + y.ph] = cur[y.ph];
        });
      });
      u['rallyProof/pin'] = proof(); u['rallyProof/cs'] = proof();
      return db.ref().update(u).then(function () { if (n) toast('⭐ അഡ്മിൻമാർ നടത്തിയ ' + n + ' കളി സ്റ്റാൻഡിംഗിൽ ചേർത്തു', true); return n; });
    });
  }).catch(function (e) { console.warn('syncSubStand', e && e.message); return 0; });
}
// ------------------------------------------------------------ cross-game standing (by phone number, admin only)
// Stored at rallyStand/{PIN hash}/ : only a phone that knows the admin PIN can read or write it, and the Firebase
// rules accept an addition only for a FINISHED room, exactly the marks that car earned, once per game.
function standPath() { return 'rallyStand/' + admHash(); }
function saveStanding(force) {
  var r = S.room; if (!r || S.solo || !db || !isAdmPhone() || r.status !== 'finished' || !r.g || r.g.sv || r.adm !== S.me) return;
  var g = r.g, gid = r.code + '-' + (g.startAt || r.createdAt); // one entry per GAME (a room can play several games)
  if (S.standBusy === gid && !force) return; S.standBusy = gid;
  var sp = standPath(), gk = r.code + '_' + (g.startAt || r.createdAt);
  Promise.all([db.ref(sp + '/p').once('value'), db.ref(sp + '/g/' + gk).once('value')]).then(function (res) {
    var cur = res[0].val() || {}, u = {}, n = 0;
    if (res[1].exists()) { u[ROOMS + r.code + '/g/sv'] = 1; return db.ref().update(u); } // this game was already added (never twice)
    u[sp + '/g/' + gk] = { t: r.createdAt, gm: +(g.gm || 1) };
    g.order.forEach(function (id) {
      var c = g.cars[id], p = r.players[id] || {}; if (!c || c.out || !E.validPh(c.ph)) return;
      var o = cur[c.ph] || {}; n++;
      u[sp + '/p/' + c.ph] = { n: String((p.name || c.wn || '')).slice(0, 20) || String(o.n || ''), m: (+o.m || 0) + (c.mk || 0), c: (+o.c || 0) + 1, lc: r.code, lp: id, lt: r.createdAt };
    });
    u['rallyProof/pin'] = proof(); // admin proof (the same one the PIN change uses): the strict once-per-room check is not enough for several games in one room
    u[ROOMS + r.code + '/g/sv'] = 1;
    return db.ref().update(u).then(function () { toast('⭐ ' + n + ' പേരുടെ മാർക്ക് സ്റ്റാൻഡിംഗിൽ ചേർത്തു', true); });
  }).catch(function (e) { S.standErr = /permission/i.test(e && e.message) ? 'Firebase നിയമം പുതുക്കിയിട്ടില്ല / PIN മാറി' : 'ഇന്റർനെറ്റ് പ്രശ്നം'; S.standBusy = null; render(); });
}
function openStanding() {
  if (!isAdmPhone()) { S.view = 'editor'; if (S.room) leave(); render(); return toast('സ്റ്റാൻഡിംഗ് കാണാൻ അഡ്മിൻ PIN വേണം'); }
  if (S.room) { if (S.room.status === 'racing' && !confirm('റൂം വിട്ട് സ്റ്റാൻഡിംഗ് കാണണോ?')) return; leave(); }
  S.view = 'stand'; S.stand = null; S.standLoadErr = ''; render();
  syncSubStand().then(function () { return db.ref(standPath() + '/p').once('value'); }).then(function (s) { S.stand = s.val() || {}; if (S.view === 'stand') render(); })
    .catch(function (e) { S.standLoadErr = /permission/i.test(e && e.message) ? 'Firebase നിയമം പുതുക്കിയിട്ടില്ല അല്ലെങ്കിൽ PIN മാറി' : 'ഇന്റർനെറ്റ് പ്രശ്നം'; if (S.view === 'stand') render(); });
  try { window.scrollTo(0, 0); } catch (e) {}
}
function renderStanding() {
  var h = '<div class="row edtop"><button class="btn sec sm" data-act="home">← ഹോം</button><h2>🏆 സ്റ്റാൻഡിംഗ്</h2></div>';
  h += '<div class="card"><p class="small">എല്ലാ റൂം കളികളിലെയും മാർക്ക്, ഫോൺ നമ്പർ അനുസരിച്ച് (ഇതേ നമ്പർ = ഇതേ ആൾ). ഓരോ കളി കഴിയുമ്പോഴും അഡ്മിൻ ഫോൺ തനിയെ ചേർക്കും (മറ്റ് അഡ്മിൻമാർ നടത്തിയ കളികൾ ഇവിടെ തുറക്കുമ്പോൾ ചേരും). സോളോ കളികൾ ഇതിൽ ഇല്ല. സൂപ്പർ അഡ്മിന് മാത്രം കാണാം.</p></div>';
  if (S.standLoadErr) h += '<div class="card warn">' + esc(S.standLoadErr) + '</div>';
  else if (!S.stand) h += '<div class="card wait">ലോഡ് ചെയ്യുന്നു…</div>';
  else {
    var list = Object.keys(S.stand).map(function (ph) { var x = S.stand[ph] || {}; return { ph: ph, n: x.n, m: +x.m || 0, c: +x.c || 0 }; }).sort(function (a, b) { return b.m - a.m || b.c - a.c || (a.ph < b.ph ? -1 : 1); });
    h += '<div class="card"><table class="tbl stbl"><tr><th>#</th><th>പേര് / ഫോൺ</th><th>⭐ ആകെ</th><th>കളി</th></tr>' + (list.length ? list.map(function (x, i) {
      return '<tr><td>' + (i + 1) + '</td><td>' + esc(x.n) + '<br><small class="ph">📱 ' + esc(phTxt(x.ph)) + '</small></td><td><b>' + x.m + '</b></td><td>' + x.c + '</td></tr>';
    }).join('') : '<tr><td colspan="4" class="mut">ഇതുവരെ ഒരു കളിയും കഴിഞ്ഞിട്ടില്ല.</td></tr>') + '</table></div>';
  }
  $('#editor').innerHTML = h;
}
function reviewHtml(r) {
  var g = r.g, list = (g.miss && g.miss[S.me]) || [];
  if (!g.cars[S.me]) return '';
  if (!list.length) return '<div class="card"><h3>📘 തെറ്റിയ ചോദ്യങ്ങൾ</h3><p class="mut">ഒരു ചോദ്യവും തെറ്റിയില്ല. അടിപൊളി! 👏</p></div>';
  return '<div class="card"><h3>📘 തെറ്റിയ ചോദ്യങ്ങൾ (' + list.length + ')</h3>' + list.map(function (m) {
    var q = E.qOf(QS, m.s + '|' + m.i, m.pm).q || { o: [] };
    return '<div class="rev"><div class="rq">' + (m.p ? '🔧 ' : '') + esc(q.q) + '</div><div class="ra bad">നിങ്ങൾ: ' + (m.c >= 0 ? esc(q.o[m.c]) : 'ഉത്തരം ഇല്ല') + '</div><div class="ra good">ശരിയുത്തരം: ' + esc(q.o[q.a]) + '</div></div>';
  }).join('') + '</div>';
}

// ------------------------------------------------------------ questions, question makers, approval, score cards (v4)
// Admin (PIN phone): makers + their PINs, set for each maker, approve / edit / delete, all questions.
// Maker (own phone + own PIN, not the admin PIN): adds questions only into the set the admin gave; they wait in
// rallyPend/ until the admin approves. An approved question takes one of the 30 slots of its set (rallySlot/).
function setCount(n) { return Object.keys((S.cq || {})[n] || {}).length; }
function customList() { // [{n, name, count, ok}] for sets 3, 4, ... that exist, plus the one new questions go to
  var raw = S.cq || {}, out = [], nx = E.nextCustomSet(raw);
  Object.keys(raw).map(Number).filter(function (n) { return n >= E.FIRST_CUSTOM; }).sort(function (a, b) { return a - b; }).forEach(function (n) {
    var c = Object.keys(raw[n] || {}).length; if (c) out.push({ n: n, name: E.optName(n), count: c, ok: E.setPlayable(QS, E.optName(n)) });
  });
  if (nx && !out.some(function (x) { return x.n === nx.n; })) out.push({ n: nx.n, name: nx.name, count: 0, ok: false });
  return out;
}
function customProgress(short) {
  return '<div class="prog">' + customList().map(function (x) {
    var pct = Math.min(100, Math.round(x.count / E.SET_SIZE * 100));
    return '<div class="pg"><div class="pgt"><span>' + esc(x.name) + '</span><b>' + Math.min(x.count, E.SET_SIZE) + '/' + E.SET_SIZE + (x.ok ? ' · ✓ ' + E.setGames(QS, x.name).filter(function (y) { return y.ok; }).length + '/' + E.GAMES + ' കളി തയ്യാർ' : ' · ഉടൻ വരുന്നു') + '</b></div><div class="pgb"><i style="width:' + pct + '%"></i></div></div>';
  }).join('') + (short ? '' : '<p class="small">OPTIONAL QUESTIONS 1, 2 മാറില്ല. ഒരു സെറ്റിൽ അംഗീകരിച്ച 30 ചോദ്യം മാത്രം (കൂടുതൽ പറ്റില്ല). 30 ചോദ്യം = 6 കളി, ഓരോ കളിയിലും 5 ചോദ്യം. 5 ചോദ്യം തികഞ്ഞ കളി കളിക്കാം.</p>') + '</div>';
}
function softRender() { // do not redraw under the user's finger while typing; redraw when the field is left
  var ae = document.activeElement;
  if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && ae.type !== 'radio' && ae.type !== 'checkbox' && $('#editor').contains(ae)) { S.needRender = true; return; }
  render();
}
document.addEventListener('focusout', function () { if (S.needRender) setTimeout(function () { var ae = document.activeElement; if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return; if (S.needRender) { S.needRender = false; render(); } }, 60); });
function pageTop(title, back) {
  return '<div class="row edtop"><button class="btn sec sm" data-act="view" data-v="' + (back || 'home') + '">← ' + (back === 'editor' ? 'അഡ്മിൻ' : 'ഹോം') + '</button><h2>' + title + '</h2></div>' +
    (S.rulesOld ? '<div class="card warn">പുതിയ Firebase rules (v4) ഇനിയും Publish ചെയ്തിട്ടില്ല. database.rules.json Firebase console-ൽ Publish ചെയ്താലേ ചോദ്യം ഉണ്ടാക്കുന്നവർ, അംഗീകാരം, സ്കോർ കാർഡ്, റൂം റേസ് എന്നിവ പ്രവർത്തിക്കൂ.</div>' : '') +
    (!db ? '<div class="card warn">ഇന്റർനെറ്റ് വേണം.</div>' : '');
}
function dropWon() { if (!S.won) return; var ses = LS.get('zrr_session'); if (ses) { ses.left = true; LS.set('zrr_session', ses); } S.won = null; if (S.ref && !S.room) disconnect(true); }
function goView(v) {
  if (v !== 'won') dropWon();
  if (['makers', 'approve', 'qs', 'admins'].indexOf(v) >= 0 && !isAdmPhone()) v = 'editor'; // super admin only
  if (v === 'cards' && !isRoomAdmPhone()) v = 'editor';
  if (v === 'maker' && !mkSes()) v = 'editor';
  if (v === 'stand') return openStanding();
  if (S.room) { if (S.room.status === 'racing' && !confirm('റൂം വിടണോ?')) return; leave(); }
  if (v === 'makers' || v === 'editor' || v === 'admins') { watchMakers(); watchAdmins(); }
  if (v === 'cards') { S.cardOpen = null; loadCards(); }
  if (v !== 'home') watchExtra();
  if (v !== S.edView || v === 'home') { edReset(v === 'maker' ? 'mk' : 'adm'); S.edView = v; }
  S.view = v; render(); try { window.scrollTo(0, 0); } catch (e) {}
}
function tile(v, ic, t, sub, badge) { return '<button class="tile" data-act="view" data-v="' + v + '"><span class="ti">' + ic + '</span><span class="tt"><b>' + t + '</b><small>' + esc(sub) + '</small></span>' + (badge ? '<i class="tb">' + badge + '</i>' : '') + '</button>'; }
function renderEditor() {
  var h = pageTop(isAdmPhone() ? '👑 സൂപ്പർ അഡ്മിൻ' : isSub() ? '🛡️ അഡ്മിൻ' : '📝 ലോഗിൻ', 'home');
  if (isSub()) { $('#editor').innerHTML = h + subMenuHtml(); watchSa(); return; }
  if (S.qErr) h += '<div class="card warn">Firebase നിയമം (rules) ഇനിയും പുതുക്കിയിട്ടില്ല. പുതിയ database.rules.json Firebase console-ൽ Publish ചെയ്യണം.</div>';
  if (!isAdmPhone()) {
    var m = mkSes();
    h += '<div class="card"><h3>📱 ഫോൺ + PIN ലോഗിൻ</h3><p class="small">🛡️ അഡ്മിൻമാരും ✍️ ചോദ്യം ഉണ്ടാക്കുന്നവരും: അൻവർ ചേർത്ത നിങ്ങളുടെ ഫോൺ നമ്പറും നിങ്ങളുടെ PIN-ഉം.</p>' + (m ? '<p>' + esc(m.n) + ' (📱 ' + esc(phTxt(m.ph)) + ') ആയി ലോഗിൻ ചെയ്തിരിക്കുന്നു.</p><button class="btn" data-act="view" data-v="maker">✍️ എന്റെ ചോദ്യങ്ങൾ</button>' :
      '<label class="lbl">മൊബൈൽ നമ്പർ</label><input id="mkPh" type="tel" inputmode="numeric" maxlength="14" autocomplete="tel-national" value="' + esc(LS.get('zrr_phone', '')) + '"><label class="lbl">നിങ്ങളുടെ PIN</label><input id="mkPin" type="password" inputmode="numeric" autocomplete="current-password"><button class="btn" data-act="mkLogin">ലോഗിൻ</button>') + '</div>';
    h += '<div class="card"><h3>👑 സൂപ്പർ അഡ്മിൻ (അൻവർ മാത്രം)</h3><p class="mut">ചോദ്യം അംഗീകരിക്കാനും അഡ്മിൻമാരെയും ചോദ്യം ഉണ്ടാക്കുന്നവരെയും ചേർക്കാനും സൂപ്പർ അഡ്മിൻ PIN വേണം.</p>' +
      '<label class="lbl">സൂപ്പർ അഡ്മിൻ PIN</label><input id="pinIn" type="password" autocomplete="current-password" placeholder="PIN"><button class="btn" data-act="admUnlock">തുറക്കുക</button></div>' +
      '<details class="card"><summary>ആദ്യമായി: അഡ്മിൻ PIN ഉണ്ടാക്കുക</summary><p class="small">ഒരിക്കൽ മാത്രം. കുറഞ്ഞത് 6 അക്കം / അക്ഷരം. PIN Firebase-ൽ സൂക്ഷിക്കില്ല (അതിന്റെ hash മാത്രം).</p>' +
      '<label class="lbl">പുതിയ PIN</label><input id="pinNew1" type="password" autocomplete="new-password"><label class="lbl">PIN വീണ്ടും</label><input id="pinNew2" type="password" autocomplete="new-password"><button class="btn gold" data-act="admCreate">PIN ഉണ്ടാക്കുക</button></details>';
    $('#editor').innerHTML = h; return;
  }
  watchMakers(); watchAdmins(); watchExtra(); maybeMigrate();
  var np = pendList().length, nmk = Object.keys(S.makers || {}).length, nad = Object.keys(S.admins || {}).length;
  h += '<div class="tiles">' + tile('approve', '⏳', 'അംഗീകരിക്കാനുള്ള ചോദ്യങ്ങൾ', S.pend ? (np ? np + ' ചോദ്യം കാത്തിരിക്കുന്നു' : 'ഇപ്പോൾ ഒന്നും ഇല്ല') : '…', np) +
    tile('admins', '🛡️', 'അഡ്മിൻമാർ', !S.rules42 ? 'പുതിയ Firebase rules വേണം' : S.admins ? nad + ' പേർ' : '…') +
    tile('makers', '👥', 'ചോദ്യം ഉണ്ടാക്കുന്നവർ', S.makers ? nmk + ' പേർ' : '…') +
    tile('qs', '📝', 'ചോദ്യങ്ങൾ / സെറ്റുകൾ', 'ചേർക്കുക, മാറ്റുക, മായ്ക്കുക') +
    tile('stand', '🏆', 'സ്റ്റാൻഡിംഗ്', 'എല്ലാ കളികളിലെയും മാർക്ക്') +
    tile('cards', '📜', 'പഴയ സ്കോർ കാർഡുകൾ', 'എല്ലാ അഡ്മിൻമാരുടെയും കളികൾ') + '</div>';
  if (!S.rules42 && !S.rulesOld) h += '<div class="card warn">പുതിയ Firebase rules (v4.2) ഇനിയും Publish ചെയ്തിട്ടില്ല. അത് ചെയ്ത് ആപ്പ് റീഫ്രഷ് ചെയ്താലേ «🛡️ അഡ്മിൻമാർ», ഒരു സമയം ഒരു ഉത്തരം (verify queue) എന്നിവ പ്രവർത്തിക്കൂ. ബാക്കി എല്ലാം ഇപ്പോഴത്തെ പോലെ പ്രവർത്തിക്കും.</div>';
  h += '<div class="card"><h3>സെറ്റുകൾ</h3>' + customProgress(true) + '</div>';
  h += '<details class="card" id="superPin"><summary><b>👑 സൂപ്പർ അഡ്മിൻ PIN മാറ്റുക</b></summary><p class="small">പുതിയ PIN ആർക്കും പറയരുത്. മാറ്റിയാൽ പഴയ PIN ഇനി ഒരു ഫോണിലും പ്രവർത്തിക്കില്ല (പഴയ PIN അറിയുന്ന ആൾ പുറത്താകും). ചോദ്യങ്ങൾ, അഡ്മിൻമാർ, ചോദ്യം ഉണ്ടാക്കുന്നവർ, സ്കോർ കാർഡുകൾ, സ്റ്റാൻഡിംഗ് എല്ലാം അതുപോലെ ഉണ്ടാകും. മാറ്റിയ ശേഷം «🛡️ അഡ്മിൻമാർ», «👥 ചോദ്യം ഉണ്ടാക്കുന്നവർ» ലിസ്റ്റ് നോക്കി അറിയാത്തവരെ ഒഴിവാക്കുക.</p>' +
    '<label class="lbl">പുതിയ PIN (കുറഞ്ഞത് 6)</label><input id="pinCh1" type="password" autocomplete="new-password"><label class="lbl">പുതിയ PIN വീണ്ടും</label><input id="pinCh2" type="password" autocomplete="new-password"><button class="btn gold" data-act="admChange">👑 PIN മാറ്റുക</button></details>' +
    '<details class="card"><summary><b>⚙️ ഈ ഫോൺ</b></summary><p class="small">ഈ ഫോണിൽ സൂപ്പർ അഡ്മിൻ തുറന്നിരിക്കുന്നു. നിങ്ങളുടെ മറ്റൊരു ഫോണിൽ അതേ PIN നൽകി തുറക്കാം.</p>' +
    '<button class="btn sec" data-act="admLock">🔒 ഈ ഫോണിൽ അഡ്മിൻ പൂട്ടുക</button></details>';
  $('#editor').innerHTML = h;
}
// questions list + add form (admin)
function renderQs() {
  if (!S.ed.o) edReset('adm');
  if (S.ed.skipKeep) S.ed.skipKeep = false; else if ($('#edQ')) edKeep();
  maybeMigrate();
  var nx = E.nextCustomSet(S.cq || {}), editing = !!S.ed.editId;
  var h = pageTop('📝 ചോദ്യങ്ങൾ', 'editor');
  h += '<div class="card"><h3>സെറ്റുകൾ</h3>' + customProgress(false) + '</div>';
  h += edFormHtml(editing, nx);
  var sets = customList().filter(function (x) { return x.count; });
  if (sets.length) {
    if (!sets.some(function (x) { return x.n === S.ed.set; })) S.ed.set = sets[sets.length - 1].n;
    var m = (S.cq || {})[S.ed.set] || {}, ids = Object.keys(m).sort();
    h += '<div class="card"><h3>അംഗീകരിച്ച ചോദ്യങ്ങൾ</h3><div class="row wrap">' + sets.map(function (x) { return '<button class="setbtn' + (x.n === S.ed.set ? ' sel' : '') + '" data-act="edSet" data-n="' + x.n + '">സെറ്റ് ' + x.n + ' (' + x.count + ')</button>'; }).join('') + '</div>' +
      ids.map(function (id, k) { var q = m[id] || {}, o = q.o || [];
        return '<div class="edq"><div class="edqh"><b>' + (k + 1) + '.</b> ' + (q.img ? '🖼️ ' : '') + esc(q.q) + '</div><div class="small">ശരി: ' + esc(o[q.a]) + ' · ' + (q.bn ? '✍️ ' + esc(q.bn) : '🛡️ അഡ്മിൻ') + '</div><div class="row"><button class="btn sec sm" data-act="edEdit" data-n="' + S.ed.set + '" data-id="' + esc(id) + '">✏️ മാറ്റുക</button><button class="btn sec sm" data-act="edDel" data-n="' + S.ed.set + '" data-id="' + esc(id) + '">🗑️ മായ്ക്കുക</button></div></div>';
      }).join('') + '</div>';
  }
  $('#editor').innerHTML = h;
}
function edReset(mode) { S.ed.skipKeep = true; S.ed.mode = mode || S.ed.mode || 'adm'; S.ed.kind = ''; S.ed.editId = null; S.ed.editN = 0; S.ed.hadImg = false; S.ed.img = null; S.ed.imgChanged = false; S.ed.a = -1; S.ed.q = ''; S.ed.o = ['', '', '', '']; S.ed.by = ''; S.ed.bn = ''; }
function edKeep() { // keep what is typed when the page re-renders
  var q = $('#edQ'); if (!q) return; S.ed.q = q.value; S.ed.o = [0, 1, 2, 3].map(function (k) { return ($('#edO' + k) || {}).value || ''; });
  var ch = document.querySelector('input[name=edA]:checked'); S.ed.a = ch ? +ch.value : -1;
}
function edFormHtml(editing, nx) {
  var mode = S.ed.mode || 'adm', title, dest = '', info = S.mkInfo || {};
  if (mode === 'mk') { title = editing ? '✏️ എന്റെ ചോദ്യം മാറ്റുക' : '➕ പുതിയ ചോദ്യം'; dest = editing ? (S.ed.kind === 'q' ? '<p class="small">ഇത് അംഗീകരിച്ച ചോദ്യമാണ്. മാറ്റി സേവ് ചെയ്താൽ വീണ്ടും അഡ്മിൻ അംഗീകരിക്കണം.</p>' : '') : '<p class="small">ഇത് പോകുന്നത്: <b>' + esc(E.optName(+info.s)) + '</b>. അഡ്മിൻ അംഗീകരിച്ചാലേ റേസിൽ വരൂ.</p>'; }
  else if (mode === 'pend') { title = '✏️ മാറ്റുക (✍️ ' + esc(S.ed.bn) + ')'; dest = '<p class="small">സേവ് ചെയ്ത ശേഷം «✅ അംഗീകരിക്കുക» അമർത്തുക.</p>'; }
  else { title = editing ? '✏️ ചോദ്യം മാറ്റുക (' + esc(E.optName(S.ed.editN)) + ')' : '➕ പുതിയ ചോദ്യം'; dest = editing ? '' : '<p class="small">ഇത് പോകുന്നത്: <b>' + esc(nx ? nx.name : '') + '</b> (' + ((nx ? nx.count : 0) + 1) + '/' + E.SET_SIZE + ')</p>'; }
  var h = '<div class="card edform"><h3>' + title + '</h3>' + dest +
    '<label class="lbl">ചിത്രം (വേണമെങ്കിൽ)</label><div class="warnimg">⚠️ മനുഷ്യർ, കുട്ടികൾ, മൃഗങ്ങൾ തുടങ്ങി ജീവനുള്ള ഒന്നിന്റെയും ചിത്രം ചേർക്കരുത്. കമ്പോണന്റ്, സർക്യൂട്ട്, ഉപകരണം, ഫോൺ ഭാഗങ്ങൾ മാത്രം.</div>' +
    '<input id="edFile" type="file" accept="image/*" hidden>';
  var curImg = S.ed.imgChanged ? S.ed.img : (editing && S.ed.hadImg ? imgSrc(S.ed.editId) || 'wait' : null);
  if (editing && S.ed.hadImg && !S.ed.imgChanged) loadImg(S.ed.editId);
  if (curImg) h += '<div class="edimg">' + (curImg === 'wait' ? imgHtml(S.ed.editId, 'qimg') : '<div class="qimg"><img id="edPrev" src="' + curImg + '" alt="ചോദ്യ ചിത്രം"></div>') + '<div class="row"><button class="btn sec sm" data-act="edPick">🖼️ ചിത്രം മാറ്റുക</button><button class="btn sec sm" data-act="edNoImg">ചിത്രം വേണ്ട</button></div></div>';
  else h += '<button class="btn sec" data-act="edPick">🖼️ ഫോണിൽ നിന്ന് ചിത്രം തിരഞ്ഞെടുക്കുക</button>';
  h += '<label class="lbl">ചോദ്യം</label><textarea id="edQ" maxlength="400" placeholder="ഉദാ: ഇത് ഏത് കമ്പോണന്റ് ആണ്?">' + esc(S.ed.q || '') + '</textarea>' +
    '<label class="lbl">4 ഉത്തരങ്ങൾ · ശരിയുത്തരത്തിന് ടിക്ക് ഇടുക</label>' + [0, 1, 2, 3].map(function (k) {
      return '<label class="edopt"><input type="radio" name="edA" value="' + k + '"' + (S.ed.a === k ? ' checked' : '') + '><span class="k">' + (k + 1) + '</span><input id="edO' + k + '" maxlength="150" placeholder="ഉത്തരം ' + (k + 1) + '" value="' + esc(S.ed.o[k] || '') + '"><em>ശരി</em></label>';
    }).join('') +
    '<button class="btn" data-act="edSave" id="edSaveBtn">' + (mode === 'mk' && !editing ? '📤 അഡ്മിന് അയക്കുക' : '💾 സേവ് ചെയ്യുക') + '</button>' + (editing ? '<button class="btn sec" data-act="edCancel">റദ്ദാക്കുക</button>' : '') + '</div>';
  return h;
}
// add a question during a race (admin): the same form in a sheet; the running race keeps its questions
function openRaceEditor() { if (!isAdmPhone()) return toast('അഡ്മിൻ PIN വേണം'); watchExtra(); edReset('adm'); S.sheet = 'addq'; renderSheet(); }
function closeSheet() { S.sheet = null; var sh = $('#sheet'); sh.hidden = true; sh.innerHTML = ''; edReset('adm'); }
function renderSheet() {
  if (S.sheet !== 'addq') return;
  if (S.ed.skipKeep) S.ed.skipKeep = false; else if ($('#edQ')) edKeep();
  var nx = E.nextCustomSet(S.cq || {}), sh = $('#sheet'), top = sh.firstChild ? sh.firstChild.scrollTop : 0;
  sh.innerHTML = '<div class="sheetin edsheet"><div class="row sheeth"><h3>➕ ചോദ്യം ചേർക്കുക</h3><button class="btn sec sm" data-act="sheetClose">✕ അടയ്ക്കുക</button></div>' +
    '<p class="small">റേസ് നടക്കുമ്പോഴും ചേർക്കാം. <b>ഇപ്പോഴത്തെ റേസിലെ ചോദ്യങ്ങൾ മാറില്ല</b>; പുതിയ ചോദ്യം അടുത്ത സെറ്റിലേക്ക് പോകും (30 തികഞ്ഞാലേ ആ സെറ്റ് കളിക്കാൻ പറ്റൂ).</p>' + customProgress(true) + edFormHtml(false, nx) + '</div>';
  sh.hidden = false; sh.firstChild.scrollTop = top;
}
function edRefresh() { if (S.sheet) renderSheet(); else render(); }
function edFields() {
  edKeep(); var e = S.ed, q = (e.q || '').replace(/\s+/g, ' ').trim(), o = e.o.map(function (x) { return String(x || '').replace(/\s+/g, ' ').trim(); });
  if (!q) { toast('ചോദ്യം എഴുതുക'); return null; }
  if (o.some(function (x) { return !x; })) { toast('4 ഉത്തരവും എഴുതുക'); return null; }
  if (!(e.a >= 0 && e.a <= 3)) { toast('ശരിയുത്തരത്തിന് ടിക്ക് ഇടുക'); return null; }
  return { q: q, o: o, a: e.a, hasImg: e.imgChanged ? !!e.img : !!e.hadImg };
}
function edBusy(on) { S.edBusy = on; var btn = $('#edSaveBtn'); if (btn) { btn.disabled = on; if (on) btn.textContent = 'സേവ് ചെയ്യുന്നു…'; } }
function edSave() {
  if (S.edBusy) return;
  if (S.ed.mode === 'mk') return mkSaveQ();
  if (S.ed.mode === 'pend') return pendSave();
  var f = edFields(); if (!f) return; var e = S.ed;
  if (!S.slots) return toast('ലോഡ് ചെയ്യുന്നു… ഒരു നിമിഷം കഴിഞ്ഞ് വീണ്ടും');
  var n, id, row = { q: f.q, o: f.o, a: f.a, t: TS(), img: f.hasImg ? null : null }, u = {};
  if (e.editId) {
    n = e.editN; id = e.editId; var old = ((S.cq || {})[n] || {})[id] || {};
    if (old.sl != null) row.sl = String(old.sl); if (old.by) { row.by = old.by; row.bn = old.bn || ''; }
  } else {
    var nx = E.nextCustomSet(S.cq || {}); if (!nx) return toast('സെറ്റ് ഇല്ല');
    n = nx.n; id = db.ref('rallyQ').push().key; var free = E.freeSlots(S.cq, S.slots, n);
    if (!free.length) return toast(E.optName(n) + ' നിറഞ്ഞു (30/30)');
    row.sl = free[0]; u['rallySlot/' + n + '/' + row.sl] = id;
  }
  row.img = f.hasImg ? id : null;
  u['rallyQ/' + n + '/' + id] = row; u['rallyProof/' + id] = proof();
  if (e.imgChanged) u['rallyImg/' + id] = e.img || null;
  edBusy(true);
  db.ref().update(u).then(function () {
    edBusy(false); if (e.imgChanged && e.img) S.img[id] = e.img; else if (e.imgChanged) delete S.img[id];
    var cnt = setCount(n);
    toast('സേവ് ചെയ്തു: ' + E.optName(n) + ' (' + cnt + '/' + E.SET_SIZE + ')' + (cnt >= E.SET_SIZE && !e.editId ? ' · സെറ്റ് തികഞ്ഞു, ഇനി അടുത്ത സെറ്റ്' : ''), true);
    S.ed.set = n; if (S.sheet) { closeSheet(); return; } edReset('adm'); render();
  }).catch(function (er) { edBusy(false); var b = $('#edSaveBtn'); if (b) b.textContent = '💾 സേവ് ചെയ്യുക'; if (!e.editId && /permission/i.test(er && er.message)) { reloadSlots(); return toast('ആ സ്ഥാനം ഇപ്പോൾ മറ്റൊരു ചോദ്യം എടുത്തു. വീണ്ടും സേവ് അമർത്തുക'); } admFail(er); });
}
function reloadSlots() { if (db) db.ref('rallySlot').once('value').then(function (s) { S.slots = s.val() || {}; }).catch(function () {}); }
function edEdit(n, id) {
  var q = ((S.cq || {})[n] || {})[id]; if (!q) return;
  edReset('adm'); S.ed.editId = id; S.ed.editN = n; S.ed.q = q.q; S.ed.o = [0, 1, 2, 3].map(function (k) { return (q.o || {})[k] || ''; }); S.ed.a = +q.a; S.ed.hadImg = !!q.img;
  S.panelKey = ''; render(); try { $('.edform').scrollIntoView(); } catch (e) {}
}
function edDel(n, id) {
  if (!confirm('ഈ ചോദ്യം മായ്ക്കണോ?')) return;
  var q = ((S.cq || {})[n] || {})[id] || {}, u = {}; u['rallyQ/' + n + '/' + id] = null; u['rallyImg/' + id] = null; u['rallyProof/' + id] = proof();
  if (q.sl != null) u['rallySlot/' + n + '/' + q.sl] = null;
  db.ref().update(u).then(function () { toast('മായ്ച്ചു', true); if (S.ed.editId === id) edReset('adm'); render(); }).catch(admFail);
}
// old questions (before v4) get a slot once, so a set can never go over 30. Nothing is deleted.
function maybeMigrate() {
  if (S.migrating || S.migFail || !db || !isAdmPhone() || !S.cq || !S.slots || S.rulesOld) return;
  var u = {}, del = {}, cnt = 0;
  Object.keys(S.cq).forEach(function (n) {
    if (!/^\d{1,3}$/.test(n) || +n < E.FIRST_CUSTOM) return;
    var m = S.cq[n] || {}, sl = S.slots[n] || {}, used = {};
    Object.keys(sl).forEach(function (k) { used[k] = 1; var id = sl[k]; if (!m[id] || String(m[id].sl) !== k) del['rallySlot/' + n + '/' + k] = null; }); // stale slot
    Object.keys(m).forEach(function (id) { if (m[id] && m[id].sl != null) used[String(m[id].sl)] = 1; });
    var free = []; for (var k = 0; k < E.SET_SIZE; k++) if (!used[String(k)]) free.push(String(k));
    Object.keys(m).sort().filter(function (id) { return m[id] && m[id].sl == null; }).forEach(function (id) {
      var k = free.shift(); if (k == null) return;
      u['rallyQ/' + n + '/' + id + '/sl'] = k; u['rallySlot/' + n + '/' + k] = id; u['rallyProof/' + id] = proof(); cnt++;
    });
  });
  if (!cnt && !Object.keys(del).length) return; // nothing to do (checked again whenever questions or slots change)
  S.migrating = true;
  (Object.keys(del).length ? db.ref().update(del) : Promise.resolve()).then(function () { return cnt ? db.ref().update(u) : null; })
    .then(function () { S.migrating = false; if (cnt) toast('പഴയ ' + cnt + ' ചോദ്യങ്ങൾക്ക് സെറ്റിൽ സ്ഥാനം കൊടുത്തു (ഒന്നും മായ്ച്ചില്ല)', true); })
    .catch(function (e) { S.migrating = false; S.migFail = true; console.warn('migrate', e && e.message); });
}
function watchExtra() {
  if (!db || S.extraOn || (!isAdmPhone() && !mkSes())) return; S.extraOn = true;
  db.ref('rallyPend').on('value', function (s) { S.pend = s.val() || {}; if (!S.room) softRender(); }, function (e) { S.extraOn = false; if (/permission/i.test(e && e.message)) { S.rulesOld = true; if (!S.room) render(); } });
  db.ref('rallySlot').on('value', function (s) { S.slots = s.val() || {}; if (!S.room) { maybeMigrate(); softRender(); } }, function () {});
}
function pendList() {
  var out = []; Object.keys(S.pend || {}).forEach(function (n) { var m = S.pend[n] || {}; Object.keys(m).forEach(function (id) { if (m[id]) out.push({ n: +n, id: id, q: m[id] }); }); });
  return out.sort(function (a, b) { return (+a.q.t || 0) - (+b.q.t || 0) || (a.id < b.id ? -1 : 1); });
}
function optArr(o) { return [0, 1, 2, 3].map(function (k) { return String((o || {})[k] == null ? '' : o[k]); }); }
function qView(q) { var o = optArr(q.o); return imgHtml(q.img) + '<div class="qtext">' + esc(q.q) + '</div><ol class="olist">' + o.map(function (x, k) { return '<li' + (k === +q.a ? ' class="good"' : '') + '>' + (k === +q.a ? '✅ ' : '') + esc(x) + '</li>'; }).join('') + '</ol>'; }

// ---- admin: approval list
function renderApprove() {
  if (S.ed.mode === 'pend' && S.ed.editId) { if (S.ed.skipKeep) S.ed.skipKeep = false; else if ($('#edQ')) edKeep(); }
  var h = pageTop('⏳ അംഗീകരിക്കാൻ', 'editor'), list = pendList();
  h += '<p class="small">ചോദ്യം ഉണ്ടാക്കുന്നവർ അയച്ചവ. «✅ അംഗീകരിക്കുക» അമർത്തിയാലേ സെറ്റിൽ ചേരൂ, റേസിൽ വരൂ. ഒരു സെറ്റിൽ 30 മാത്രം.</p>';
  if (S.ed.mode === 'pend' && S.ed.editId) h += edFormHtml(true);
  if (!S.pend) h += '<div class="card wait">ലോഡ് ചെയ്യുന്നു…</div>';
  else if (!list.length) h += '<div class="card"><p class="mut">ഇപ്പോൾ ഒന്നും കാത്തിരിക്കുന്നില്ല.</p></div>';
  h += list.map(function (x) {
    var q = x.q, c = setCount(x.n), full = !E.freeSlots(S.cq, S.slots, x.n).length;
    return '<div class="card pq"><div class="pqh"><span class="tag gold">സെറ്റ് ' + x.n + ' · ' + Math.min(c, E.SET_SIZE) + '/' + E.SET_SIZE + '</span> ✍️ <b>' + esc(q.bn) + '</b> <small class="ph">📱 ' + esc(phTxt(q.by)) + '</small></div>' + qView(q) +
      '<div class="row abtn"><button class="btn" data-act="apOk" data-n="' + x.n + '" data-id="' + esc(x.id) + '"' + (full ? ' disabled' : '') + '>✅ അംഗീകരിക്കുക</button></div><div class="row"><button class="btn sec sm" data-act="apEdit" data-n="' + x.n + '" data-id="' + esc(x.id) + '">✏️ മാറ്റുക</button><button class="btn sec sm" data-act="apDel" data-n="' + x.n + '" data-id="' + esc(x.id) + '">🗑️ മായ്ക്കുക</button></div>' +
      (full ? '<p class="small warnt">സെറ്റ് ' + x.n + ' നിറഞ്ഞു (30/30). ഇനി ഈ സെറ്റിൽ അംഗീകരിക്കാൻ പറ്റില്ല.</p>' : '') + '</div>';
  }).join('');
  $('#editor').innerHTML = h;
}
function apOk(n, id, again) {
  var q = ((S.pend || {})[n] || {})[id]; if (!q) return;
  if (!S.slots) return toast('ലോഡ് ചെയ്യുന്നു…');
  var free = E.freeSlots(S.cq, S.slots, n); if (!free.length) return toast('സെറ്റ് ' + n + ' നിറഞ്ഞു (30/30)');
  var sl = free[0], u = {};
  u['rallyQ/' + n + '/' + id] = { q: q.q, o: optArr(q.o), a: +q.a, t: TS(), by: q.by, bn: q.bn, sl: sl, img: q.img ? id : null };
  u['rallySlot/' + n + '/' + sl] = id; u['rallyPend/' + n + '/' + id] = null; u['rallyProof/' + id] = proof();
  db.ref().update(u).then(function () { toast('✅ അംഗീകരിച്ചു: സെറ്റ് ' + n + ' (' + setCount(n) + '/' + E.SET_SIZE + ')', true); })
    .catch(function (e) {
      if (!again && /permission/i.test(e && e.message)) return db.ref('rallySlot').once('value').then(function (s) { S.slots = s.val() || {}; apOk(n, id, true); }); // the slot was taken a moment ago: next free one
      admFail(e);
    });
}
function apEdit(n, id) {
  var q = ((S.pend || {})[n] || {})[id]; if (!q) return;
  edReset('pend'); S.ed.editId = id; S.ed.editN = n; S.ed.q = q.q; S.ed.o = optArr(q.o); S.ed.a = +q.a; S.ed.hadImg = !!q.img; S.ed.by = q.by; S.ed.bn = q.bn;
  render(); try { $('.edform').scrollIntoView(); } catch (e) {}
}
function apDel(n, id) {
  var q = ((S.pend || {})[n] || {})[id]; if (!q || !confirm('ഈ ചോദ്യം മായ്ക്കണോ? (✍️ ' + (q.bn || '') + ')')) return;
  var u = {}; u['rallyPend/' + n + '/' + id] = null; u['rallyImg/' + id] = null; u['rallyProof/' + id] = proof();
  db.ref().update(u).then(function () { toast('മായ്ച്ചു', true); if (S.ed.editId === id) edReset('pend'); render(); }).catch(admFail);
}
function pendSave() {
  var f = edFields(); if (!f) return; var e = S.ed, n = e.editN, id = e.editId, u = {};
  u['rallyPend/' + n + '/' + id] = { q: f.q, o: f.o, a: f.a, t: TS(), by: e.by, bn: e.bn, img: f.hasImg ? id : null };
  if (e.imgChanged) u['rallyImg/' + id] = e.img || null;
  u['rallyProof/' + id] = proof(); edBusy(true);
  db.ref().update(u).then(function () { edBusy(false); if (e.imgChanged && e.img) S.img[id] = e.img; toast('സേവ് ചെയ്തു. ഇനി «✅ അംഗീകരിക്കുക»', true); edReset('pend'); render(); })
    .catch(function (er) { edBusy(false); admFail(er); });
}

// ---- admin: question makers (name, phone, own PIN, set)
function genPin() { var a = new Uint32Array(1); crypto.getRandomValues(a); return String(100000 + a[0] % 900000); }
function mkHash(ph, pin) { return sha('zrr-maker-v4|' + ph + '|' + String(pin)); }
function watchMakers() {
  if (!db || !isAdmPhone() || S.mkRef) return;
  S.mkRef = db.ref('rallyMk/' + admHash());
  S.mkRef.on('value', function (s) { S.makers = s.val() || {}; if (!S.room) softRender(); }, function (e) { S.mkRef = null; S.makers = null; if (/permission/i.test(e && e.message)) S.rulesOld = true; if (!S.room) render(); });
}
function stopMakers() { if (S.mkRef) S.mkRef.off(); S.mkRef = null; S.makers = null; }
function mkCounts(ph) {
  var p = 0, a = 0;
  Object.keys(S.pend || {}).forEach(function (n) { var m = S.pend[n] || {}; Object.keys(m).forEach(function (id) { if (m[id] && m[id].by === ph) p++; }); });
  Object.keys(S.cq || {}).forEach(function (n) { var m = S.cq[n] || {}; Object.keys(m).forEach(function (id) { if (m[id] && m[id].by === ph) a++; }); });
  return { p: p, a: a };
}
function setOptions(sel) {
  var hi = E.FIRST_CUSTOM; Object.keys(S.cq || {}).concat(Object.keys(S.pend || {})).forEach(function (n) { if (/^\d{1,3}$/.test(n)) hi = Math.max(hi, +n); });
  Object.keys(S.makers || {}).forEach(function (ph) { var s = +(S.makers[ph] || {}).s; if (s) hi = Math.max(hi, s); });
  var h = ''; for (var n = E.FIRST_CUSTOM; n <= hi + 1; n++) { var c = setCount(n); h += '<option value="' + n + '"' + (String(n) === String(sel) ? ' selected' : '') + '>സെറ്റ് ' + n + ' (' + Math.min(c, E.SET_SIZE) + '/' + E.SET_SIZE + (c >= E.SET_SIZE ? ' · നിറഞ്ഞു' : '') + ')</option>'; }
  return h + '<option value="">സെറ്റ് ഇല്ല (ചേർക്കാൻ പറ്റില്ല)</option>';
}
function renderMakers() {
  watchAdmins();
  var keep = {}; ['mkN', 'mkP', 'mkK'].forEach(function (k) { var el = $('#' + k); if (el) keep[k] = el.value; });
  if (!S.newPin) S.newPin = genPin(); S.mkSel = S.mkSel || {};
  var h = pageTop('👥 ചോദ്യം ഉണ്ടാക്കുന്നവർ', 'editor');
  if (S.pinShow) {
    var ps = S.pinShow, msg = 'Zaman Repair Rally: ചോദ്യം ഉണ്ടാക്കാൻ ' + baseUrl() + ' തുറന്ന് «📝 ചോദ്യം ചേർക്കുക / ലോഗിൻ» അമർത്തുക. ഫോൺ: ' + ps.ph + ' · PIN: ' + ps.pin;
    h += '<div class="card pinshow"><b>✅ ' + esc(ps.n) + ' (📱 ' + esc(phTxt(ps.ph)) + ')</b><div class="pinline">PIN: <span class="bigpin">' + esc(ps.pin) + '</span></div><p class="small">ഈ PIN ഇപ്പോൾ മാത്രം കാണും. ' + esc(ps.n) + '-ന് പറഞ്ഞുകൊടുക്കുക / അയക്കുക. മറന്നാൽ «🔑 പുതിയ PIN».</p>' +
      '<div class="row"><a class="btn sec sm" target="_blank" rel="noopener" href="https://wa.me/91' + esc(ps.ph) + '?text=' + encodeURIComponent(msg) + '">WhatsApp-ൽ അയക്കുക</a><button class="btn sec sm" data-act="pinHide">ശരി, മറയ്ക്കുക</button></div></div>';
  }
  var list = Object.keys(S.makers || {}).sort(function (a, b) { return String((S.makers[a] || {}).n).localeCompare(String((S.makers[b] || {}).n)); });
  h += '<div class="card"><h3>👥 ആളുകൾ (' + list.length + ')</h3>' + (!S.makers ? '<p class="mut">ലോഡ് ചെയ്യുന്നു…</p>' : !list.length ? '<p class="mut">ഇതുവരെ ആരെയും ചേർത്തിട്ടില്ല. താഴെ ചേർക്കുക.</p>' : list.map(function (ph) {
    var m = S.makers[ph] || {}, c = mkCounts(ph), isAd = !!(S.admins || {})[ph];
    return '<div class="mkrow"><label class="mkl"><input type="checkbox" class="mksel" value="' + esc(ph) + '"' + (S.mkSel[ph] ? ' checked' : '') + '><span class="mkn"><b>' + (isAd ? '🛡️ ' : '') + esc(m.n) + '</b><small>📱 ' + esc(phTxt(ph)) + ' · ⏳ ' + c.p + ' · ✅ ' + c.a + '</small></span><span class="tag' + (m.s ? ' gold' : '') + '">' + (m.s ? 'സെറ്റ് ' + esc(m.s) : 'സെറ്റ് ഇല്ല') + '</span></label>' +
      (isAd ? '<p class="small">🛡️ അഡ്മിൻ: PIN മാറ്റാനും ഒഴിവാക്കാനും «🛡️ അഡ്മിൻമാർ» സ്ക്രീൻ.</p></div>' : '<div class="row mkact"><button class="btn sec sm" data-act="mkPin" data-ph="' + esc(ph) + '">🔑 പുതിയ PIN</button><button class="btn sec sm" data-act="mkDel" data-ph="' + esc(ph) + '">🗑️ നീക്കുക</button></div></div>');
  }).join('')) + '</div>';
  if (list.length) h += '<div class="card"><h3>🔢 സെറ്റ് കൊടുക്കുക</h3><p class="small">മുകളിൽ ആളുകളെ ടിക്ക് ചെയ്യുക, സെറ്റ് തിരഞ്ഞെടുക്കുക. അവർക്ക് ആ സെറ്റിൽ മാത്രം ചോദ്യം ചേർക്കാം.</p><select id="mkSet">' + setOptions(S.mkSetSel || (E.nextCustomSet(S.cq || {}) || {}).n) + '</select><button class="btn gold" data-act="mkAssign">✓ ടിക്ക് ചെയ്തവർക്ക് സെറ്റ് കൊടുക്കുക</button></div>';
  h += '<div class="card"><h3>➕ പുതിയ ആളെ ചേർക്കുക</h3><label class="lbl">പേര്</label><input id="mkN" maxlength="20" placeholder="ഉദാ: റമീസ്"><label class="lbl">മൊബൈൽ നമ്പർ (10 അക്കം)</label><input id="mkP" type="tel" inputmode="numeric" maxlength="14" placeholder="ഉദാ: 98xxxxxxxx">' +
    '<label class="lbl">ഈ ആളുടെ PIN (അഡ്മിൻ PIN അല്ല)</label><input id="mkK" inputmode="numeric" maxlength="12" value="' + esc(S.newPin) + '"><p class="small">6 അക്കം. വേണമെങ്കിൽ മാറ്റാം. ചേർത്ത ശേഷം ഒരിക്കൽ മാത്രം കാണും.</p><button class="btn" data-act="mkAdd">ചേർക്കുക</button></div>';
  $('#editor').innerHTML = h;
  Object.keys(keep).forEach(function (k) { var el = $('#' + k); if (el && keep[k] !== undefined && !S.mkClear) el.value = keep[k]; });
  S.mkClear = false;
}
function mkWrite(ph, n, pin, s, old) {
  return mkHash(ph, pin).then(function (mh) {
    var u = {}; u['rallyMk/' + admHash() + '/' + ph] = { n: n, mh: mh, s: s || '', t: TS() }; u['rallyMkI/' + mh] = { ph: ph, n: n, s: s || '' };
    if (old && old.mh && old.mh !== mh) u['rallyMkI/' + old.mh] = null;
    u['rallyProof/mk'] = proof(); return db.ref().update(u);
  });
}
function mkAdd() {
  var n = (($('#mkN') || {}).value || '').replace(/\s+/g, ' ').trim().slice(0, 20), ph = E.cleanPh(($('#mkP') || {}).value), pin = (($('#mkK') || {}).value || '').trim();
  if (!n) return toast('പേര് എഴുതുക'); if (!E.validPh(ph)) return toast('10 അക്ക മൊബൈൽ നമ്പർ നൽകുക'); if (pin.length < 6) return toast('PIN കുറഞ്ഞത് 6 അക്കം');
  var old = (S.makers || {})[ph]; if (old && !confirm('ഈ നമ്പർ നേരത്തെ ഉണ്ട് (' + old.n + '). പേരും PIN-ഉം മാറ്റണോ?')) return;
  mkWrite(ph, n, pin, old ? old.s : '', old).then(function () { S.pinShow = { n: n, ph: ph, pin: pin }; S.newPin = genPin(); S.mkClear = true; toast('✅ ' + n + ' ചേർത്തു', true); render(); try { window.scrollTo(0, 0); } catch (e) {} }).catch(admFail);
}
function mkNewPin(ph) {
  var m = (S.makers || {})[ph]; if (!m || !confirm(m.n + '-ന് പുതിയ PIN കൊടുക്കണോ? പഴയ PIN ഇനി പ്രവർത്തിക്കില്ല.')) return;
  var pin = genPin();
  mkWrite(ph, m.n, pin, m.s, m).then(function () { S.pinShow = { n: m.n, ph: ph, pin: pin }; toast('🔑 പുതിയ PIN ഉണ്ടാക്കി', true); render(); try { window.scrollTo(0, 0); } catch (e) {} }).catch(admFail);
}
function mkRemove(ph) {
  var m = (S.makers || {})[ph]; if (!m || !confirm(m.n + '-നെ നീക്കണോ? ഇനി ലോഗിൻ ചെയ്യാൻ പറ്റില്ല. ചേർത്ത ചോദ്യങ്ങൾ മായില്ല.')) return;
  var u = {}; u['rallyMk/' + admHash() + '/' + ph] = null; if (m.mh) u['rallyMkI/' + m.mh] = null; u['rallyProof/mk'] = proof();
  db.ref().update(u).then(function () { delete S.mkSel[ph]; if (S.pinShow && S.pinShow.ph === ph) S.pinShow = null; toast('നീക്കി', true); }).catch(admFail);
}
function mkAssign() {
  var s = ($('#mkSet') || {}).value || '', sel = Object.keys(S.mkSel || {}).filter(function (ph) { return S.mkSel[ph] && (S.makers || {})[ph]; });
  if (!sel.length) return toast('ആദ്യം ആളുകളെ ടിക്ക് ചെയ്യുക');
  var u = {}; sel.forEach(function (ph) { var m = S.makers[ph]; u['rallyMk/' + admHash() + '/' + ph + '/s'] = s; if (m.mh) u['rallyMkI/' + m.mh + '/s'] = s; });
  u['rallyProof/mk'] = proof(); S.mkSetSel = s;
  db.ref().update(u).then(function () { toast(sel.length + ' പേർക്ക് ' + (s ? 'സെറ്റ് ' + s : 'സെറ്റ് ഇല്ല'), true); S.mkSel = {}; render(); }).catch(admFail);
}

// ---- 🛡️ sub-admins (super admin only): name + phone + own PIN (shown once), 🔑 new PIN, ❌ remove
function watchAdmins() {
  if (!db || !isAdmPhone() || S.adRef || !S.rules42) return;
  S.adRef = db.ref('rallyAd/' + admHash());
  S.adRef.on('value', function (s) { S.admins = s.val() || {}; if (!S.room) softRender(); }, function () { S.adRef = null; S.admins = null; if (!S.room) render(); });
}
function stopAdmins() { if (S.adRef) S.adRef.off(); S.adRef = null; S.admins = null; }
function subMenuHtml() {
  var a = saSes() || {}, m = mkSes();
  return '<div class="card mkme"><div><b>🛡️ ' + esc(a.n) + '</b> · 📱 ' + esc(phTxt(a.ph)) + '</div><p class="small">നിങ്ങൾക്ക് ചെയ്യാവുന്നത്: റൂം ഉണ്ടാക്കാം, റേസ് തുടങ്ങാം, ഉത്തരങ്ങൾക്ക് ✅ ശരി / ❌ തെറ്റ്, 🏆 വിജയി, ▶ അടുത്ത കളി. നിങ്ങൾ നടത്തിയ കളികളുടെ സ്കോർ കാർഡ് കാണാം. അൻവർ തന്ന സെറ്റിൽ ചോദ്യം ഉണ്ടാക്കാം; അൻവർ അംഗീകരിച്ചാലേ അത് റേസിൽ വരൂ.</p></div>' +
    '<div class="tiles">' + (m ? tile('maker', '✍️', 'എന്റെ ചോദ്യങ്ങൾ', 'അൻവർ തന്ന സെറ്റിൽ മാത്രം') : '') + tile('cards', '📜', 'ഞാൻ നടത്തിയ കളികൾ', 'സ്കോർ കാർഡുകൾ') + '</div>' +
    '<button class="btn" data-act="home">🏁 റൂം ഉണ്ടാക്കാൻ ഹോമിലേക്ക്</button><button class="btn sec" data-act="saLogout">ലോഗ്ഔട്ട്</button>';
}
function renderAdmins() {
  var keep = {}; ['adN', 'adP', 'adK'].forEach(function (k) { var el = $('#' + k); if (el) keep[k] = el.value; });
  if (!S.adNewPin) S.adNewPin = genPin();
  var h = pageTop('🛡️ അഡ്മിൻമാർ', 'editor');
  if (!S.rules42) { $('#editor').innerHTML = h + '<div class="card warn">ആദ്യം പുതിയ Firebase rules (v4.2) Firebase console-ൽ paste ചെയ്ത് Publish ചെയ്യുക. അതിനു ശേഷം ഈ ആപ്പ് റീഫ്രഷ് ചെയ്യുക. അപ്പോൾ ഇവിടെ അഡ്മിൻമാരെ ചേർക്കാം.</div>'; return; }
  if (S.adPinShow) {
    var ps = S.adPinShow, msg = 'Zaman Repair Rally അഡ്മിൻ: ' + baseUrl() + ' തുറന്ന് «📝 ചോദ്യം ചേർക്കുക / ലോഗിൻ» → «📱 ഫോൺ + PIN ലോഗിൻ». ഫോൺ: ' + ps.ph + ' · PIN: ' + ps.pin + ' (ആർക്കും പറയരുത്)';
    h += '<div class="card pinshow"><b>✅ 🛡️ ' + esc(ps.n) + ' (📱 ' + esc(phTxt(ps.ph)) + ')</b><div class="pinline">PIN: <span class="bigpin">' + esc(ps.pin) + '</span></div><p class="small">ഈ PIN ഇപ്പോൾ ഒരിക്കൽ മാത്രം കാണും. ' + esc(ps.n) + '-ന് മാത്രം അയക്കുക. മറന്നാൽ «🔑 പുതിയ PIN».</p>' +
      '<div class="row"><a class="btn sec sm" target="_blank" rel="noopener" href="https://wa.me/91' + esc(ps.ph) + '?text=' + encodeURIComponent(msg) + '">WhatsApp-ൽ അയക്കുക</a><button class="btn sec sm" data-act="adPinHide">ശരി, മറയ്ക്കുക</button></div></div>';
  }
  var ads = S.admins || {}, list = Object.keys(ads).sort(function (a, b) { return String((ads[a] || {}).n).localeCompare(String((ads[b] || {}).n)); });
  h += '<div class="card"><h3>🛡️ അഡ്മിൻമാർ (' + list.length + ')</h3><p class="small">👑 സൂപ്പർ അഡ്മിൻ: അൻവർ മാത്രം. ഇവർക്ക് റൂം നടത്താം, ശരി / തെറ്റ്, 🏆, അടുത്ത കളി, അവർ നടത്തിയ കളികളുടെ സ്കോർ കാർഡ്. ചോദ്യം അംഗീകരിക്കാനോ ആളെ ചേർക്കാനോ സെറ്റ് കൊടുക്കാനോ പറ്റില്ല.</p>' +
    (!S.admins ? '<p class="mut">ലോഡ് ചെയ്യുന്നു…</p>' : !list.length ? '<p class="mut">ഇതുവരെ ആരെയും ചേർത്തിട്ടില്ല. താഴെ ചേർക്കുക.</p>' : list.map(function (ph) {
      var a = ads[ph] || {}, mk = (S.makers || {})[ph];
      return '<div class="mkrow adrow"><div class="mkn"><b>🛡️ ' + esc(a.n) + '</b><small>📱 ' + esc(phTxt(ph)) + ' · ചോദ്യം: ' + (mk && mk.s ? 'സെറ്റ് ' + esc(mk.s) : 'സെറ്റ് ഇല്ല') + '</small></div>' +
        '<div class="row mkact"><button class="btn sec sm" data-act="adPin" data-ph="' + esc(ph) + '">🔑 പുതിയ PIN</button><button class="btn red sm" data-act="adDel" data-ph="' + esc(ph) + '">❌ ഒഴിവാക്കുക</button></div></div>';
    }).join('')) + '<p class="small">ചോദ്യം ഉണ്ടാക്കാനുള്ള സെറ്റ് «👥 ചോദ്യം ഉണ്ടാക്കുന്നവർ» സ്ക്രീനിൽ കൊടുക്കുക (🛡️ അടയാളം ഉള്ളവർ).</p></div>';
  h += '<div class="card"><h3>➕ പുതിയ അഡ്മിനെ ചേർക്കുക</h3><label class="lbl">പേര്</label><input id="adN" maxlength="20" placeholder="ഉദാ: ഫൈസൽ"><label class="lbl">മൊബൈൽ നമ്പർ (10 അക്കം)</label><input id="adP" type="tel" inputmode="numeric" maxlength="14" placeholder="ഉദാ: 98xxxxxxxx">' +
    '<label class="lbl">ഈ അഡ്മിന്റെ PIN (സൂപ്പർ അഡ്മിൻ PIN അല്ല)</label><input id="adK" inputmode="numeric" maxlength="12" value="' + esc(S.adNewPin) + '"><p class="small">6 അക്കം. ചേർത്ത ശേഷം ഒരിക്കൽ മാത്രം കാണും. Firebase-ൽ hash മാത്രം.</p><button class="btn" data-act="adAdd">🛡️ അഡ്മിനായി ചേർക്കുക</button></div>';
  $('#editor').innerHTML = h;
  Object.keys(keep).forEach(function (k) { var el = $('#' + k); if (el && keep[k] !== undefined && !S.adClear) el.value = keep[k]; });
  S.adClear = false;
}
// one update: admin list + login index + the same phone/PIN as question maker (+ cards moved to the new PIN path)
function adWrite(ph, n, pin, old) {
  var AH = admHash(), mk = (S.makers || {})[ph];
  return Promise.all([saHash(ph, pin), mkHash(ph, pin), old && old.ah ? db.ref('rallyCardsA/' + old.ah).once('value') : Promise.resolve(null)]).then(function (res) {
    var ah = res[0], mh = res[1], cards = (res[2] && res[2].val()) || {}, u = {}, set = (mk && mk.s) || '';
    u['rallyAd/' + AH + '/' + ph] = { n: n, ah: ah, t: TS() }; u['rallyAdI/' + ah] = { ph: ph, n: n };
    if (old && old.ah && old.ah !== ah) { u['rallyAdI/' + old.ah] = null; Object.keys(cards).forEach(function (k) { u['rallyCardsA/' + old.ah + '/' + k] = null; u['rallyCardsA/' + ah + '/' + k] = cards[k]; }); }
    u['rallyMk/' + AH + '/' + ph] = { n: n, mh: mh, s: set, t: TS() }; u['rallyMkI/' + mh] = { ph: ph, n: n, s: set };
    if (mk && mk.mh && mk.mh !== mh) u['rallyMkI/' + mk.mh] = null;
    u['rallyProof/ad'] = proof(); u['rallyProof/mk'] = proof(); u['rallyProof/cs'] = proof();
    return db.ref().update(u);
  });
}
function adAdd() {
  if (!S.rules42 || !S.admins || !S.makers) return toast('ഒരു നിമിഷം, ലോഡ് ചെയ്യുന്നു…');
  var n = (($('#adN') || {}).value || '').replace(/\s+/g, ' ').trim().slice(0, 20), ph = E.cleanPh(($('#adP') || {}).value), pin = (($('#adK') || {}).value || '').trim();
  if (!n) return toast('പേര് എഴുതുക'); if (!E.validPh(ph)) return toast('10 അക്ക മൊബൈൽ നമ്പർ നൽകുക'); if (pin.length < 6) return toast('PIN കുറഞ്ഞത് 6 അക്കം');
  var old = S.admins[ph]; if (old && !confirm('ഈ നമ്പർ നേരത്തെ അഡ്മിൻ ആണ് (' + old.n + '). പേരും PIN-ഉം മാറ്റണോ? പഴയ PIN ഇനി പ്രവർത്തിക്കില്ല.')) return;
  if (!old && S.makers[ph] && !confirm('ഈ നമ്പർ ഇപ്പോൾ ചോദ്യം ഉണ്ടാക്കുന്ന ആളാണ് (' + S.makers[ph].n + '). അഡ്മിനാക്കണോ? ഇനി ഈ പുതിയ PIN മാത്രം.')) return;
  adWrite(ph, n, pin, old).then(function () { S.adPinShow = { n: n, ph: ph, pin: pin }; S.adNewPin = genPin(); S.adClear = true; toast('✅ ' + n + ' അഡ്മിനായി', true); render(); try { window.scrollTo(0, 0); } catch (e) {} }).catch(admFail);
}
function adNewPin(ph) {
  var a = (S.admins || {})[ph]; if (!a || !S.makers || !confirm(a.n + '-ന് പുതിയ PIN കൊടുക്കണോ? പഴയ PIN ഉടൻ പ്രവർത്തിക്കാതാകും.')) return;
  var pin = genPin();
  adWrite(ph, a.n, pin, a).then(function () { S.adPinShow = { n: a.n, ph: ph, pin: pin }; toast('🔑 പുതിയ PIN ഉണ്ടാക്കി', true); render(); try { window.scrollTo(0, 0); } catch (e) {} }).catch(admFail);
}
function adRemove(ph) {
  var a = (S.admins || {})[ph]; if (!a || !confirm(a.n + '-നെ അഡ്മിൻ സ്ഥാനത്ത് നിന്ന് ഒഴിവാക്കണോ? അവരുടെ PIN ഉടൻ പ്രവർത്തിക്കാതാകും. അവർ നടത്തിയ കളികളുടെ സ്കോർ കാർഡ് നിങ്ങളുടെ ലിസ്റ്റിൽ തുടരും. അവർ ഉണ്ടാക്കിയ ചോദ്യങ്ങൾ മായില്ല.')) return;
  var AH = admHash();
  syncSubStand().then(function () { return db.ref('rallyCardsA/' + a.ah).once('value'); }).then(function (s) {
    var cards = s.val() || {}, u = {}, mk = (S.makers || {})[ph];
    u['rallyAd/' + AH + '/' + ph] = null; u['rallyAdI/' + a.ah] = null;
    Object.keys(cards).forEach(function (k) { var c = cards[k]; c.by = c.by || a.n; u['rallyCardsA/' + a.ah + '/' + k] = null; u['rallyCards/' + AH + '/a' + k] = c; });
    if (mk) { u['rallyMk/' + AH + '/' + ph] = null; if (mk.mh) u['rallyMkI/' + mk.mh] = null; }
    u['rallyProof/ad'] = proof(); u['rallyProof/mk'] = proof(); u['rallyProof/cs'] = proof();
    return db.ref().update(u);
  }).then(function () { if (S.adPinShow && S.adPinShow.ph === ph) S.adPinShow = null; toast('❌ ' + a.n + ' ഇനി അഡ്മിൻ അല്ല', true); render(); }).catch(admFail);
}

// ---- maker: login with own phone + PIN, add / edit / delete own questions
function mkSes() { return LS.get('zrr_mk', null); }
function mproof(n) { var m = mkSes() || {}, o = { k: m.mh, p: m.ph, t: TS() }; if (n) o.n = String(n); return o; }
function mkLogin() {
  if (!db) return toast('ഇന്റർനെറ്റ് വേണം');
  var ph = E.cleanPh(($('#mkPh') || {}).value), pin = (($('#mkPin') || {}).value || '').trim();
  if (!E.validPh(ph)) return toast('10 അക്ക മൊബൈൽ നമ്പർ നൽകുക'); if (pin.length < 6) return toast('PIN കുറഞ്ഞത് 6 അക്കം');
  Promise.all([saHash(ph, pin), mkHash(ph, pin)]).then(function (hs) {
    var ah = hs[0], mh = hs[1];
    return db.ref('rallyAdI/' + ah).once('value').then(function (s) { return s.val(); }, function () { return null; }).then(function (a) {
      if (!a || a.ph !== ph) return makerLogin(ph, mh);
      var u = {}; u['rallySProof/l' + ph] = { k: ah, p: ph, t: TS() };
      return db.ref().update(u).then(function () {
        LS.set('zrr_sa', { ph: ph, ah: ah, n: a.n }); watchSa();
        return db.ref('rallyMkI/' + mh).once('value').then(function (m) { var v = m.val(); if (v && v.ph === ph) { LS.set('zrr_mk', { ph: ph, mh: mh, n: v.n }); S.mkInfo = v; watchMk(); watchExtra(); } }).catch(function () {});
      }).then(function () { toast('🛡️ അഡ്മിൻ ആയി ലോഗിൻ ചെയ്തു: ' + a.n, true); goView('editor'); });
    });
  }).catch(function (e) { var m = e && e.message || ''; toast(m === 'nouser' ? 'നമ്പർ അല്ലെങ്കിൽ PIN തെറ്റാണ് (അൻവറിനോട് ചോദിക്കുക)' : /permission/i.test(m) ? (S.rulesOld ? 'Firebase rules പുതുക്കിയിട്ടില്ല' : 'നമ്പർ അല്ലെങ്കിൽ PIN തെറ്റാണ്') : 'ഇന്റർനെറ്റ് പ്രശ്നം'); });
}
function makerLogin(ph, mh) {
  return db.ref('rallyMkI/' + mh).once('value').then(function (s) {
    var v = s.val(); if (!v || v.ph !== ph) throw new Error('nouser');
    var u = {}; u['rallyMProof/m' + ph + '_login'] = { k: mh, p: ph, t: TS() };
    return db.ref().update(u).then(function () { LS.set('zrr_mk', { ph: ph, mh: mh, n: v.n }); S.mkInfo = v; watchMk(); watchExtra(); toast('✍️ ലോഗിൻ ചെയ്തു: ' + v.n, true); goView('maker'); });
  });
}
function watchMk() {
  var m = mkSes(); if (!db || !m || S.mkiRef) return;
  S.mkiRef = db.ref('rallyMkI/' + m.mh);
  S.mkiRef.on('value', function (s) { var v = s.val(); if (!v) { mkLogout(); return toast('അഡ്മിൻ നിങ്ങളുടെ PIN മാറ്റി / നീക്കി. പുതിയ PIN-ന് അഡ്മിനോട് ചോദിക്കുക'); } S.mkInfo = v; if (!S.room) softRender(); }, function () { S.mkiRef = null; });
}
function mkLogout() { if (S.mkiRef) S.mkiRef.off(); S.mkiRef = null; LS.del('zrr_mk'); S.mkInfo = null; if (S.view === 'maker') S.view = 'editor'; edReset('adm'); render(); }
function renderMaker() {
  var m = mkSes(); if (!m) { S.view = 'editor'; return renderEditor(); }
  watchMk(); watchExtra();
  if (S.ed.mode !== 'mk') edReset('mk');
  if (S.ed.skipKeep) S.ed.skipKeep = false; else if ($('#edQ')) edKeep();
  var info = S.mkInfo, s = info && info.s ? +info.s : 0, cnt = s ? setCount(s) : 0, editing = !!S.ed.editId;
  var h = pageTop('✍️ എന്റെ ചോദ്യങ്ങൾ', 'home');
  h += '<div class="card mkme"><div><b>👤 ' + esc(info ? info.n : m.n) + '</b> · 📱 ' + esc(phTxt(m.ph)) + '</div>' + (!info ? '<p class="mut">ലോഡ് ചെയ്യുന്നു…</p>' : s ? '<p>നിങ്ങളുടെ സെറ്റ്: <b>' + esc(E.optName(s)) + '</b> · അംഗീകരിച്ചത് ' + Math.min(cnt, E.SET_SIZE) + '/' + E.SET_SIZE + '</p>' : '<p class="mut">അഡ്മിൻ ഇതുവരെ സെറ്റ് തന്നിട്ടില്ല. സെറ്റ് കിട്ടിയാലേ ചോദ്യം ചേർക്കാൻ പറ്റൂ.</p>') +
    '<p class="small">നിങ്ങൾ അയക്കുന്ന ചോദ്യം അഡ്മിൻ അംഗീകരിച്ചാലേ റേസിൽ വരൂ. നിങ്ങളുടെ ചോദ്യങ്ങൾ മാത്രം മാറ്റാം / മായ്ക്കാം.</p><button class="btn sec sm" data-act="mkLogout">ലോഗ്ഔട്ട്</button></div>';
  if (editing || (s && cnt < E.SET_SIZE)) h += edFormHtml(editing);
  else if (s) h += '<div class="card warn">സെറ്റ് ' + s + ' നിറഞ്ഞു (30/30). പുതിയ സെറ്റിന് അഡ്മിനോട് പറയുക.</div>';
  var mine = pendList().filter(function (x) { return x.q.by === m.ph; });
  h += '<div class="card"><h3>⏳ അംഗീകാരം കാത്തിരിക്കുന്നവ (' + mine.length + ')</h3>' + (mine.length ? mine.map(function (x) {
    return '<div class="edq"><div class="edqh">' + (x.q.img ? '🖼️ ' : '') + esc(x.q.q) + '</div><div class="small">സെറ്റ് ' + x.n + ' · ശരി: ' + esc(optArr(x.q.o)[+x.q.a]) + '</div><div class="row"><button class="btn sec sm" data-act="mkEditQ" data-k="p" data-n="' + x.n + '" data-id="' + esc(x.id) + '">✏️ മാറ്റുക</button><button class="btn sec sm" data-act="mkDelQ" data-k="p" data-n="' + x.n + '" data-id="' + esc(x.id) + '">🗑️ മായ്ക്കുക</button></div></div>';
  }).join('') : '<p class="mut">ഒന്നും ഇല്ല.</p>') + '</div>';
  var ok = []; Object.keys(S.cq || {}).forEach(function (n) { var mm = S.cq[n] || {}; Object.keys(mm).forEach(function (id) { if (mm[id] && mm[id].by === m.ph) ok.push({ n: +n, id: id, q: mm[id] }); }); });
  h += '<div class="card"><h3>✅ അംഗീകരിച്ചവ (' + ok.length + ')</h3>' + (ok.length ? ok.map(function (x) {
    return '<div class="edq"><div class="edqh">' + (x.q.img ? '🖼️ ' : '') + esc(x.q.q) + '</div><div class="small">സെറ്റ് ' + x.n + ' · ശരി: ' + esc(optArr(x.q.o)[+x.q.a]) + '</div><div class="row"><button class="btn sec sm" data-act="mkEditQ" data-k="q" data-n="' + x.n + '" data-id="' + esc(x.id) + '">✏️ മാറ്റുക</button><button class="btn sec sm" data-act="mkDelQ" data-k="q" data-n="' + x.n + '" data-id="' + esc(x.id) + '">🗑️ മായ്ക്കുക</button></div></div>';
  }).join('') : '<p class="mut">ഒന്നും ഇല്ല.</p>') + '</div>';
  $('#editor').innerHTML = h;
}
function mkQ(kind, n, id) { return ((kind === 'q' ? S.cq : S.pend) || {})[n] && ((kind === 'q' ? S.cq : S.pend)[n] || {})[id]; }
function mkEditQ(kind, n, id) {
  var q = mkQ(kind, n, id); if (!q) return;
  if (kind === 'q' && !confirm('ഇത് അംഗീകരിച്ച ചോദ്യമാണ്. മാറ്റിയാൽ വീണ്ടും അഡ്മിൻ അംഗീകരിക്കണം (അതുവരെ റേസിൽ വരില്ല). മാറ്റണോ?')) return;
  edReset('mk'); S.ed.kind = kind; S.ed.editId = id; S.ed.editN = n; S.ed.q = q.q; S.ed.o = optArr(q.o); S.ed.a = +q.a; S.ed.hadImg = !!q.img; S.ed.sl = q.sl;
  render(); try { $('.edform').scrollIntoView(); } catch (e) {}
}
function mkFail(e) { toast(/permission/i.test(e && e.message) ? 'പറ്റിയില്ല: അഡ്മിൻ നിങ്ങളുടെ സെറ്റ് / PIN മാറ്റിയിരിക്കാം' : 'ഇന്റർനെറ്റ് പ്രശ്നം. വീണ്ടും ശ്രമിക്കുക'); }
function mkSaveQ() {
  var f = edFields(); if (!f) return; var e = S.ed, m = mkSes(), info = S.mkInfo || {}; if (!m) return;
  var n = e.editId ? e.editN : +info.s; if (!n) return toast('അഡ്മിൻ ഇതുവരെ സെറ്റ് തന്നിട്ടില്ല');
  if (!e.editId && setCount(n) >= E.SET_SIZE) return toast('സെറ്റ് ' + n + ' നിറഞ്ഞു (30/30)');
  var id = e.editId || ('m' + m.ph + '_' + db.ref('rallyPend').push().key), u = {};
  u['rallyPend/' + n + '/' + id] = { q: f.q, o: f.o, a: f.a, t: TS(), by: m.ph, bn: String(info.n || m.n || '').slice(0, 20), img: f.hasImg ? id : null };
  if (e.kind === 'q') { u['rallyQ/' + n + '/' + id] = null; if (e.sl != null) u['rallySlot/' + n + '/' + e.sl] = null; }
  if (e.imgChanged) u['rallyImg/' + id] = e.img || null;
  u['rallyMProof/' + id] = mproof(n); edBusy(true);
  db.ref().update(u).then(function () { edBusy(false); if (e.imgChanged && e.img) S.img[id] = e.img; toast(e.editId ? 'സേവ് ചെയ്തു. അഡ്മിന്റെ അംഗീകാരം കാത്തിരിക്കുന്നു' : '📤 അഡ്മിന് അയച്ചു. അംഗീകരിച്ചാൽ റേസിൽ വരും', true); edReset('mk'); render(); })
    .catch(function (er) { edBusy(false); var b = $('#edSaveBtn'); if (b) b.textContent = '💾 സേവ് ചെയ്യുക'; mkFail(er); });
}
function mkDelQ(kind, n, id) {
  var q = mkQ(kind, n, id); if (!q || !confirm('ഈ ചോദ്യം മായ്ക്കണോ?')) return;
  var u = {}; if (kind === 'q') { u['rallyQ/' + n + '/' + id] = null; if (q.sl != null) u['rallySlot/' + n + '/' + q.sl] = null; } else u['rallyPend/' + n + '/' + id] = null;
  if (q.img) u['rallyImg/' + id] = null;
  u['rallyMProof/' + id] = mproof(n);
  db.ref().update(u).then(function () { toast('മായ്ച്ചു', true); if (S.ed.editId === id) edReset('mk'); render(); }).catch(mkFail);
}

// ---- admin: old score cards (by date)
function fmtDate(t) { try { return new Date(t).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return new Date(t).toLocaleString(); } }
function rowsArr(r) { return (Array.isArray(r) ? r : Object.keys(r || {}).map(function (k) { return r[k]; })).filter(Boolean).sort(function (a, b) { return a.p - b.p; }); }
function loadCards() {
  if (!db || !isRoomAdmPhone()) return; S.cards = null; S.cardsErr = '';
  var p;
  if (isSub()) p = db.ref('rallyCardsA/' + saSes().ah).once('value').then(function (s) { return s.val() || {}; });
  else p = syncSubStand().then(function () { // super admin: own cards + the cards of every sub-admin
    return Promise.all([db.ref('rallyCards/' + admHash()).once('value'), S.rules42 ? db.ref('rallyAd/' + admHash()).once('value') : Promise.resolve(null)]);
  }).then(function (res) {
    var all = res[0].val() || {}, ads = (res[1] && res[1].val()) || {};
    return Promise.all(Object.keys(ads).map(function (ph) { var a = ads[ph] || {}; return a.ah ? db.ref('rallyCardsA/' + a.ah).once('value').then(function (x) { var c = x.val() || {}; Object.keys(c).forEach(function (k) { c[k].by = c[k].by || a.n; all['a' + k] = c[k]; }); }).catch(function () {}) : null; })).then(function () { return all; });
  });
  p.then(function (c) { S.cards = c; if (S.view === 'cards') render(); })
    .catch(function (e) { S.cardsErr = /permission/i.test(e && e.message) ? 'Firebase rules പുതുക്കിയിട്ടില്ല അല്ലെങ്കിൽ PIN മാറി' : 'ഇന്റർനെറ്റ് പ്രശ്നം'; if (S.view === 'cards') render(); });
}
function renderCards() {
  var h = pageTop(isSub() ? '📜 ഞാൻ നടത്തിയ കളികൾ' : '📜 പഴയ സ്കോർ കാർഡുകൾ', 'editor');
  if (S.cardsErr) h += '<div class="card warn">' + esc(S.cardsErr) + '</div>';
  else if (!S.cards) h += '<div class="card wait">ലോഡ് ചെയ്യുന്നു…</div>';
  else if (S.cardOpen && S.cards[S.cardOpen]) {
    var c = S.cards[S.cardOpen];
    h += '<div class="card scard"><button class="btn sec sm" data-act="cardBack">← എല്ലാ കാർഡുകളും</button><h3>📋 ' + esc(fmtDate(c.t)) + '</h3><p class="small">റൂം ' + esc(c.code) + (c.set ? ' · <b>' + esc(gameTitle(c.set, c.gm || 1)) + '</b>' : '') + (c.by ? ' · 🛡️ ' + esc(c.by) : '') + '</p>' + cardTable(rowsArr(c.rows), true) + '</div>';
  } else {
    var keys = Object.keys(S.cards).sort(function (a, b) { return (S.cards[b].t || 0) - (S.cards[a].t || 0); });
    h += '<p class="small">' + (isSub() ? 'നിങ്ങൾ അഡ്മിൻ ആയി നടത്തിയ കളികൾ മാത്രം. ഓരോ കളി കഴിയുമ്പോഴും തനിയെ സേവ് ആകും.' : 'ഓരോ റൂം കളിയും കഴിയുമ്പോൾ അഡ്മിൻ ഫോൺ തനിയെ സേവ് ചെയ്യും. 🛡️ = മറ്റ് അഡ്മിൻ നടത്തിയ കളി. സൂപ്പർ അഡ്മിന് എല്ലാം കാണാം.') + '</p>';
    h += keys.length ? '<div class="card">' + keys.map(function (k) { var c = S.cards[k], rows = rowsArr(c.rows);
      return '<button class="cardrow" data-act="cardOpen" data-k="' + esc(k) + '"><span><b>' + esc(fmtDate(c.t)) + '</b><small>റൂം ' + esc(c.code) + (c.set ? ' · ' + esc(gameTitle(c.set, c.gm || 1)) : '') + ' · ' + rows.length + ' പേർ' + (c.by ? ' · 🛡️ ' + esc(c.by) : '') + '</small></span><span class="cw">' + (rows[0] ? '🥇 ' + esc(rows[0].n) : '') + '</span></button>';
    }).join('') + '</div>' : '<div class="card"><p class="mut">ഇതുവരെ സ്കോർ കാർഡ് ഇല്ല.</p></div>';
  }
  $('#editor').innerHTML = h;
}
// ---- a player who got a 🏆 place and was removed from the room
function renderWon() {
  var w = S.won || {};
  $('#editor').innerHTML = '<div class="card center won"><h2>🏆 അഭിനന്ദനങ്ങൾ!</h2><div class="bigplace">' + esc(w.p) + '</div><p>സ്ഥാനം <b>' + esc(w.p) + '</b> · ⭐ <b>' + esc(w.m) + '</b> മാർക്ക്</p><p class="small">റൂം ' + esc(w.code) + (w.set ? ' · ' + esc(gameTitle(w.set, w.gm || 1)) : '') + '. കളിയിലെ എല്ലാ ചോദ്യവും കഴിഞ്ഞു. അഡ്മിൻ നിങ്ങളെ വിജയിയായി റൂമിൽ നിന്ന് നീക്കി.</p></div><div class="card wait">▶ അഡ്മിൻ അടുത്ത കളി തുടങ്ങുമ്പോൾ ഈ ഫോൺ തനിയെ ഇതേ റൂമിലേക്ക് തിരികെ വരും. കോഡ് വീണ്ടും അടിക്കേണ്ട. ഈ സ്ക്രീൻ തുറന്നുവെക്കൂ.</div>' + academyBtn() + '<button class="btn sec" data-act="view" data-v="home">ഹോമിലേക്ക് (റൂം വിടുക)</button>';
}
document.addEventListener('change', function (ev) {
  var t = ev.target; if (!t) return;
  if (t.classList && t.classList.contains('mksel')) { S.mkSel = S.mkSel || {}; S.mkSel[t.value] = t.checked; return; }
  if (t.id === 'mkSet') { S.mkSetSel = t.value; return; }
  if (t.id !== 'edFile' || !t.files || !t.files[0]) return;
  edKeep(); toast('ചിത്രം ചെറുതാക്കുന്നു…', true);
  compressImg(t.files[0]).then(function (d) { S.ed.img = d; S.ed.imgChanged = true; edRefresh(); toast('ചിത്രം തയ്യാർ (' + Math.round(d.length * 0.75 / 1024) + ' kB)', true); })
    .catch(function () { toast('ഈ ചിത്രം തുറക്കാൻ പറ്റിയില്ല'); });
});

// ------------------------------------------------------------ events
document.addEventListener('click', function (ev) {
  audio(); // unlock Web Audio on the first tap (phones need a user gesture)
  var b = ev.target.closest('[data-act]'); if (!b) return;
  var a = b.dataset.act;
  if (a === 'create') createRoom();
  else if (a === 'join') joinRoom();
  else if (a === 'joinSpec') joinRoom(null, true);
  else if (a === 'solo') startSolo();
  else if (a === 'resumeSolo') resumeSolo();
  else if (a === 'rejoin') { var s = LS.get('zrr_session'); if (s) connect(s.code, s.pid, s.name, s.tok, false, s.ph); }
  else if (a === 'forget') { LS.del('zrr_session'); render(); }
  else if (a === 'leave') { if (S.room && S.room.status === 'racing' && !confirm('റേസിൽ നിന്ന് പുറത്തുപോകണോ?')) return; leave(); }
  else if (a === 'homeSet') { pickHomeSet(b.dataset.set); }
  else if (a === 'homeGame') { pickHomeGame(+b.dataset.gm); }
  else if (a === 'roomSet') dispatch({ type: 'setSet', set: b.dataset.set, gm: E.gamePlayable(QS, b.dataset.set, S.room.gm) ? S.room.gm : 0 });
  else if (a === 'roomGame') dispatch({ type: 'setSet', set: S.room.set, gm: +b.dataset.gm });
  else if (a === 'nextGame') nextGameClick();
  else if (a === 'role') { var lp = $('#lobPh'), ph2 = lp ? E.cleanPh(lp.value) : ''; if (lp && !E.validPh(ph2)) return toast('10 അക്ക മൊബൈൽ നമ്പർ നൽകുക (6, 7, 8, 9 ൽ തുടങ്ങണം)'); if (ph2) LS.set('zrr_phone', ph2); dispatch({ type: 'role', role: b.dataset.r, ph: ph2 || undefined }); }
  else if (a === 'kick') { var kp = S.room && S.room.players[b.dataset.id]; if (kp && confirm((kp.name || '') + (kp.ph ? ' (' + kp.ph + ')' : '') + ' — ഈ ആളെ റൂമിൽ നിന്ന് നീക്കണോ?')) dispatch({ type: 'kick', pid: b.dataset.id }); }
  else if (a === 'stand') openStanding();
  else if (a === 'addqRace') openRaceEditor();
  else if (a === 'sheetClose') closeSheet();
  else if (a === 'saveStand') { S.standErr = ''; S.standTry = 0; saveStanding(true); }
  else if (a === 'start') dispatch({ type: 'start', seed: (Math.random() * 4294967295) >>> 0 });
  else if (a === 'reset') dispatch({ type: 'reset' });
  else if (a === 'ans') answer(+b.dataset.i);
  else if (a === 'mark') { b.disabled = true; dispatch({ type: 'mark', pid: b.dataset.id, k: b.dataset.k, v: +b.dataset.v }); }
  else if (a === 'claimRoom') { S.claimFailed = false; if (S.room && S.room.status !== 'lobby' && !confirm('ഈ റൂം ഏറ്റെടുക്കണോ? ഇപ്പോഴത്തെ അഡ്മിന് ഇനി ശരി / തെറ്റ് കൊടുക്കാൻ പറ്റില്ല.')) return; claimRoom(); }
  else if (a === 'editor') goView('editor');
  else if (a === 'home') goView('home');
  else if (a === 'view') goView(b.dataset.v);
  else if (a === 'win') { var wp = S.room && S.room.players[b.dataset.id], wn = ((S.room && S.room.g && S.room.g.winN) || 0) + 1; if (wp && confirm((wp.name || '') + ' — 🏆 ' + wn + '-ആം സ്ഥാനം കൊടുത്ത് റൂമിൽ നിന്ന് നീക്കണോ?')) { b.disabled = true; dispatch({ type: 'win', pid: b.dataset.id }); } }
  else if (a === 'saveCard') { S.cardErr = ''; saveCard(); render(); }
  else if (a === 'mkLogin') mkLogin();
  else if (a === 'mkLogout') { if (confirm('ലോഗ്ഔട്ട് ചെയ്യണോ?')) { if (isSub()) saLogout(); else mkLogout(); } }
  else if (a === 'saLogout') { if (confirm('ലോഗ്ഔട്ട് ചെയ്യണോ?')) { saLogout(); goView('editor'); } }
  else if (a === 'adAdd') adAdd();
  else if (a === 'adPin') adNewPin(b.dataset.ph);
  else if (a === 'adDel') adRemove(b.dataset.ph);
  else if (a === 'adPinHide') { S.adPinShow = null; render(); }
  else if (a === 'mkAdd') mkAdd();
  else if (a === 'mkPin') mkNewPin(b.dataset.ph);
  else if (a === 'mkDel') mkRemove(b.dataset.ph);
  else if (a === 'mkAssign') mkAssign();
  else if (a === 'pinHide') { S.pinShow = null; render(); }
  else if (a === 'apOk') { b.disabled = true; apOk(+b.dataset.n, b.dataset.id); }
  else if (a === 'apEdit') apEdit(+b.dataset.n, b.dataset.id);
  else if (a === 'apDel') apDel(+b.dataset.n, b.dataset.id);
  else if (a === 'mkEditQ') mkEditQ(b.dataset.k, +b.dataset.n, b.dataset.id);
  else if (a === 'mkDelQ') mkDelQ(b.dataset.k, +b.dataset.n, b.dataset.id);
  else if (a === 'cardOpen') { S.cardOpen = b.dataset.k; render(); try { window.scrollTo(0, 0); } catch (e) {} }
  else if (a === 'cardBack') { S.cardOpen = null; render(); }
  else if (a === 'admUnlock') admUnlock();
  else if (a === 'admCreate') admCreate();
  else if (a === 'admChange') admChangePin();
  else if (a === 'admLock') admLock();
  else if (a === 'edSet') { S.ed.set = +b.dataset.n; render(); }
  else if (a === 'edPick') { var fi = $('#edFile'); if (fi) fi.click(); }
  else if (a === 'edNoImg') { S.ed.img = null; S.ed.imgChanged = true; edKeep(); edRefresh(); }
  else if (a === 'edSave') edSave();
  else if (a === 'edEdit') edEdit(+b.dataset.n, b.dataset.id);
  else if (a === 'edDel') edDel(+b.dataset.n, b.dataset.id);
  else if (a === 'edCancel') { edReset(); render(); }
  else if (a === 'speakQ') { var x = E.questionFor(S.room, S.me, QS); if (!x || !x.q) return; var was = voiceOn(); if (!was) LS.set('zrr_voice', true); speakQ(x.q); if (!was) LS.set('zrr_voice', false); }
  else if (a === 'sound') { LS.set('zrr_sound', !soundOn()); toast(soundOn() ? 'എഞ്ചിൻ ശബ്ദം ഓൺ' : 'എഞ്ചിൻ ശബ്ദം ഓഫ്', true); if (soundOn()) sfx('vroom'); render(); }
  else if (a === 'voice') { LS.set('zrr_voice', !voiceOn()); if (!voiceOn()) try { speechSynthesis.cancel(); } catch (e) {} toast(voiceOn() ? 'ചോദ്യം ഉറക്കെ വായിക്കും' : 'ശബ്ദം ഓഫ്', true); render(); }
  else if (a === 'chatToggle') chatToggle();
  else if (a === 'chatSend') chatSend();
  else if (a === 'copyLink') copy(baseUrl() + '?room=' + S.room.code);
  else if (a === 'myLink') { var u = rejoinUrl(); if (u) copy(u, 'നിങ്ങളുടെ സ്വന്തം റീജോയിൻ ലിങ്ക് കോപ്പി ചെയ്തു. ആർക്കും അയക്കരുത്'); }
});
document.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && ev.target && ev.target.id === 'chatIn') chatSend(); });
document.addEventListener('input', function (ev) { if (ev.target && ev.target.id === 'chatIn') updateChatCount(); });
document.getElementById('sheet').addEventListener('click', function (ev) { if (ev.target.id === 'sheet') closeSheet(); });
function copy(t, msg) {
  var done = function () { toast(msg || 'ലിങ്ക് കോപ്പി ചെയ്തു', true); };
  if (navigator.clipboard) navigator.clipboard.writeText(t).then(done, function () { prompt('കോപ്പി ചെയ്യുക', t); }); else prompt('കോപ്പി ചെയ്യുക', t);
}

// ------------------------------------------------------------ boot
function boot() {
  try { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = function () { var n = $('#voiceNote'); if (n && mlVoice()) n.remove(); }; } catch (e) {}
  S.tick = setInterval(tick, 200);
  watchCustom();
  if (db) { // are the v4 Firebase rules published? (rallyMkI is readable one by one only with the new rules)
    db.ref('rallyAdI/' + new Array(65).join('0')).once('value').then(function () { S.rules42 = true; if (isAdmPhone()) watchAdmins(); if (!S.room) render(); }).catch(function () { S.rules42 = false; });
    if (isSub()) watchSa();
    db.ref('rallyMkI/' + new Array(65).join('0')).once('value').then(function () {
      S.rulesOld = false;
      // a phone that still keeps an old super admin PIN (changed on another phone) is locked here
      if (isAdmPhone()) db.ref('rallyProof/u' + deviceId()).set({ k: admHash(), t: TS() }).catch(function (e) { if (/permission/i.test(e && e.message)) { LS.del('zrr_adm'); stopMakers(); stopAdmins(); toast('👑 സൂപ്പർ അഡ്മിൻ PIN മാറിയിരിക്കുന്നു. പുതിയ PIN നൽകി തുറക്കുക'); if (!S.room) render(); } });
    }).catch(function (e) { if (/permission/i.test(e && e.message)) { S.rulesOld = true; if (!S.room) render(); } });
    if (isAdmPhone() || mkSes()) watchExtra(); if (mkSes()) watchMk();
  }
  var qp = new URLSearchParams(location.search);
  render();
  if (db) {
    var rr = qp.get('r'), pp = qp.get('p'), kk = qp.get('k');
    if (rr && pp && kk) { history.replaceState(null, '', location.pathname); useRejoinLink(rr.toUpperCase(), pp, kk); }
    else { var ses = LS.get('zrr_session'); if (ses && ses.code && !ses.left) connect(ses.code, ses.pid, ses.name, ses.tok, false, ses.ph); }
    setTimeout(cleanupOld, 4000);
  }
  if ('serviceWorker' in navigator && location.protocol === 'https:') window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
}
boot();
})();
