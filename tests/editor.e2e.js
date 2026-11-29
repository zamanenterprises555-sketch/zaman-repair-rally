// Custom questions v3: PIN, add MCQ with phone image, set 3 fills to 30, then set 4; images seen by another phone.
const H = require('./_h'); const { ok } = H; const FX = __dirname + '/fixtures/';
(async () => {
  await H.rest('DELETE', '', undefined, true); // fresh: no PIN yet
  const b = await H.browser(); const p = await H.phone(b);
  await p.goto(H.BASE); await p.waitForTimeout(1000);
  await p.click('[data-act=editor]'); await p.waitForSelector('#pinIn');
  ok(!(await p.$('#edQ')), 'question form locked without the admin PIN');
  await H.shot(p, 'v3-10-editor-pin.png');
  await p.fill('#pinIn', 'wrong-pin-0'); await p.click('[data-act=admUnlock]'); await p.waitForTimeout(800);
  ok(!(await p.$('#edQ')), 'wrong PIN (before any PIN exists) does not open');
  await p.click('#editor details.card summary'); await p.fill('#pinNew1', H.TEST_PIN); await p.fill('#pinNew2', H.TEST_PIN); await p.click('[data-act=admCreate]');
  await p.waitForSelector('#edQ', { timeout: 8000 }); ok(true, 'PIN created, editor open');
  ok(await p.evaluate(() => !JSON.stringify(localStorage).includes('test-pin-123')), 'the PIN itself is not stored on the phone (only its hash)');
  // a second phone cannot create another PIN, wrong PIN refused, right PIN works
  const q2 = await H.phone(b); await q2.goto(H.BASE); await q2.click('[data-act=editor]'); await q2.waitForSelector('#pinIn');
  await q2.click('#editor details.card summary'); await q2.fill('#pinNew1', 'other-pin-99'); await q2.fill('#pinNew2', 'other-pin-99'); await q2.click('[data-act=admCreate]'); await q2.waitForTimeout(1000);
  ok(!(await q2.$('#edQ')), 'a second phone cannot replace the admin PIN');
  // question with image
  const imgNote = await p.textContent('.warnimg'); ok(/മനുഷ്യരുടെയോ മൃഗങ്ങളുടെയോ/.test(imgNote), 'warning: no images of people or animals');
  await p.setInputFiles('#edFile', FX + 'resistor.jpg'); await p.waitForSelector('#edPrev', { timeout: 8000 });
  const sz = await p.evaluate(() => ZRR.S.ed.img.length); ok(sz < 150000, 'phone image compressed to ' + Math.round(sz * 0.75 / 1024) + ' kB JPEG');
  await p.fill('#edQ', 'ചിത്രത്തിൽ കാണുന്ന കമ്പോണന്റ് ഏത്?'); for (const [k, v] of ['റെസിസ്റ്റർ', 'കപ്പാസിറ്റർ', 'ഡയോഡ്', 'ട്രാൻസിസ്റ്റർ'].entries()) await p.fill('#edO' + k, v);
  await p.check('input[name=edA][value="0"]');
  await H.shot(p, 'v3-11-add-question-image.png', true);
  await p.click('[data-act=edSave]'); await p.waitForFunction(() => (ZRR.S.cq[3] && Object.keys(ZRR.S.cq[3]).length === 1), null, { timeout: 8000 });
  ok(true, 'saved to OPTIONAL QUESTIONS 3 (1/30)');
  // validation
  await p.fill('#edQ', 'ടെസ്റ്റ്'); await p.click('[data-act=edSave]'); await p.waitForTimeout(400);
  ok(/4 ഉത്തരവും/.test(await p.textContent('#toast')), 'needs all 4 options');
  await p.fill('#edQ', '');
  // seed 28 more as the admin (same write the app makes) -> 29
  const k = H.hash(H.TEST_PIN), u = {};
  for (let i = 2; i <= 29; i++) { const id = '-T' + String(i).padStart(3, '0'); u['rallyQ/3/' + id] = { q: 'ടെസ്റ്റ് ചോദ്യം ' + i + ': ഇത് ഏത്?', o: ['ഒന്ന്', 'രണ്ട്', 'മൂന്ന്', 'നാല്'], a: i % 4, t: { '.sv': 'timestamp' }, img: i % 3 ? id : null }; if (i % 3) u['rallyImg/' + id] = 'data:image/jpeg;base64,' + require('fs').readFileSync(FX + 'diode.jpg').toString('base64'); u['rallyProof/' + id] = { k, t: { '.sv': 'timestamp' } }; }
  const seeded = await H.rest('PATCH', '', u); ok(seeded.ok, 'seeded 28 questions with admin proof');
  await p.waitForFunction(() => Object.keys(ZRR.S.cq[3] || {}).length === 29, null, { timeout: 8000 });
  ok(/29\/30 · ഉടൻ വരുന്നു/.test(await p.textContent('#editor')), 'set 3 shows 29/30 ഉടൻ വരുന്നു');
  ok(/OPTIONAL QUESTIONS 3<\/b> \(30\/30\)/.test(await p.innerHTML('#editor')), 'next question goes to set 3 as number 30');
  await H.shot(p, 'v3-12-set3-29-of-30.png');
  // home picker: set 3 not playable yet
  const q3 = await H.phone(b); await q3.goto(H.BASE); await q3.waitForTimeout(1500);
  ok(!(await q3.$('[data-set="OPTIONAL QUESTIONS 3"]')) && /OPTIONAL QUESTIONS 3 · ഉടൻ വരുന്നു \(29\/30\)/.test(await q3.textContent('#home')), 'another phone: set 3 «ഉടൻ വരുന്നു (29/30)»');
  // 30th with an image via the app
  await p.setInputFiles('#edFile', FX + 'diode.jpg'); await p.waitForSelector('#edPrev');
  await p.fill('#edQ', 'ഈ ചിഹ്നം ഏത് കമ്പോണന്റിന്റേതാണ്?'); for (const [k2, v] of ['ഡയോഡ്', 'റെസിസ്റ്റർ', 'കോയിൽ', 'ഫ്യൂസ്'].entries()) await p.fill('#edO' + k2, v); await p.check('input[name=edA][value="0"]');
  await p.click('[data-act=edSave]'); await p.waitForFunction(() => Object.keys(ZRR.S.cq[3] || {}).length === 30, null, { timeout: 8000 });
  await p.waitForTimeout(400);
  ok(/30\/30 · ✓ കളിക്കാം/.test(await p.textContent('#editor')), 'set 3 full: 30/30 ✓ കളിക്കാം');
  ok(/OPTIONAL QUESTIONS 4<\/b> \(1\/30\)/.test(await p.innerHTML('#editor')), 'the next question goes to set 4 automatically');
  await H.shot(p, 'v3-13-set3-playable-set4-next.png');
  // add one to set 4
  await p.fill('#edQ', 'ബാറ്ററി കപ്പാസിറ്റി അളക്കുന്ന യൂണിറ്റ്?'); for (const [k2, v] of ['mAh', 'Ohm', 'Hz', 'dB'].entries()) await p.fill('#edO' + k2, v); await p.check('input[name=edA][value="0"]');
  await p.click('[data-act=edSave]'); await p.waitForFunction(() => Object.keys(ZRR.S.cq[4] || {}).length === 1, null, { timeout: 8000 }); ok(true, '31st question saved in set 4');
  // edit + delete
  await p.click('[data-act=edSet][data-n="3"]'); await p.waitForTimeout(200);
  const firstId = await p.evaluate(() => Object.keys(ZRR.S.cq[3]).sort()[0]);
  await p.click(`[data-act=edEdit][data-id="${firstId}"]`); await p.waitForTimeout(800);
  ok((await p.inputValue('#edQ')).includes('ചിത്രത്തിൽ'), 'edit loads the question');
  await p.fill('#edQ', 'ചിത്രത്തിൽ കാണുന്ന കമ്പോണന്റ് ഏതാണ്?'); await p.click('[data-act=edSave]'); await p.waitForTimeout(1200);
  ok((await H.rest('GET', 'rallyQ/3/' + firstId)).v.q.includes('ഏതാണ്') && (await H.rest('GET', 'rallyQ/3/' + firstId)).v.img === firstId, 'edit saved, image kept');
  // the other phone sees set 3 playable and the image
  await q3.waitForTimeout(800); await q3.reload(); await q3.waitForTimeout(1500);
  ok(!!(await q3.$('[data-set="OPTIONAL QUESTIONS 3"]')), 'another phone: set 3 playable');
  await q3.click('[data-set="OPTIONAL QUESTIONS 3"]'); await q3.fill('#nameIn', 'സിയാദ്'); await q3.selectOption('#soloBots', '2'); await q3.click('[data-act=solo]');
  let found = false;
  for (let r = 0; r < 6 && !found; r++) {
    const s = await H.until(q3, s => s.phase === 'q' && s.r === r, 12000);
    const hasImg = await q3.evaluate(() => { const x = ZRR.E.questionFor(ZRR.S.room, ZRR.S.me, ZRR.qs()); return !!(x.q && x.q.img); });
    if (hasImg) { await q3.waitForFunction(() => { const i = document.querySelector('.qimg img'); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 8000 }); found = true; await H.shot(q3, 'v3-14-race-image-question.png'); break; }
    const a = await H.correct(q3); await q3.click(`[data-act=ans][data-i="${a}"]`);
    await q3.evaluate(() => { const g = ZRR.S.room.g; g.order.forEach(id => { if (ZRR.S.room.players[id].bot && !ZRR.E.answered(ZRR.S.room, id)) { const x = ZRR.E.questionFor(ZRR.S.room, id, ZRR.qs()); ZRR.dispatch({ type: 'answer', pid: id, i: x.q.a, t: 1, at: Date.now() }, true); } }); });
    await q3.waitForTimeout(200); await q3.click('[data-act=markApp]'); await q3.waitForTimeout(300); await q3.click('[data-act=resolve]');
  }
  ok(found, 'race on set 3 shows the uploaded image on another phone');
  // delete
  await p.click(`[data-act=edSet][data-n="4"]`); await p.waitForTimeout(200); p.once('dialog', d => d.accept());
  const id4 = await p.evaluate(() => Object.keys(ZRR.S.cq[4])[0]); await p.click(`[data-act=edDel][data-id="${id4}"]`); await p.waitForTimeout(1200);
  ok(!(await H.rest('GET', 'rallyQ/4')).v, 'admin deleted the set-4 question');
  // lock on this phone
  await p.click('#editor summary >> text=അഡ്മിൻ ക്രമീകരണം'); p.once('dialog', d => d.accept()); await p.click('[data-act=admLock]'); await p.waitForSelector('#pinIn'); ok(true, 'admin locked again on this phone');
  await p.fill('#pinIn', H.TEST_PIN); await p.click('[data-act=admUnlock]'); await p.waitForSelector('#edQ', { timeout: 8000 }); ok(true, 'unlock with the PIN');
  const errs = [].concat(p.errs, q3.errs); ok(errs.length === 0, 'no page errors ' + JSON.stringify(errs));
  await b.close(); H.done();
})();
