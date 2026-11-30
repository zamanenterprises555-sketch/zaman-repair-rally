/* Zaman Repair Rally v3.2 - UI, rooms (Firebase RTDB: rallyRooms/, rallyChat/), Solo, calm race bar + sounds,
 * game admin (PIN lock: rallyAdmin/ + rallyProof/), custom questions + images (rallyQ/, rallyImg/).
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
var APP_V = '3.2.0';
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
var S = { cq: null, qErr: false, img: {}, imgWait: {}, ed: { set: 0, editId: null, img: null, imgChanged: false, a: -1 }, view: 'home', bot: null, room: null, me: null, solo: false, ref: null, code: null, offset: 0, chat: [], chatUnread: 0, chatOpen: false, wasReading: null, spokenSeq: null, popSeq: null, panelKey: '', tick: null, tryAt: {}, homeSet: null, mySel: null };
function chatLocked() { var g = S.room && S.room.g; return !!(S.room && S.room.status === 'racing' && g && g.phase === 'q'); }
window.ZRR = { S: S, E: E, chatLocked: chatLocked, V: APP_V, qs: function () { return QS; }, dispatch: function (a, s) { return dispatch(a, s); } };

function deviceId() { var id = LS.get('zrr_pid'); if (!id) { id = 'p' + Math.random().toString(36).slice(2, 10); LS.set('zrr_pid', id); } return id; }
function serverNow() { return Date.now() + (S.solo ? 0 : S.offset); }
function toast(msg, ok) { var t = $('#toast'); t.textContent = msg; t.className = 'toast' + (ok ? ' ok' : ''); t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { t.hidden = true; }, 2800); }
function col(i) { return E.COLORS[(+i || 0) % E.COLORS.length]; }
function nm(id) { var p = S.room && S.room.players[id]; return p ? p.name : '—'; }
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
  if (a.type === 'mark') return markRemote(a, silent);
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
  u['rallyProof/m' + r0.code] = proof();
  return db.ref().update(u).then(function () { return true; }).catch(function (e) {
    if (!silent) toast(/permission/i.test(e && e.message) ? 'ഈ ആൾക്ക് ഇതിനകം തീരുമാനം കിട്ടി (അല്ലെങ്കിൽ PIN മാറി)' : 'ഇന്റർനെറ്റ് പ്രശ്നം. വീണ്ടും ശ്രമിക്കുക');
    S.admKey = ''; render(); return false;
  });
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
function firstPlayable() { var l = E.listSets(QS); for (var i = 0; i < l.length; i++) for (var j = 0; j < l[i].sets.length; j++) if (l[i].sets[j].ok) return l[i].sets[j].name; return null; }

// ------------------------------------------------------------ game admin (PIN lock)
// The PIN itself is never stored. The phone keeps only its SHA-256 hash; Firebase keeps the same hash in
// rallyAdmin/h (nobody can read it). Every admin write carries a rallyProof/{id} = {k: hash, t: now}
// in the same update, and the Firebase rules accept it only when k matches. See database.rules.json.
function pinHash(pin) { return sha('zrr-admin-v3|' + String(pin)); }
function admHash() { return LS.get('zrr_adm', null); }
function isAdmPhone() { return !!admHash(); }
function TS() { return firebase.database.ServerValue.TIMESTAMP; }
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
    return db.ref('rallyProof/u' + deviceId()).set({ k: h, t: TS() }).then(function () { LS.set('zrr_adm', h); toast('🛡️ അഡ്മിൻ തുറന്നു', true); render(); });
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
    return db.ref('rallyStand/' + old).once('value').then(function (s) { var u = { 'rallyAdmin/h': h, 'rallyProof/pin': proof() }; if (s.exists() && h !== old) { u['rallyStand/' + h] = s.val(); u['rallyStand/' + old] = null; } return db.ref().update(u); }).then(function () { LS.set('zrr_adm', h); toast('PIN മാറ്റി. മറ്റ് ഫോണുകളിൽ പുതിയ PIN നൽകണം', true); render(); });
  }).catch(admFail);
}
function admLock() { LS.del('zrr_adm'); toast('ഈ ഫോണിൽ അഡ്മിൻ പൂട്ടി', true); render(); }
// make this (PIN-unlocked) phone the admin of the room it is in
function claimRoom() {
  var r = S.room; if (!r || S.solo || !S.ref || !isAdmPhone() || r.adm === S.me || S.claiming) return;
  S.claiming = true; var u = {}; u[ROOMS + r.code + '/adm'] = S.me; u['rallyProof/r' + r.code] = proof();
  if (r.status === 'lobby' && r.players[S.me]) u[ROOMS + r.code + '/players/' + S.me + '/role'] = 's'; // admin = controller only, no car
  db.ref().update(u).then(function () { S.claiming = false; toast('🛡️ നിങ്ങൾ ഈ റൂമിന്റെ അഡ്മിൻ', true); }).catch(function (e) { S.claimFailed = true; admFail(e); });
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
    if (!S.room || S.room.status !== 'racing') render();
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
  var ph = myPhone(); if (!isAdmPhone() && !E.validPh(ph)) return toast('10 അക്ക മൊബൈൽ നമ്പർ നൽകുക (6, 7, 8, 9 ൽ തുടങ്ങണം)');
  var code = genCode(), pid = deviceId(), tok = randTok();
  var ref = db.ref(ROOMS + code);
  Promise.all([ref.once('value'), sha(tok)]).then(function (res) {
    if (res[0].exists()) return createRoom();
    var adm = isAdmPhone(), room = E.newRoom({ code: code, pid: pid, name: name, now: serverNow(), th: res[1], set: S.homeSet || firstPlayable(), adm: adm ? pid : null, ph: adm ? '' : ph });
    var u = {}; u[ROOMS + code] = room; if (adm) u['rallyProof/r' + code] = proof();
    return db.ref().update(u).then(function () { connect(code, pid, name, tok, false, adm ? '' : ph); });
  }).catch(function (e) { console.warn(e); toast(/permission/i.test(e && e.message) ? 'മൾട്ടിപ്ലെയർ ഇപ്പോൾ തയ്യാറായിട്ടില്ല (Firebase നിയമം ഇടണം). സോളോ കളിക്കാം' : 'റൂം ഉണ്ടാക്കാൻ പറ്റിയില്ല'); });
}
function joinRoom(codeIn, spec) {
  if (!db) return toast('ഇന്റർനെറ്റ് ഇല്ല');
  var code = String(codeIn || ($('#codeIn') ? $('#codeIn').value : '')).trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  var name = myName();
  if (!name) return toast('ആദ്യം നിങ്ങളുടെ പേര് നൽകുക');
  var ph = myPhone(); if (!spec && !isAdmPhone() && !E.validPh(ph)) return toast('റേസറായി ചേരാൻ 10 അക്ക മൊബൈൽ നമ്പർ വേണം (6, 7, 8, 9 ൽ തുടങ്ങണം)');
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
    if (!v.players || !v.players[pid] || !v.players[pid].name) return;
    S.room = E.normalize(v); render();
    if (isAdmPhone() && S.room.adm !== pid && !S.claimFailed && v.players[pid].online) claimRoom();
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
  var nb = Math.min(10, Math.max(0, +(($('#soloBots') || {}).value || 3)));
  var set = S.homeSet || firstPlayable();
  if (!E.setPlayable(QS, set)) return toast('കളിക്കാൻ പറ്റുന്ന സെറ്റ് തിരഞ്ഞെടുക്കുക');
  LS.set('zrr_bots', nb);
  var t = Date.now(), me = deviceId();
  var room = E.newRoom({ code: 'SOLO', pid: me, name: name, now: t, solo: true, set: set });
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
  (function save(n) { slot.set(val).catch(function () { if (n < 3) setTimeout(function () { save(n + 1); }, 1500); else toast('ഉത്തരം അയക്കാൻ പറ്റിയില്ല. ഇന്റർനെറ്റ് നോക്കുക'); }); })(0);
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
  if (!r) { if (S.view === 'stand') { show('editor'); renderStanding(); } else if (S.view === 'editor') { show('editor'); renderEditor(); } else { show('home'); renderHome(); } renderChat(); return; }
  if ($('#editor').innerHTML) $('#editor').innerHTML = '';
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
  if (isAdmPhone() || (r && S.solo)) h += '<span class="chip gold" title="അഡ്മിൻ">🛡️</span>';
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
function rulesHtml() {
  return '<details class="card rules"><summary><b>🏁 കളിക്കുന്ന വിധം</b></summary>' +
    '<ul><li>റേസ് = 3 ലാപ്പ്, ആകെ 30 ചോദ്യം. ഓരോ റേസിലും ചോദ്യങ്ങളും ഓപ്ഷനുകളും പുതിയ ക്രമത്തിൽ. <b>സമയപരിധി ഇല്ല.</b></li>' +
    '<li>റൂമിൽ റേസറായി കളിക്കാൻ <b>പേരും 10 അക്ക മൊബൈൽ നമ്പറും</b> വേണം (OTP ഇല്ല). ഇതേ നമ്പർ = ഇതേ ആൾ, ഫോൺ മാറിയാലും.</li>' +
    '<li>🛡️ അഡ്മിൻ (അൻവർ) <b>കളിക്കില്ല, അഡ്മിന് കാർ ഇല്ല</b>. അഡ്മിൻ റൂം തുറക്കും, റേസ് തുടങ്ങും, ഉത്തരങ്ങൾക്ക് തീരുമാനം കൊടുക്കും. ട്രാക്കും സ്ഥാനങ്ങളും മാർക്കും അഡ്മിന് എപ്പോഴും കാണാം.</li>' +
    '<li>ഉത്തരം അമർത്തിയാൽ കാർ തനിയെ നീങ്ങില്ല. «അനുവാദം കാത്തിരിക്കുന്നു» എന്ന് കാണും. നിങ്ങൾ അതേ ചോദ്യത്തിൽ തന്നെ നിൽക്കും.</li>' +
    '<li>അഡ്മിൻ <b>ഉത്തരം അമർത്തിയ ക്രമത്തിൽ ഒരാൾക്ക് ഒരു സമയം</b> തീരുമാനം കൊടുക്കും. ആദ്യം അമർത്തിയ ആൾക്ക് ആദ്യം. അതുകൊണ്ട് പിന്നീട് അമർത്തിയ ആൾ മുന്നിൽ കയറില്ല.</li>' +
    '<li>«ശരി, മുന്നോട്ട്» കിട്ടിയാൽ ആ ആളുടെ കാർ മാത്രം +5 ചുവട്, അയാൾക്ക് ഉടൻ അടുത്ത ചോദ്യം. മറ്റുള്ളവർ അവരുടെ ചോദ്യത്തിൽ തന്നെ. ഓരോരുത്തരും വേറെ വേറെ ചോദ്യ നമ്പറിൽ ആകാം.</li>' +
    '<li>⭐ <b>മാർക്ക്</b>: ഓരോ ചോദ്യത്തിലും ശരി കിട്ടിയ ക്രമത്തിൽ 1-ആം ആൾക്ക് 5, 2-ആം ആൾക്ക് 3, 3-ആം ആൾക്ക് 2, ബാക്കി ശരി കിട്ടിയവർക്ക് 1. തെറ്റിന് 0 (ആ ക്രമത്തിൽ എണ്ണില്ല). റിപ്പയർ ചോദ്യത്തിന് മാർക്ക് ഇല്ല. കളി കഴിഞ്ഞാൽ മാർക്ക് ആ ഫോൺ നമ്പറിന്റെ ആകെ സ്റ്റാൻഡിംഗിൽ ചേരും.</li>' +
    '<li>«തെറ്റ്, പിറ്റ് സ്റ്റോപ്പ്» കിട്ടിയാൽ 💥 ബ്രേക്ക്ഡൗൺ. കാർ 🔧 പിറ്റിൽ, ഒരു റിപ്പയർ ചോദ്യം വരും. അതിന് അഡ്മിൻ ശരി തന്നാൽ കാർ തിരികെ ട്രാക്കിൽ (ആ തവണ നീങ്ങില്ല), പിന്നെ അടുത്ത ചോദ്യം. റിപ്പയറിന് തെറ്റ് കിട്ടിയാൽ വേറൊരു റിപ്പയർ ചോദ്യം.</li>' +
    '<li>🔥 തുടർച്ചയായി 3 ശരി = നൈട്രോ ബൂസ്റ്റ് (+3 ചുവട്, ബാറ്ററിയിൽ നിന്ന് 12%).</li>' +
    '<li>🔋 ബാറ്ററി: ഓരോ ഓട്ടത്തിനും 4% പോകും, ശരിക്ക് +6%, ബാറ്ററി/ചാർജിങ്/പവർ ചോദ്യം ശരിയായാൽ +14% കൂടി. തെറ്റിന് −15%. 20%-ൽ താഴെയായാൽ ഒരു ചുവട് കുറയും. പിറ്റിൽ 60% വരെ ചാർജ് ആകും.</li>' +
    '<li>ആദ്യം 150 ചുവട് (3 ലാപ്പ്) എത്തുന്നവർ റേസ് ജയിക്കും. എല്ലാവരും ഫിനിഷ് ചെയ്യുകയോ 30 ചോദ്യം കഴിയുകയോ ചെയ്താൽ റേസ് തീരും. ഫലത്തിൽ ദൂരവും മാർക്കും കാണാം.</li>' +
    '<li>ഒരു റൂമിൽ 2 മുതൽ 11 വരെ റേസർമാർ (അഡ്മിനെ എണ്ണില്ല). അറിയാത്ത നമ്പർ ഉള്ള ആളെ അഡ്മിന് നീക്കാം. സോളോയിൽ നിങ്ങൾക്ക് കാർ ഉണ്ട്, നിങ്ങൾ തന്നെ അഡ്മിൻ: കമ്പ്യൂട്ടർ കാറുകൾക്കും നിങ്ങൾ തീരുമാനം കൊടുക്കണം. സോളോയിൽ നമ്പർ വേണ്ട.</li>' +
    '<li>റേസ് നടക്കുമ്പോൾ ചാറ്റ് പൂട്ടിയിരിക്കും.</li></ul></details>';
}
function academyBtn() { return '<a class="btn gold academy" href="' + ACADEMY + '" target="_blank" rel="noopener">🎓 Zaman Smartphone Repair Academy-യിൽ ചേരൂ</a>'; }
function pickHomeSet(name) {
  if (!E.setPlayable(QS, name)) return;
  S.homeSet = name; LS.set('zrr_set', name);
  var bs = document.querySelectorAll('#home .setbtn');
  for (var i = 0; i < bs.length; i++) { var on = bs[i].dataset.set === name; bs[i].classList.toggle('sel', on); bs[i].textContent = (on ? '✓ ' : '') + bs[i].dataset.set; }
  var n = $('#soloSetNow'); if (n) n.textContent = name;
  toast('സെറ്റ്: ' + name);
}
function renderHome() {
  var ses = LS.get('zrr_session'), solo = LS.get('zrr_solo'), name = LS.get('zrr_name', '');
  var pre = (new URLSearchParams(location.search)).get('room') || '';
  if (!S.homeSet) S.homeSet = LS.get('zrr_set', null);
  if (!S.homeSet || !E.setPlayable(QS, S.homeSet)) S.homeSet = firstPlayable();
  var keepName = $('#nameIn') ? $('#nameIn').value : null, keepBots = $('#soloBots') ? $('#soloBots').value : null, keepPh = $('#phoneIn') ? $('#phoneIn').value : null, phone = LS.get('zrr_phone', '');
  var nb = LS.get('zrr_bots', 3);
  var h = '<div class="hero"><div class="heroCar">' + carSvg('#e53935', 120) + '</div><h1>ZAMAN <span>REPAIR RALLY</span></h1><p>സ്മാർട്ട്ഫോൺ ടെക്നോളജി ക്വിസ് കാർ റേസ് 🏁</p></div>';
  h += '<div class="card addq"><h3>📝 ചോദ്യം ചേർക്കുക</h3><p class="mut">പുതിയ ഓപ്ഷൻ ചോദ്യങ്ങളും ചിത്രങ്ങളും ചേർക്കാം. ' + (isAdmPhone() ? '🛡️ ഈ ഫോണിൽ അഡ്മിൻ തുറന്നിട്ടുണ്ട്.' : 'അഡ്മിൻ PIN വേണം.') + '</p>' + customProgress(true) + '<button class="btn gold" data-act="editor">📝 ചോദ്യം ചേർക്കുക / അഡ്മിൻ</button>' + (isAdmPhone() ? '<button class="btn sec" data-act="stand">🏆 സ്റ്റാൻഡിംഗ് (എല്ലാ കളികളിലെയും മാർക്ക്)</button>' : '') + '</div>';
  if (ses && ses.code && db) h += '<div class="card rejoin"><b>🔁 നിങ്ങളുടെ റൂം: ' + esc(ses.code) + '</b><button class="btn" data-act="rejoin">തിരികെ റേസിലേക്ക്</button><button class="btn sec sm" data-act="forget" style="margin-top:8px">മറക്കുക</button></div>';
  if (solo && solo.status === 'racing') h += '<div class="card rejoin"><b>🔁 സോളോ റേസ് പാതിയിലാണ്</b><button class="btn" data-act="resumeSolo">സോളോ തുടരുക</button></div>';
  h += '<div class="card joinf"><label class="lbl">നിങ്ങളുടെ പേര്</label><input id="nameIn" maxlength="20" placeholder="ഉദാ: അൻവർ" value="' + esc(name) + '">' +
    '<label class="lbl">മൊബൈൽ നമ്പർ (10 അക്കം)</label><input id="phoneIn" type="tel" inputmode="numeric" maxlength="14" autocomplete="tel-national" placeholder="ഉദാ: 98xxxxxxxx" value="' + esc(phone) + '">' +
    '<p class="small">റൂമിൽ റേസറായി കളിക്കാൻ പേരും നമ്പറും വേണം. ഇതേ നമ്പർ = ഇതേ ആൾ, ഫോൺ മാറിയാലും എല്ലാ കളികളിലെയും മാർക്ക് ഈ നമ്പറിൽ ചേരും. OTP ഇല്ല. നമ്പർ അഡ്മിന് മാത്രം കാണാം.' + (isAdmPhone() ? ' 🛡️ അഡ്മിന് നമ്പർ വേണ്ട (അഡ്മിന് കാർ ഇല്ല).' : '') + '</p>' +
    '<button class="btn" data-act="create">🏁 പുതിയ റേസ് റൂം ഉണ്ടാക്കുക</button>' +
    '<div class="or">അല്ലെങ്കിൽ</div><label class="lbl">റൂം കോഡ്</label><div class="row"><input id="codeIn" maxlength="6" placeholder="ABC123" value="' + esc(pre) + '" style="text-transform:uppercase"><button class="btn blue" data-act="join" style="margin:0;flex:none;width:auto">ജോയിൻ</button></div>' +
    '<button class="btn sec sm" data-act="joinSpec" style="margin-top:8px">👀 കാണിയായി മാത്രം ജോയിൻ</button></div>';
  h += '<div class="card"><h3>🎮 സോളോ റേസ് (പരീക്ഷിച്ചു നോക്കാൻ)</h3><p class="mut">പുതിയ എല്ലാ നിയമങ്ങളും ഉണ്ട്. നിങ്ങളുടെ കാറും കമ്പ്യൂട്ടർ കാറുകളും. നിങ്ങൾ തന്നെ അഡ്മിൻ: ഓരോ കാറിനും ഓരോ ചോദ്യത്തിലും ശരി / തെറ്റ് കൊടുക്കണം.</p>' +
    '<label class="lbl">കമ്പ്യൂട്ടർ കാറുകൾ (0–10)</label><select id="soloBots">' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (i) { return '<option value="' + i + '"' + (i === nb ? ' selected' : '') + '>' + i + (i === 10 ? ' (ആകെ 11 കാർ)' : '') + '</option>'; }).join('') + '</select>' +
    '<label class="lbl">ചോദ്യ സെറ്റ് (തൊട്ട് തിരഞ്ഞെടുക്കുക)</label>' + setPicker(S.homeSet, true, 'homeSet') + '<p class="small">തിരഞ്ഞെടുത്ത സെറ്റ്: <b id="soloSetNow">' + esc(S.homeSet || '') + '</b></p>' +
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
  h += '<div class="card"><h3>ചോദ്യ സെറ്റ്</h3>' + setPicker(r.set, admin, 'roomSet') + '</div>';
  if (admin) h += '<div class="card admnote"><p>🛡️ <b>നിങ്ങൾ അഡ്മിൻ. നിങ്ങൾക്ക് കാർ ഇല്ല</b>, നിങ്ങൾ കളിക്കില്ല; റേസ് നിയന്ത്രിക്കാൻ മാത്രം.</p><p class="small">റേസ് സമയത്ത് ട്രാക്കും «സ്ഥാനങ്ങൾ»-ഉം ഓരോരുത്തരുടെയും മാർക്കും നിങ്ങളുടെ സ്ക്രീനിൽ എപ്പോഴും കാണാം. ഉത്തരം അമർത്തിയ ക്രമത്തിൽ ഒരാളെ മാത്രം കാണിക്കും; അയാൾക്ക് തീരുമാനം കൊടുത്താൽ അടുത്ത ആൾ. അറിയാത്ത നമ്പർ ഉണ്ടെങ്കിൽ «നീക്കുക».</p></div><button class="btn gold" data-act="start"' + (racers.length < 2 ? ' disabled' : '') + '>🏁 റേസ് തുടങ്ങുക</button>' + (racers.length < 2 ? '<p class="small center">കുറഞ്ഞത് 2 റേസർമാർ വേണം (അഡ്മിനെ എണ്ണില്ല)</p>' : '');
  else if (!r.adm) h += '<div class="card wait">🛡️ അഡ്മിൻ ഇതുവരെ റൂമിൽ ഇല്ല. അഡ്മിൻ ജോയിൻ ചെയ്താലേ റേസ് തുടങ്ങൂ.' + (isAdmPhone() ? '<button class="btn" data-act="claimRoom">🛡️ ഞാൻ അഡ്മിൻ</button>' : '') + '</div>';
  else h += '<div class="card wait">⏳ അഡ്മിൻ (' + esc(nm(r.adm)) + ') റേസ് തുടങ്ങാൻ കാത്തിരിക്കുന്നു…</div>';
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
  if (c) { var q = Math.min(c.q, E.ROUNDS - 1); h = '<span class="lc">🏁 ലാപ്പ് ' + (Math.floor(q / E.CPS) + 1) + '/' + E.LAPS + ' · ചോദ്യം ' + Math.min(c.q + 1, E.ROUNDS) + '/' + E.ROUNDS + '</span>'; }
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
    el.innerHTML = '<div class="rbhead"><span>START</span><span>ലാപ്പ് 2</span><span>ലാപ്പ് 3</span><span>🏁</span></div>' + g.order.map(function (id) {
      var p = r.players[id] || {};
      return '<div class="lane' + (id === S.me ? ' me' : '') + '" data-id="' + esc(id) + '"><span class="ln">' + esc(p.name) + '</span><span class="lt"><i class="lm l1"></i><i class="lm l2"></i><span class="lcar">' + carSvg(col(p.col), 34) + '</span></span><span class="ls"></span></div>';
    }).join('');
  }
  el.classList.toggle('slide', !!slide);
  if (slide) void el.offsetWidth; // apply the old position first, then slide once
  g.order.forEach(function (id) {
    var row = el.querySelector('.lane[data-id="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]'); if (!row) return;
    var c = g.cars[id], pct = Math.max(0, Math.min(1, c.d / E.FINISH));
    row.querySelector('.lcar').style.left = 'calc(' + (pct * 100) + '% - ' + (pct * 34) + 'px)';
    row.querySelector('.ls').textContent = c.fin ? '🏁' + c.fin : c.pit ? '🔧' : String(c.d);
    row.classList.toggle('pit', !!c.pit);
  });
}
function renderLead() {
  var r = S.room, g = r.g, rank = E.ranking(r), prev = g.prank && g.prank.length ? g.prank : null;
  $('#lead').innerHTML = '<div class="leadh">സ്ഥാനങ്ങൾ</div><div class="leadg">' + rank.map(function (id, i) {
    var p = r.players[id] || {}, c = g.cars[id], ch = prev ? prev.indexOf(id) - i : 0;
    var arrow = ch > 0 ? '<b class="up">▲' + ch + '</b>' : ch < 0 ? '<b class="dn">▼' + (-ch) + '</b>' : '<b class="eq">–</b>';
    return '<div class="lr' + (id === S.me ? ' me' : '') + '"><span class="lp">' + (i + 1) + '</span>' + carSvg(col(p.col), 20) + '<span class="lnm">' + esc(p.name) + '</span><span class="ld">' + (c.fin ? '🏁' : c.d) + '</span>' + arrow + '</div>';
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
    key = 'q' + (c ? E.qkey(c) + ':' + (lr ? lr.n2 : 0) + ':' + c.fin : 'spec') + (done ? 'd' : '');
    if (S.panelKey === key) return;
    h = '';
    if (lr) { var xq = E.qOf(QS, lr.s + '|' + lr.i, lr.pm).q || { q: '', o: [] }, good = lr.k === 'ok' || lr.k === 'fix';
      h += '<div class="card lastres"><div class="resrow">' + speedoHtml(lr) + '<div class="resline ' + lr.k + '">' + resText(lr) + '</div></div>' + (!good && lr.c >= 0 ? '<div class="small">' + esc(xq.q) + '</div><div class="ra bad">നിങ്ങൾ: ' + esc(xq.o[lr.c]) + '</div><div class="ra good">ശരിയുത്തരം: ' + esc(xq.o[xq.a]) + '</div>' : '') + '</div>'; }
    if (mine) {
      var x = E.questionFor(r, S.me, QS);
      var tag = c.pit ? '<div class="tagline pit">🔧 പിറ്റ് സ്റ്റോപ്പ്: റിപ്പയർ ചോദ്യം. അഡ്മിൻ ശരി തന്നാൽ കാർ തിരികെ റേസിൽ</div>' : '<div class="tagline">ചോദ്യം ' + (c.q + 1) + '/' + E.ROUNDS + ' · സമയപരിധി ഇല്ല</div>';
      h += '<div class="card qcard">' + tag + '<div class="qhead nq"><button class="btn sec sm" data-act="speakQ">🗣️ വീണ്ടും കേൾക്കുക</button></div>';
      if (!done) h += qCard(x, 'answer');
      else h += qCard(x, 'view', (g.ans[S.me] || {}).i) + '<div class="wait waitp">✅ ഉത്തരം കിട്ടി.<br>⏳ അഡ്മിന്റെ അനുവാദം കാത്തിരിക്കുന്നു…<div class="small">അഡ്മിൻ ശരി തന്നാൽ നിങ്ങളുടെ കാർ മുന്നോട്ട് പോകും, ഉടൻ അടുത്ത ചോദ്യം വരും. മറ്റുള്ളവരെ കാത്തിരിക്കേണ്ട.</div></div>';
      h += '</div>';
    } else if (c && c.fin) h += '<div class="card wait">🏁 നിങ്ങൾ ഫിനിഷ് ചെയ്തു (സ്ഥാനം ' + c.fin + '). മറ്റുള്ളവർ ഓടുന്നു…</div>';
    else if (c) h += '<div class="card wait">30 ചോദ്യം കഴിഞ്ഞു. മറ്റുള്ളവർ ഓടുന്നു…</div>';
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
  return '<div class="card marks"><h3>⭐ മാർക്ക് (ഈ കളി)</h3><p class="small">ശരി കിട്ടിയ ക്രമത്തിൽ: 1-ആം ആൾ 5, 2-ആം 3, 3-ആം 2, ബാക്കി 1. തെറ്റ് = 0. റിപ്പയർ = 0.</p><table class="tbl mtbl"><tr><th>#</th><th>പേര്</th><th>ചോദ്യം</th><th>ചുവട്</th><th>⭐</th>' + (admin && !r.solo ? '<th></th>' : '') + '</tr>' + ids.map(function (id, i) {
    var p = r.players[id] || {}, c = g.cars[id], where = c.out ? 'നീക്കി' : c.fin ? '🏁' : c.pit ? '🔧 പിറ്റ്' : Math.min(c.q + 1, E.ROUNDS) + '/' + E.ROUNDS;
    return '<tr class="' + (id === S.me ? 'me' : '') + (c.out ? ' out' : '') + '"><td>' + (i + 1) + '</td><td><i class="dot" style="background:' + col(p.col) + '"></i>' + esc(p.name) + (p.bot ? ' 🤖' : '') + (admin && p.ph ? '<br><small class="ph">📱 ' + esc(phTxt(p.ph)) + '</small>' : '') + '</td><td>' + where + '</td><td>' + c.d + '</td><td><b>' + (c.mk || 0) + '</b></td>' +
      (admin && !r.solo ? '<td>' + (c.out ? '' : '<button class="btn sec sm kick" data-act="kick" data-id="' + esc(id) + '">നീക്കുക</button>') + '</td>' : '') + '</tr>';
  }).join('') + '</table></div>';
}
function renderAdmin() {
  var el = $('#adm'); if (!el) return;
  var r = S.room, g = r.g;
  if (!amAdmin() || g.phase !== 'q') { if (el.innerHTML) el.innerHTML = ''; S.admKey = ''; return; }
  var qu = E.queue(r), head = qu[0], myC = g.cars[S.me];
  // solo: the player is also racing; the next person's answer stays hidden while he is on the same question
  var hide = head && head !== S.me && myC && !E.isDone(myC) && !E.answered(r, S.me) && !myC.pit && !g.cars[head].pit && g.cars[head].q === myC.q;
  var key = g.seq + ':' + qu.join(',') + ':' + (head ? JSON.stringify(g.ans[head]) : '') + ':' + hide + ':' + g.order.map(function (id) { var c = g.cars[id]; return c.q + '.' + c.mk + '.' + c.pit + '.' + (c.out || 0); }).join(',');
  if (S.admKey === key) return; S.admKey = key;
  var h = '<div class="card admin"><div class="admh"><b>🛡️ അഡ്മിൻ · അടുത്ത ആൾ</b><span class="small">കാത്തിരിക്കുന്നവർ: <b id="qcount">' + qu.length + '</b></span></div>' +
    '<p class="small">ആദ്യം ഉത്തരം അമർത്തിയ ആളെ ആദ്യം കാണിക്കും. അയാൾക്ക് തീരുമാനം കൊടുത്താൽ ഉടൻ അടുത്ത ആൾ.</p>';
  if (!E.activeIds(r).length) h += '<p class="mut">എല്ലാ കാറുകളും കഴിഞ്ഞു.</p>';
  else if (!head) h += '<div class="nextp none">⏳ ഇപ്പോൾ ആരും ഉത്തരം അമർത്തി കാത്തിരിക്കുന്നില്ല. ഉത്തരം വന്നാൽ ഇവിടെ കാണും.</div>';
  else if (hide) h += '<div class="nextp none">ആദ്യം നിങ്ങളുടെ ഉത്തരം അമർത്തുക. അതിനു ശേഷം അടുത്ത ആളുടെ ഉത്തരം കാണാം.</div>';
  else {
    var p = r.players[head] || {}, c = g.cars[head], x = E.questionFor(r, head, QS), q = x.q || { o: [] }, an = g.ans[head], appOk = +an.i === q.a, nm2 = E.nextMarks(r, head);
    var slot = +(g.qm['q' + c.q] || 0) + 1;
    h += '<div class="nextp" data-id="' + esc(head) + '"><div class="npwho"><i class="dot big" style="background:' + col(p.col) + '"></i><b class="anm">' + esc(p.name) + (head === S.me ? ' (ഞാൻ)' : '') + (p.bot ? ' 🤖' : '') + '</b>' + (p.ph ? '<span class="ph">📱 ' + esc(phTxt(p.ph)) + '</span>' : '') + '</div>' +
      '<div class="npq">' + (x.pit ? '🔧 റിപ്പയർ ചോദ്യം (പിറ്റ് സ്റ്റോപ്പ്)' : 'ചോദ്യം ' + (c.q + 1) + '/' + E.ROUNDS) + ' · ⭐ ഇതുവരെ ' + (c.mk || 0) + ' മാർക്ക്</div>' +
      '<div class="admq">' + esc(q.q) + '<br>ആപ്പിലെ ശരിയുത്തരം: <b>' + esc(q.o[q.a]) + '</b></div>' +
      '<div class="ainfo">അമർത്തിയത്: <b>' + esc(q.o[an.i]) + '</b> ' + (appOk ? '<span class="tag okt">ആപ്പിൽ ശരി</span>' : '<span class="tag badt">ആപ്പിൽ തെറ്റ്</span>') + '</div>' +
      '<div class="small npm">' + (x.pit ? 'റിപ്പയർ: ശരി കൊടുത്താൽ കാർ തിരികെ ട്രാക്കിൽ, മാർക്ക് ഇല്ല.' : 'ശരി കൊടുത്താൽ: +5 ചുവട് · ⭐ ' + nm2 + ' മാർക്ക് (' + slotTxt(slot) + '). തെറ്റ് = 0, പിറ്റ് സ്റ്റോപ്പ്.') + '</div>' +
      '<div class="abtn"><button class="btn" data-act="mark" data-id="' + esc(head) + '" data-k="' + esc(x.key) + '" data-v="1">✅ ശരി, മുന്നോട്ട്</button><button class="btn red" data-act="mark" data-id="' + esc(head) + '" data-k="' + esc(x.key) + '" data-v="2">❌ തെറ്റ്, പിറ്റ് സ്റ്റോപ്പ്</button></div></div>';
    if (qu.length > 1) h += '<p class="small center">ഇതിനു ശേഷം ' + (qu.length - 1) + ' പേർ കൂടി കാത്തിരിക്കുന്നു (ഉത്തരം അമർത്തിയ ക്രമത്തിൽ വരും)</p>';
  }
  if (isAdmPhone() && !S.solo) h += '<button class="btn sec" data-act="addqRace">➕ ചോദ്യം ചേർക്കുക (ഈ റേസ് മാറില്ല)</button>';
  h += '</div>' + marksTable(r, true);
  el.innerHTML = h;
}
function resText(x) {
  if (x.k === 'ok') return (x.n ? '🔥 നൈട്രോ ബൂസ്റ്റ്! ' : '✅ അഡ്മിൻ: ശരി! ') + '+' + x.d + ' ചുവട്' + (x.o ? ' (ശരി കിട്ടിയവരിൽ ക്രമം ' + x.o + ')' : '') + (x.lo ? ' (ബാറ്ററി കുറവ്, വേഗം കുറഞ്ഞു)' : '') + (x.nn ? ' · നൈട്രോയ്ക്ക് ബാറ്ററി പോരാ' : '') + (x.mk ? ' · ⭐ +' + x.mk + ' മാർക്ക്' : '') + (x.fin ? ' · 🏁 ഫിനിഷ്! സ്ഥാനം ' + x.fin : '');
  if (x.k === 'wrong') return '💥 അഡ്മിൻ: തെറ്റ് (0 മാർക്ക്). ബ്രേക്ക്ഡൗൺ. കാർ പിറ്റ് സ്റ്റോപ്പിലേക്ക്';
  if (x.k === 'fix') return '🔧 റിപ്പയർ ശരിയായി! ബാറ്ററി ചാർജ് ചെയ്തു, കാർ തിരികെ റേസിൽ (റിപ്പയറിന് മാർക്ക് ഇല്ല)';
  if (x.k === 'pitfail') return '🔧 റിപ്പയർ: അഡ്മിൻ തെറ്റ് തന്നു. കാർ ഇനിയും പിറ്റിൽ';
  if (x.k === 'na') return '⏸️ ഈ ചോദ്യത്തിന് ഉത്തരം ഇല്ല. കാർ ഈ തവണ നിന്നു';
  return '';
}
function shortRes(x) { return x.k === 'ok' ? (x.n ? '🔥 +' : '+') + x.d + (x.fin ? ' 🏁' + x.fin : '') : x.k === 'wrong' ? '💥 തെറ്റ്' : x.k === 'na' ? '⏸️' : x.k === 'fix' ? '🔧 ശരിയായി' : '🔧 പിറ്റിൽ'; }
function renderResult() {
  var r = S.room, g = r.g, rank = g.rank || E.ranking(r), admin = E.isAdmin(r, S.me);
  $('#game').innerHTML = '';
  var pod = [1, 0, 2].map(function (k) {
    var id = rank[k]; if (!id) return '<div class="pod p' + (k + 1) + ' empty"></div>';
    var p = r.players[id] || {}, c = g.cars[id];
    return '<div class="pod p' + (k + 1) + '"><div class="pcar">' + carSvg(col(p.col), 70) + '</div><div class="pname">' + esc(p.name) + '</div><div class="pblock"><b>' + (k + 1) + '</b><small>' + (c.fin ? '🏁 ഫിനിഷ്' : c.d + ' ചുവട്') + '</small></div></div>';
  }).join('');
  var myPos = rank.indexOf(S.me) + 1;
  var h = '<div class="card center"><h2>🏆 റേസ് കഴിഞ്ഞു!</h2>' + (myPos ? '<p class="mut">നിങ്ങളുടെ സ്ഥാനം: <b>' + myPos + '/' + rank.length + '</b></p>' : '') + '<div class="podium">' + pod + '</div><div class="flagline">🏁🏁🏁</div></div>';
  h += '<div class="card"><h3>മുഴുവൻ ഫലം</h3><table class="tbl"><tr><th>#</th><th>കാർ</th><th>ദൂരം</th><th>ശരി</th><th>🔥</th><th>💥</th></tr>' + rank.map(function (id, i) {
    var p = r.players[id] || {}, c = g.cars[id];
    return '<tr' + (id === S.me ? ' class="me"' : '') + '><td>' + (i + 1) + '</td><td><i class="dot" style="background:' + col(p.col) + '"></i>' + esc(p.name) + '</td><td>' + (c.fin ? '🏁' : c.d) + '</td><td>' + c.ok + '</td><td>' + c.nit + '</td><td>' + c.brk + '</td></tr>';
  }).join('') + '</table></div>';
  h += '<div class="card"><h3>⭐ ഈ കളിയിലെ മാർക്ക്</h3><table class="tbl"><tr><th>#</th><th>പേര്</th><th>⭐ മാർക്ക്</th><th>ദൂരം</th></tr>' + E.marksRank(r).map(function (id, i) {
    var p = r.players[id] || {}, c = g.cars[id];
    return '<tr' + (id === S.me ? ' class="me"' : '') + '><td>' + (i + 1) + '</td><td><i class="dot" style="background:' + col(p.col) + '"></i>' + esc(p.name) + (admin && !S.solo && p.ph ? '<br><small class="ph">📱 ' + esc(phTxt(p.ph)) + '</small>' : '') + (c.out ? ' <small>(നീക്കി)</small>' : '') + '</td><td><b>' + (c.mk || 0) + '</b></td><td>' + (c.fin ? '🏁' : c.d) + '</td></tr>';
  }).join('') + '</table></div>';
  if (!S.solo && admin) {
    if (g.sv) h += '<div class="card ok">✅ ഈ കളിയിലെ മാർക്ക് ഓരോ ഫോൺ നമ്പറിന്റെയും സ്റ്റാൻഡിംഗിൽ ചേർത്തു.<button class="btn sec sm" data-act="stand" style="margin-top:8px">🏆 സ്റ്റാൻഡിംഗ് കാണുക</button></div>';
    else if (S.standErr) h += '<div class="card warn">സ്റ്റാൻഡിംഗിൽ ചേർക്കാൻ പറ്റിയില്ല: ' + esc(S.standErr) + '<button class="btn sm" data-act="saveStand" style="margin-top:8px">വീണ്ടും ശ്രമിക്കുക</button></div>';
    else h += '<div class="card wait">സ്റ്റാൻഡിംഗിൽ ചേർക്കുന്നു…</div>';
  } else if (!S.solo && g.sv) h += '<p class="small center">ഈ കളിയിലെ മാർക്ക് സ്റ്റാൻഡിംഗിൽ ചേർത്തു.</p>';
  h += reviewHtml(r);
  h += academyBtn();
  if (S.solo) h += '<button class="btn" data-act="solo">🔁 വീണ്ടും സോളോ റേസ് (പുതിയ ചോദ്യ ക്രമം)</button>';
  else if (admin) h += '<button class="btn" data-act="reset">🔁 വീണ്ടും റേസ് (ലോബിയിലേക്ക്)</button>';
  else h += '<div class="card wait">അഡ്മിൻ പുതിയ റേസ് തുടങ്ങാൻ കാത്തിരിക്കുക</div>';
  h += '<button class="btn sec" data-act="leave">ഹോമിലേക്ക്</button>';
  $('#result').innerHTML = h;
  if (!S.solo && admin && !g.sv && !S.standErr) saveStanding();
}
// ------------------------------------------------------------ cross-game standing (by phone number, admin only)
// Stored at rallyStand/{PIN hash}/ : only a phone that knows the admin PIN can read or write it, and the Firebase
// rules accept an addition only for a FINISHED room, exactly the marks that car earned, once per game.
function standPath() { return 'rallyStand/' + admHash(); }
function saveStanding(force) {
  var r = S.room; if (!r || S.solo || !db || !isAdmPhone() || r.status !== 'finished' || !r.g || r.g.sv || r.adm !== S.me) return;
  if (S.standBusy === r.code + r.createdAt && !force) return; S.standBusy = r.code + r.createdAt;
  var g = r.g, sp = standPath();
  db.ref(sp + '/p').once('value').then(function (snap) {
    var cur = snap.val() || {}, u = {}, n = 0;
    u[sp + '/g/' + r.code] = { t: r.createdAt };
    g.order.forEach(function (id) {
      var c = g.cars[id], p = r.players[id] || {}; if (!c || c.out || !E.validPh(c.ph)) return;
      var o = cur[c.ph] || {}; n++;
      u[sp + '/p/' + c.ph] = { n: String(p.name || '').slice(0, 20), m: (+o.m || 0) + (c.mk || 0), c: (+o.c || 0) + 1, lc: r.code, lp: id, lt: r.createdAt };
    });
    u[ROOMS + r.code + '/g/sv'] = 1;
    return db.ref().update(u).then(function () { toast('⭐ ' + n + ' പേരുടെ മാർക്ക് സ്റ്റാൻഡിംഗിൽ ചേർത്തു', true); });
  }).catch(function (e) { S.standErr = /permission/i.test(e && e.message) ? 'Firebase നിയമം പുതുക്കിയിട്ടില്ല / നേരത്തെ ചേർത്തു / PIN മാറി' : 'ഇന്റർനെറ്റ് പ്രശ്നം'; S.standBusy = null; render(); });
}
function openStanding() {
  if (!isAdmPhone()) { S.view = 'editor'; if (S.room) leave(); render(); return toast('സ്റ്റാൻഡിംഗ് കാണാൻ അഡ്മിൻ PIN വേണം'); }
  if (S.room) { if (S.room.status === 'racing' && !confirm('റൂം വിട്ട് സ്റ്റാൻഡിംഗ് കാണണോ?')) return; leave(); }
  S.view = 'stand'; S.stand = null; S.standLoadErr = ''; render();
  db.ref(standPath() + '/p').once('value').then(function (s) { S.stand = s.val() || {}; if (S.view === 'stand') render(); })
    .catch(function (e) { S.standLoadErr = /permission/i.test(e && e.message) ? 'Firebase നിയമം പുതുക്കിയിട്ടില്ല അല്ലെങ്കിൽ PIN മാറി' : 'ഇന്റർനെറ്റ് പ്രശ്നം'; if (S.view === 'stand') render(); });
  try { window.scrollTo(0, 0); } catch (e) {}
}
function renderStanding() {
  var h = '<div class="row edtop"><button class="btn sec sm" data-act="home">← ഹോം</button><h2>🏆 സ്റ്റാൻഡിംഗ്</h2></div>';
  h += '<div class="card"><p class="small">എല്ലാ റൂം കളികളിലെയും മാർക്ക്, ഫോൺ നമ്പർ അനുസരിച്ച് (ഇതേ നമ്പർ = ഇതേ ആൾ). ഓരോ കളി കഴിയുമ്പോഴും അഡ്മിൻ ഫോൺ തനിയെ ചേർക്കും. സോളോ കളികൾ ഇതിൽ ഇല്ല. അഡ്മിന് മാത്രം കാണാം.</p></div>';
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

// ------------------------------------------------------------ question editor (admin, from the home screen)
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
    return '<div class="pg"><div class="pgt"><span>' + esc(x.name) + '</span><b>' + Math.min(x.count, E.SET_SIZE) + '/' + E.SET_SIZE + (x.ok ? ' · ✓ കളിക്കാം' : ' · ഉടൻ വരുന്നു') + '</b></div><div class="pgb"><i style="width:' + pct + '%"></i></div></div>';
  }).join('') + (short ? '' : '<p class="small">OPTIONAL QUESTIONS 1, 2 മാറില്ല. പുതിയ ചോദ്യങ്ങൾ 3-ൽ ചേരും. ഒരു സെറ്റിൽ 30 തികഞ്ഞാൽ അടുത്തത് തനിയെ അടുത്ത സെറ്റിലേക്ക്. 30 തികഞ്ഞ സെറ്റ് മാത്രമേ കളിക്കാൻ പറ്റൂ.</p>') + '</div>';
}
function edReset() { S.ed.skipKeep = true; S.ed.editId = null; S.ed.editN = 0; S.ed.hadImg = false; S.ed.img = null; S.ed.imgChanged = false; S.ed.a = -1; S.ed.q = ''; S.ed.o = ['', '', '', '']; }
function edKeep() { // keep what is typed when the page re-renders
  var q = $('#edQ'); if (!q) return; S.ed.q = q.value; S.ed.o = [0, 1, 2, 3].map(function (k) { return ($('#edO' + k) || {}).value || ''; });
  var ch = document.querySelector('input[name=edA]:checked'); S.ed.a = ch ? +ch.value : -1;
}
function renderEditor() {
  if (!S.ed.o) edReset();
  if (S.ed.skipKeep) S.ed.skipKeep = false; else if ($('#edQ')) edKeep();
  var h = '<div class="row edtop"><button class="btn sec sm" data-act="home">← ഹോം</button><h2>📝 ചോദ്യം ചേർക്കുക</h2></div>';
  if (!db) h += '<div class="card warn">ഇന്റർനെറ്റ് വേണം.</div>';
  else if (S.qErr) h += '<div class="card warn">Firebase നിയമം (rules) ഇനിയും പുതുക്കിയിട്ടില്ല. പുതിയ database.rules.json Firebase console-ൽ Publish ചെയ്താലേ ചോദ്യം ചേർക്കാനും അഡ്മിൻ തുറക്കാനും പറ്റൂ.</div>';
  if (!isAdmPhone()) {
    h += '<div class="card"><h3>🛡️ അഡ്മിൻ തുറക്കുക</h3><p class="mut">ചോദ്യം ചേർക്കാനും റേസിൽ ശരി / തെറ്റ് കൊടുക്കാനും അഡ്മിൻ PIN വേണം.</p>' +
      '<label class="lbl">അഡ്മിൻ PIN</label><input id="pinIn" type="password" autocomplete="current-password" placeholder="PIN"><button class="btn" data-act="admUnlock">തുറക്കുക</button></div>' +
      '<details class="card"><summary><b>ആദ്യമായാണോ? PIN ഉണ്ടാക്കുക</b></summary><p class="small">ഒരു തവണ മാത്രം. ആദ്യം ഉണ്ടാക്കുന്ന PIN ആണ് അഡ്മിൻ PIN. കുറഞ്ഞത് 6 അക്കം / അക്ഷരം. ആർക്കും പറയരുത്, ചാറ്റിലും എഴുതരുത്.</p>' +
      '<label class="lbl">പുതിയ PIN</label><input id="pinNew1" type="password" autocomplete="new-password"><label class="lbl">PIN വീണ്ടും</label><input id="pinNew2" type="password" autocomplete="new-password"><button class="btn gold" data-act="admCreate">PIN ഉണ്ടാക്കുക</button></details>';
    $('#editor').innerHTML = h; return;
  }
  var nx = E.nextCustomSet(S.cq || {}), editing = !!S.ed.editId;
  h += '<button class="btn sec" data-act="stand">🏆 സ്റ്റാൻഡിംഗ് (എല്ലാ കളികളിലെയും മാർക്ക്)</button>';
  h += '<div class="card"><h3>സെറ്റുകൾ</h3>' + customProgress(false) + '</div>';
  h += edFormHtml(editing, nx);
  // list of questions in one set
  var sets = customList().filter(function (x) { return x.count; });
  if (sets.length) {
    if (!sets.some(function (x) { return x.n === S.ed.set; })) S.ed.set = sets[sets.length - 1].n;
    var m = (S.cq || {})[S.ed.set] || {}, ids = Object.keys(m).sort();
    h += '<div class="card"><h3>ചേർത്ത ചോദ്യങ്ങൾ</h3><div class="row wrap">' + sets.map(function (x) { return '<button class="setbtn' + (x.n === S.ed.set ? ' sel' : '') + '" data-act="edSet" data-n="' + x.n + '">സെറ്റ് ' + x.n + ' (' + x.count + ')</button>'; }).join('') + '</div>' +
      ids.map(function (id, k) { var q = m[id] || {}, o = q.o || [];
        return '<div class="edq"><div class="edqh"><b>' + (k + 1) + '.</b> ' + (q.img ? '🖼️ ' : '') + esc(q.q) + '</div><div class="small">ശരി: ' + esc(o[q.a]) + '</div><div class="row"><button class="btn sec sm" data-act="edEdit" data-n="' + S.ed.set + '" data-id="' + esc(id) + '">✏️ മാറ്റുക</button><button class="btn sec sm" data-act="edDel" data-n="' + S.ed.set + '" data-id="' + esc(id) + '">🗑️ മായ്ക്കുക</button></div></div>';
      }).join('') + '</div>';
  }
  h += '<details class="card"><summary><b>🛡️ അഡ്മിൻ ക്രമീകരണം</b></summary><p class="small">ഈ ഫോണിൽ അഡ്മിൻ തുറന്നിരിക്കുന്നു. മറ്റൊരു ഫോണിൽ അതേ PIN നൽകി തുറക്കാം.</p>' +
    '<label class="lbl">പുതിയ PIN</label><input id="pinCh1" type="password" autocomplete="new-password"><label class="lbl">പുതിയ PIN വീണ്ടും</label><input id="pinCh2" type="password" autocomplete="new-password"><button class="btn sec" data-act="admChange">PIN മാറ്റുക</button>' +
    '<button class="btn sec" data-act="admLock">🔒 ഈ ഫോണിൽ അഡ്മിൻ പൂട്ടുക</button></details>';
  $('#editor').innerHTML = h;
}
function edFormHtml(editing, nx) {
  var h = '';
  h += '<div class="card edform"><h3>' + (editing ? '✏️ ചോദ്യം മാറ്റുക (' + esc(E.optName(S.ed.editN)) + ')' : '➕ പുതിയ ചോദ്യം') + '</h3>' +
    (editing ? '' : '<p class="small">ഇത് പോകുന്നത്: <b>' + esc(nx ? nx.name : '') + '</b> (' + ((nx ? nx.count : 0) + 1) + '/' + E.SET_SIZE + ')</p>') +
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
    '<button class="btn" data-act="edSave" id="edSaveBtn">💾 സേവ് ചെയ്യുക</button>' + (editing ? '<button class="btn sec" data-act="edCancel">റദ്ദാക്കുക</button>' : '') + '</div>';
  return h;
}
// add a question during a race (admin): the same form in a sheet; the running race keeps its questions
function openRaceEditor() { if (!isAdmPhone()) return toast('അഡ്മിൻ PIN വേണം'); edReset(); S.sheet = 'addq'; renderSheet(); }
function closeSheet() { S.sheet = null; var sh = $('#sheet'); sh.hidden = true; sh.innerHTML = ''; edReset(); }
function renderSheet() {
  if (S.sheet !== 'addq') return;
  if (S.ed.skipKeep) S.ed.skipKeep = false; else if ($('#edQ')) edKeep();
  var nx = E.nextCustomSet(S.cq || {}), sh = $('#sheet'), top = sh.firstChild ? sh.firstChild.scrollTop : 0;
  sh.innerHTML = '<div class="sheetin edsheet"><div class="row sheeth"><h3>➕ ചോദ്യം ചേർക്കുക</h3><button class="btn sec sm" data-act="sheetClose">✕ അടയ്ക്കുക</button></div>' +
    '<p class="small">റേസ് നടക്കുമ്പോഴും ചേർക്കാം. <b>ഇപ്പോഴത്തെ റേസിലെ ചോദ്യങ്ങൾ മാറില്ല</b>; പുതിയ ചോദ്യം അടുത്ത സെറ്റിലേക്ക് പോകും (30 തികഞ്ഞാലേ ആ സെറ്റ് കളിക്കാൻ പറ്റൂ).</p>' + customProgress(true) + edFormHtml(false, nx) + '</div>';
  sh.hidden = false; sh.firstChild.scrollTop = top;
}
function edRefresh() { if (S.sheet) renderSheet(); else render(); }
function edSave() {
  edKeep(); var e = S.ed, q = (e.q || '').replace(/\s+/g, ' ').trim(), o = e.o.map(function (x) { return String(x || '').replace(/\s+/g, ' ').trim(); });
  if (!q) return toast('ചോദ്യം എഴുതുക');
  if (o.some(function (x) { return !x; })) return toast('4 ഉത്തരവും എഴുതുക');
  if (!(e.a >= 0 && e.a <= 3)) return toast('ശരിയുത്തരത്തിന് ടിക്ക് ഇടുക');
  if (S.edBusy) return;
  var nx = E.nextCustomSet(S.cq || {}), n = e.editId ? e.editN : nx.n, id = e.editId || db.ref('rallyQ').push().key;
  var hasImg = e.imgChanged ? !!e.img : !!e.hadImg;
  var u = {}; u['rallyQ/' + n + '/' + id] = { q: q, o: o, a: e.a, t: TS(), img: hasImg ? id : null }; u['rallyProof/' + id] = proof();
  if (e.imgChanged) u['rallyImg/' + id] = e.img || null;
  S.edBusy = true; var btn = $('#edSaveBtn'); if (btn) { btn.disabled = true; btn.textContent = 'സേവ് ചെയ്യുന്നു…'; }
  db.ref().update(u).then(function () {
    S.edBusy = false; if (e.imgChanged && e.img) S.img[id] = e.img; else if (e.imgChanged) delete S.img[id];
    var cnt = Object.keys((S.cq || {})[n] || {}).length;
    toast('സേവ് ചെയ്തു: ' + E.optName(n) + ' (' + cnt + '/' + E.SET_SIZE + ')' + (cnt >= E.SET_SIZE && !e.editId ? ' · സെറ്റ് തികഞ്ഞു, ഇനി അടുത്ത സെറ്റ്' : ''), true);
    S.ed.set = n; if (S.sheet) { closeSheet(); return; } edReset(); render();
  }).catch(function (er) { S.edBusy = false; if (btn) { btn.disabled = false; btn.textContent = '💾 സേവ് ചെയ്യുക'; } admFail(er); });
}
function edEdit(n, id) {
  var q = ((S.cq || {})[n] || {})[id]; if (!q) return;
  edReset(); S.ed.editId = id; S.ed.editN = n; S.ed.q = q.q; S.ed.o = (q.o || []).slice(0, 4); S.ed.a = +q.a; S.ed.hadImg = !!q.img;
  S.panelKey = ''; render(); try { $('.edform').scrollIntoView(); } catch (e) {}
}
function edDel(n, id) {
  if (!confirm('ഈ ചോദ്യം മായ്ക്കണോ?')) return;
  var u = {}; u['rallyQ/' + n + '/' + id] = null; u['rallyImg/' + id] = null; u['rallyProof/' + id] = proof();
  db.ref().update(u).then(function () { toast('മായ്ച്ചു', true); if (S.ed.editId === id) edReset(); render(); }).catch(admFail);
}
document.addEventListener('change', function (ev) {
  if (!ev.target || ev.target.id !== 'edFile' || !ev.target.files || !ev.target.files[0]) return;
  edKeep(); toast('ചിത്രം ചെറുതാക്കുന്നു…', true);
  compressImg(ev.target.files[0]).then(function (d) { S.ed.img = d; S.ed.imgChanged = true; edRefresh(); toast('ചിത്രം തയ്യാർ (' + Math.round(d.length * 0.75 / 1024) + ' kB)', true); })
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
  else if (a === 'roomSet') dispatch({ type: 'setSet', set: b.dataset.set });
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
  else if (a === 'claimRoom') { S.claimFailed = false; claimRoom(); }
  else if (a === 'editor') { S.view = 'editor'; render(); try { window.scrollTo(0, 0); } catch (e) {} }
  else if (a === 'home') { S.view = 'home'; render(); try { window.scrollTo(0, 0); } catch (e) {} }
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
