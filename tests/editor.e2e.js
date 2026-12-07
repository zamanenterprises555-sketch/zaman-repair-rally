// Custom questions v4 (admin): PIN, add MCQ with phone image, legacy questions get slots, set 3 fills to 30 (hard stop), then set 4; images seen by another phone.
const H = require('./_h'); const { ok } = H; const FX = __dirname + '/fixtures/';
(async () => {
  await H.rest('DELETE', '', undefined, true); // fresh: no PIN yet
  const b = await H.browser(); const p = await H.phone(b);
  await p.goto(H.BASE); await p.waitForTimeout(1000);
  await p.click('[data-act=editor]'); await p.waitForSelector('#pinIn');
  ok(!(await p.$('#edQ')), 'question form locked without the admin PIN');
  await H.shot(p, 'v4-ed-10-editor-pin.png');
  await p.fill('#pinIn', 'wrong-pin-0'); await p.click('[data-act=admUnlock]'); await p.waitForTimeout(800);
  ok(!(await p.$('#edQ')), 'wrong PIN (before any PIN exists) does not open');
  await p.click('#editor details.card summary'); await p.fill('#pinNew1', H.TEST_PIN); await p.fill('#pinNew2', H.TEST_PIN); await p.click('[data-act=admCreate]');
  await p.waitForSelector('.tiles', { timeout: 8000 }); ok(true, 'PIN created, admin menu open');
  await p.click('[data-act=view][data-v=qs]'); await p.waitForSelector('#edQ', { timeout: 8000 }); ok(true, 'questions page open');
  ok(await p.evaluate(() => !JSON.stringify(localStorage).includes('test-pin-123')), 'the PIN itself is not stored on the phone (only its hash)');
  // a second phone cannot create another PIN, wrong PIN refused, right PIN works
  const q2 = await H.phone(b); await q2.goto(H.BASE); await q2.click('[data-act=editor]'); await q2.waitForSelector('#pinIn');
  await q2.click('#editor details.card summary'); await q2.fill('#pinNew1', 'other-pin-99'); await q2.fill('#pinNew2', 'other-pin-99'); await q2.click('[data-act=admCreate]'); await q2.waitForTimeout(1000);
  ok(!(await q2.$('#edQ')), 'a second phone cannot replace the admin PIN');
  // question with image
  const imgNote = await p.textContent('.warnimg'); ok(/ജീവനുള്ള/.test(imgNote) && /കുട്ടികൾ/.test(imgNote), 'warning: no images of living beings (people, children, animals)');
  await p.setInputFiles('#edFile', FX + 'resistor.jpg'); await p.waitForSelector('#edPrev', { timeout: 8000 });
  const sz = await p.evaluate(() => ZRR.S.ed.img.length); ok(sz < 150000, 'phone image compressed to ' + Math.round(sz * 0.75 / 1024) + ' kB JPEG');
  await p.fill('#edQ', 'ചിത്രത്തിൽ കാണുന്ന കമ്പോണന്റ് ഏത്?'); for (const [k, v] of ['റെസിസ്റ്റർ', 'കപ്പാസിറ്റർ', 'ഡയോഡ്', 'ട്രാൻസിസ്റ്റർ'].entries()) await p.fill('#edO' + k, v);
  await p.check('input[name=edA][value="0"]');
  await H.shot(p, 'v4-ed-11-add-question-image.png', true);
  await p.click('[data-act=edSave]'); await p.waitForFunction(() => (ZRR.S.cq[3] && Object.keys(ZRR.S.cq[3]).length === 1), null, { timeout: 8000 });
  ok(true, 'saved to OPTIONAL QUESTIONS 3 (1/30)');
  // validation
  await p.fill('#edQ', 'ടെസ്റ്റ്'); await p.click('[data-act=edSave]'); await p.waitForTimeout(400);
  ok(/4 ഉത്തരവും/.test(await p.textContent('#toast')), 'needs all 4 options');
  await p.fill('#edQ', ''); await p.evaluate(() => document.activeElement.blur());
  // seed 28 more as OLD (v3, no slot) questions with admin proof -> 29; the admin app must give them slots (nothing deleted)
  const k = H.hash(H.TEST_PIN), u = {};
  for (let i = 2; i <= 29; i++) { const id = '-T' + String(i).padStart(3, '0'); u['rallyQ/3/' + id] = { q: 'ടെസ്റ്റ് ചോദ്യം ' + i + ': ഇത് ഏത്?', o: ['ഒന്ന്', 'രണ്ട്', 'മൂന്ന്', 'നാല്'], a: i % 4, t: { '.sv': 'timestamp' }, img: i % 3 ? id : null }; if (i % 3) u['rallyImg/' + id] = 'data:image/jpeg;base64,' + require('fs').readFileSync(FX + 'diode.jpg').toString('base64'); u['rallyProof/' + id] = { k, t: { '.sv': 'timestamp' } }; }
  const seeded = await H.rest('PATCH', '', u, true); ok(seeded.ok, 'seeded 28 old-style questions (made before v4)');
  await p.waitForFunction(() => Object.keys(ZRR.S.cq[3] || {}).length === 29, null, { timeout: 8000 });
  for (let i = 0; i < 40; i++) { const v = (await H.rest('GET', 'rallyQ/3')).v || {}; if (Object.values(v).every(x => x.sl != null)) break; await p.waitForTimeout(250); }
  const q3v = (await H.rest('GET', 'rallyQ/3')).v, s3 = (await H.rest('GET', 'rallySlot/3')).v || {};
  ok(Object.keys(q3v).length === 29 && Object.values(q3v).every(x => x.sl != null) && Object.keys(s3).length === 29 && Object.entries(q3v).every(([id, x]) => s3[x.sl] === id), 'old questions migrated: all 29 kept and each got its own slot');
  ok(/29\/30 · ✓ 5\/6 കളി തയ്യാർ/.test(await p.textContent('#editor')), 'set 3 shows 29/30 · 5/6 games ready');
  ok(/OPTIONAL QUESTIONS 3<\/b> \(30\/30\)/.test(await p.innerHTML('#editor')), 'next question goes to set 3 as number 30');
  await H.shot(p, 'v4-ed-12-set3-29-of-30.png');
  // home picker: set 3 not playable yet
  const q3 = await H.phone(b); await q3.goto(H.BASE); await q3.waitForTimeout(1500);
  await q3.click('[data-act=homeSet][data-set="OPTIONAL QUESTIONS 3"]'); await q3.waitForTimeout(300);
  ok((await q3.$$('#home .gmbtn:not(.off)')).length === 5 && (await q3.$$('#home .gmbtn.off')).length === 1 && /4\/5/.test(await q3.textContent('#home .gmbtn.off')), 'another phone: set 3 with 29 questions: games 1-5 can be chosen, game 6 (4/5) greyed');
  // 30th with an image via the app
  await p.setInputFiles('#edFile', FX + 'diode.jpg'); await p.waitForSelector('#edPrev');
  await p.fill('#edQ', 'ഈ ചിഹ്നം ഏത് കമ്പോണന്റിന്റേതാണ്?'); for (const [k2, v] of ['ഡയോഡ്', 'റെസിസ്റ്റർ', 'കോയിൽ', 'ഫ്യൂസ്'].entries()) await p.fill('#edO' + k2, v); await p.check('input[name=edA][value="0"]');
  await p.click('[data-act=edSave]'); await p.waitForFunction(() => Object.keys(ZRR.S.cq[3] || {}).length === 30, null, { timeout: 8000 });
  await p.waitForTimeout(400);
  ok(/30\/30 · ✓ 6\/6 കളി തയ്യാർ/.test(await p.textContent('#editor')), 'set 3 full: 30/30, 6/6 games ready');
  ok(/OPTIONAL QUESTIONS 4<\/b> \(1\/30\)/.test(await p.innerHTML('#editor')), 'the next question goes to set 4 automatically');
  await H.shot(p, 'v4-ed-13-set3-playable-set4-next.png');
  // add one to set 4
  await p.fill('#edQ', 'ബാറ്ററി കപ്പാസിറ്റി അളക്കുന്ന യൂണിറ്റ്?'); for (const [k2, v] of ['mAh', 'Ohm', 'Hz', 'dB'].entries()) await p.fill('#edO' + k2, v); await p.check('input[name=edA][value="0"]');
  await p.click('[data-act=edSave]'); await p.waitForFunction(() => Object.keys(ZRR.S.cq[4] || {}).length === 1, null, { timeout: 8000 }); ok(true, '31st question saved in set 4');
  // hard stop: a 31st question straight into set 3 is refused by the rules (slot 0-29 all taken)
  const x31 = await H.rest('PATCH', '', { 'rallyQ/3/-X31': { q: 'x', o: ['a', 'b', 'c', 'd'], a: 0, t: { '.sv': 'timestamp' }, sl: '30' }, 'rallySlot/3/30': '-X31', 'rallyProof/-X31': { k, t: { '.sv': 'timestamp' } } });
  const x31b = await H.rest('PATCH', '', { 'rallyQ/3/-X32': { q: 'x', o: ['a', 'b', 'c', 'd'], a: 0, t: { '.sv': 'timestamp' }, sl: '5' }, 'rallySlot/3/5': '-X32', 'rallyProof/-X32': { k, t: { '.sv': 'timestamp' } } });
  ok(!x31.ok && !x31b.ok, 'set 3 cannot get a 31st question (no slot 30, slot 5 taken)');
  // edit + delete
  await p.click('[data-act=edSet][data-n="3"]'); await p.waitForTimeout(200);
  const firstId = await p.evaluate(() => Object.keys(ZRR.S.cq[3]).sort()[0]);
  await p.click(`[data-act=edEdit][data-id="${firstId}"]`); await p.waitForTimeout(800);
  ok((await p.inputValue('#edQ')).includes('ചിത്രത്തിൽ'), 'edit loads the question');
  await p.fill('#edQ', 'ചിത്രത്തിൽ കാണുന്ന കമ്പോണന്റ് ഏതാണ്?'); await p.click('[data-act=edSave]'); await p.waitForTimeout(1200);
  const ev = (await H.rest('GET', 'rallyQ/3/' + firstId)).v; ok(ev.q.includes('ഏതാണ്') && ev.img === firstId && ev.sl != null, 'edit saved, image and slot kept');
  // the other phone sees set 3 playable and the image
  await q3.waitForTimeout(800); await q3.reload(); await q3.waitForTimeout(1500);
  ok(!!(await q3.$('[data-set="OPTIONAL QUESTIONS 3"]')), 'another phone: set 3 playable');
  await q3.click('[data-set="OPTIONAL QUESTIONS 3"]'); await q3.waitForTimeout(300); ok((await q3.$$('#home .gmbtn.off')).length === 0, 'another phone: all 6 games of set 3 can be chosen'); await q3.fill('#nameIn', 'സിയാദ്'); await q3.selectOption('#soloBots', '2'); await q3.click('[data-act=solo]');
  let found = false;
  for (let r = 0; r < 8 && !found; r++) {
    await H.until(q3, s => s.phase === 'q' && s.car && s.car.q === r, 12000);
    const hasImg = await q3.evaluate(() => { const x = ZRR.E.questionFor(ZRR.S.room, ZRR.S.me, ZRR.qs()); return !!(x.q && x.q.img); });
    if (hasImg) { await q3.waitForFunction(() => { const i = document.querySelector('.qcard .qimg img'); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 8000 }); found = true; await H.shot(q3, 'v4-ed-14-race-image-question.png'); break; }
    const me = await q3.evaluate(() => ZRR.S.me);
    await q3.click(`[data-act=ans][data-i="${await H.correct(q3)}"]`); await q3.waitForTimeout(200);
    await q3.click(`[data-act=mark][data-id="${me}"][data-v="1"]`); await q3.waitForTimeout(300);
  }
  ok(found, 'race on set 3 shows the uploaded image on another phone');
  // delete
  await p.click(`[data-act=edSet][data-n="4"]`); await p.waitForTimeout(200); p.once('dialog', d => d.accept());
  const id4 = await p.evaluate(() => Object.keys(ZRR.S.cq[4])[0]); await p.click(`[data-act=edDel][data-id="${id4}"]`); await p.waitForTimeout(1200);
  ok(!(await H.rest('GET', 'rallyQ/4')).v && !(await H.rest('GET', 'rallySlot/4')).v, 'admin deleted the set-4 question; its slot is free');
  await p.click('[data-act=view][data-v=editor]'); await p.waitForSelector('.tiles');
  // lock on this phone
  await p.click('#editor summary >> text=അഡ്മിൻ ക്രമീകരണം'); p.once('dialog', d => d.accept()); await p.click('[data-act=admLock]'); await p.waitForSelector('#pinIn'); ok(true, 'admin locked again on this phone');
  await p.fill('#pinIn', H.TEST_PIN); await p.click('[data-act=admUnlock]'); await p.waitForSelector('.tiles', { timeout: 8000 }); ok(true, 'unlock with the PIN');
  const errs = [].concat(p.errs, q3.errs); ok(errs.length === 0, 'no page errors ' + JSON.stringify(errs));
  await b.close(); H.done();
})();
