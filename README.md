# Zaman Repair Rally 🏁

A calm car-racing quiz game that teaches smartphone technology, made for **Zaman Smartphone Repair Academy, Valanchery**.
It's free to host and run: GitHub Pages for the site and the free Firebase Spark plan (Realtime Database) for the rooms and chat.

**Live:** https://zamanenterprises555-sketch.github.io/zaman-repair-rally/

## v4.2.1 · റേസിനിടയിൽ റൂം ഏറ്റെടുക്കുക
- 👑 സൂപ്പർ അഡ്മിന് (അൻവർ) ലോബിയിൽ മാത്രമല്ല, **റേസ് നടക്കുമ്പോഴും** «👑 ഈ റൂം ഞാൻ ഏറ്റെടുക്കാം» കാണും. ഏറ്റെടുത്താൽ ഇപ്പോഴത്തെ അഡ്മിന് ഇനി ശരി / തെറ്റ് കൊടുക്കാൻ പറ്റില്ല; സമയവും ക്യൂവും അതുപോലെ തുടരും; സ്കോർ കാർഡ് അൻവറുടെ ലിസ്റ്റിലേക്ക് വരും. (Firebase rules മാറ്റേണ്ടതില്ല.)
- Tests: `tests/takeover.e2e.js`.

## v4.2 · 👑 സൂപ്പർ അഡ്മിൻ + 🛡️ അഡ്മിൻമാർ + ഒരു സമയം ഒരു ഉത്തരം
- **👑 സൂപ്പർ അഡ്മിൻ = അൻവർ മാത്രം.** പഴയ അഡ്മിൻ PIN ഇപ്പോൾ സൂപ്പർ അഡ്മിൻ PIN. «👑 സൂപ്പർ അഡ്മിൻ PIN മാറ്റുക» വഴി പുതിയ PIN ഇടാം; മാറ്റിയാൽ പഴയ PIN ഒരു ഫോണിലും പ്രവർത്തിക്കില്ല (പഴയ PIN ഉള്ള ഫോൺ തുറക്കുമ്പോൾ തന്നെ പൂട്ടും).
- **🛡️ അഡ്മിൻമാർ** (സൂപ്പർ അഡ്മിന് മാത്രം): പേര് + ഫോൺ + അവരുടെ സ്വന്തം PIN (ഒരിക്കൽ മാത്രം കാണും, Firebase-ൽ hash മാത്രം). «🔑 പുതിയ PIN», «❌ ഒഴിവാക്കുക». ഒഴിവാക്കിയാൽ / PIN മാറ്റിയാൽ പഴയ PIN ഉടൻ നിൽക്കും (Firebase rules തന്നെ തടയും).
- അഡ്മിൻ ലോഗിൻ: «📝 ചോദ്യം ചേർക്കുക / ലോഗിൻ» → «📱 ഫോൺ + PIN ലോഗിൻ».
- അഡ്മിന് പറ്റുന്നത്: റൂം ഉണ്ടാക്കുക, റേസ് തുടങ്ങുക, ശരി / തെറ്റ്, 🏆 വിജയി, ▶ അടുത്ത കളി, അവർ നടത്തിയ കളികളുടെ സ്കോർ കാർഡ്, അൻവർ കൊടുത്ത സെറ്റിൽ ചോദ്യം ഉണ്ടാക്കൽ (അൻവർ അംഗീകരിക്കണം). പറ്റാത്തത്: ചോദ്യം അംഗീകരിക്കൽ, ആളെ ചേർക്കൽ / നീക്കൽ, സെറ്റ് കൊടുക്കൽ, സൂപ്പർ PIN, സൂപ്പർ അഡ്മിൻ റൂം ഏറ്റെടുക്കൽ.
- **ഒരു സമയം ഒരു ഉത്തരം:** അഡ്മിൻ സ്ക്രീനിൽ ഉത്തരം അമർത്തിയ ക്രമത്തിൽ ഒരാൾ മാത്രം. അയാളുടെ സമയം (= കളിക്കാരൻ എടുത്ത സമയം) അത് സ്ക്രീനിൽ വന്നപ്പോൾ മുതൽ. തീരുമാനം / സമയം കഴിഞ്ഞ് പിറ്റ് ആയാൽ അടുത്ത ആൾ, അയാളുടെ സമയം അപ്പോൾ മുതൽ. മാർക്ക് 5/3/2/1 ഉത്തരം അമർത്തിയ ക്രമത്തിൽ തന്നെ. (സമയം കഴിഞ്ഞുള്ള പിറ്റിന് അഡ്മിൻ ആപ്പ് തുറന്നിരിക്കണം.)

### v4.2 technical notes
- Super admin = `rallyAdmin/h` (unchanged, `zrr-admin-v3|PIN`). PIN change also moves `rallyAd/{hash}`; a phone with an old hash is locked on boot (`rallyProof/u{pid}` write refused).
- Sub-admins: `rallyAd/{superHash}/{phone} = {n, ah, t}` (super only), `rallyAdI/{ah} = {ph, n}` (read by key, write needs `rallyProof/ad`), `ah = sha256('zrr-subadm-v42|' + phone + '|' + PIN)`. Proof `rallySProof/{id} = {k: ah, p: phone, d?: pid, t: now}` is accepted only while `rallyAdI/{k}/ph === p`, so removing the admin kills the PIN at once. The same phone + PIN also gets a normal maker record (`rallyMk` / `rallyMkI`), so their questions go to `rallyPend` for approval.
- Rooms: `sa = 1` = held by the super admin (only a super proof can set it; a sub-admin cannot claim such a room). A sub-admin claims / decides with `rallySProof/r{CODE}` / `m{CODE}` where `d === room.adm`.
- Verify queue: rooms made with the v4.2 rules carry `vq = 1` (set only at creation). `g/ans/{id}/sh` = server time the answer was shown on the admin phone (written once, by the room admin proof). Deadline = `sh + (at − qa)`; ശരി needs `sh`; rules late check `now <= sh + at − qa + 2000`. A decision stamps the next answer's `sh` in the same update.
- Score cards of sub-admins: `rallyCardsA/{ah}/{key}` (+ `st`, `gk` for the standing). The super app reads them with its own cards and adds each game once to `rallyStand` (guard key `g/{CODE}_{startAt}`, card flag `sd`). On remove the cards move to `rallyCards/{superHash}`.
- Before the v4.2 rules are published the app works as v4.1 (no sub-admins, old timing); it detects the rules by reading `rallyAdI/000…`.
- Tests: `tests/rules.test.js` (v4.2 section), `tests/engine.test.js` (vq), `tests/admins.e2e.js`, `tests/subcards.e2e.js`, `tests/takeover.e2e.js` (v4.2.1).

## v4.1 · കളി = 5 ചോദ്യം (ലളിതമായി)
- ഓരോ സെറ്റിലും 30 ചോദ്യം = **6 കളി**, ഓരോ കളിയിലും **5 ചോദ്യം**: കളി 1 = ചോദ്യം 1-5, കളി 2 = 6-10 … കളി 6 = 26-30 (കസ്റ്റം സെറ്റിൽ സ്ലോട്ട് നമ്പർ അനുസരിച്ച്; OPTIONAL QUESTIONS 1, 2 ഉം).
- റൂം / സോളോ തുടങ്ങുമ്പോൾ ആദ്യം **സെറ്റ്**, പിന്നെ **കളി 1-6**. 5 ചോദ്യം തികയാത്ത കളി ചാരനിറം, തിരഞ്ഞെടുക്കാൻ പറ്റില്ല. സെറ്റിന് 30 തികയണമെന്നില്ല.
- കളിക്കാരൻ 5 ചോദ്യം കഴിഞ്ഞാൽ പൂർത്തിയായി. മറ്റെല്ലാം പഴയതുപോലെ (🏆 വിജയി ബട്ടൺ, സ്കോർ കാർഡ് (ഇപ്പോൾ സെറ്റ് + കളി നമ്പർ), സമയം, മാർക്ക് = ചുവട്, സ്റ്റാൻഡിംഗ്).
- **▶ അടുത്ത കളി:** കളി കഴിഞ്ഞാൽ അഡ്മിൻ ഇത് അമർത്തും → അതേ റൂമിൽ, അതേ കോഡ്, ലോബി അതേ സെറ്റിലെ അടുത്ത കളിയിൽ തുറക്കും (വേണമെങ്കിൽ സെറ്റ് / കളി മാറ്റാം). 🏆 കിട്ടി പുറത്തായ കളിക്കാരുടെ ഫോൺ തനിയെ തിരികെ വരും (കോഡ് വീണ്ടും അടിക്കേണ്ട). കളി തുടങ്ങേണ്ടത് അഡ്മിൻ.

### v4.1 technical notes
- Game g = positions 5(g-1)…5g-1 (custom set: `rallyQ/{set}/{id}/sl`, old questions without `sl` get the same free positions in id order; built-in sets: array position). Playable = all 5 present and multiple choice (`Engine.gamePlayable`). A race stores `g.gm`, `g.set`, and each car `rn = 5` (cars made before v4.1 have no `rn` and keep 30). Room field `gm` = chosen game.
- Repair (pit) questions come from complete games of the other sets (else other games of the set, else the game itself), max 60 stored.
- Next game = `reset` action (finished → lobby, `g` cleared, `gm` = next playable game of the set or the admin's choice). Winners' phones keep their room listener and send `join` when the room is back in the lobby.
- Score card: `rallyCards/{hash}/{key} = {t, code, set, gm, rows}`. Standing is added once per game (`rallyStand/{hash}/g/{CODE}_{startAt}` is the guard).
- **No Firebase rules change** (`database.rules.json` is identical to v4.0.0). The old once-per-room standing check cannot allow a 2nd game of one room, so for the standing the admin app adds the same admin PIN proof (`rallyProof/pin`) that the PIN change uses; only a phone that knows the admin PIN hash can do that. Tested in `tests/rules.test.js` and `tests/games.e2e.js`.

## കളിയുടെ നിയമം (v4.0.0) · ലളിതമായി
- 🛡️ **അഡ്മിൻ (അൻവർ) കളിക്കില്ല, അഡ്മിന് കാർ ഇല്ല.** അഡ്മിൻ റൂം തുറക്കും, റേസ് തുടങ്ങും, ഉത്തരങ്ങൾക്ക് തീരുമാനം കൊടുക്കും.
- റൂമിൽ റേസറാകാൻ **പേരും 10 അക്ക മൊബൈൽ നമ്പറും** വേണം (OTP ഇല്ല). ഇതേ നമ്പർ = ഇതേ ആൾ.
- കളിക്കാർക്ക് ഉത്തരം അമർത്താൻ **സമയപരിധി ഇല്ല**. ചോദ്യം വന്നതു മുതൽ ഉത്തരം അമർത്തുന്നതു വരെ എടുത്ത സമയം (T) = അഡ്മിന് തീരുമാനിക്കാനുള്ള സമയം. അഡ്മിൻ സ്ക്രീനിൽ ഓരോ ഉത്തരത്തിനും ⏱️ കൗണ്ട്ഡൗൺ. T കഴിഞ്ഞാൽ കാർ തനിയെ 🔧 പിറ്റ് സ്റ്റോപ്പിൽ; വൈകി «ശരി» അമർത്തിയാൽ Firebase സ്വീകരിക്കില്ല.
- ⭐ **ഒരേ ഒരു സ്കോർ: മാർക്ക് = ചുവട്.** ഓരോ ചോദ്യത്തിലും ശരി കിട്ടിയ ക്രമത്തിൽ 5, 3, 2, ബാക്കി 1. തെറ്റ് = 0. റിപ്പയർ = 0. 🔥 നൈട്രോ +3, 🔋 ബാറ്ററി കുറവ് −1 (രണ്ടിലും ഒരുപോലെ). സ്റ്റാൻഡിംഗും ഇതേ മാർക്ക്.
- 🏁 **ഫിനിഷ് ലൈൻ ഇല്ല.** 30 ചോദ്യം കഴിഞ്ഞാൽ ആൾ പൂർത്തിയായി. അഡ്മിൻ «🏆 വിജയി – റൂമിൽ നിന്ന് നീക്കുക» അമർത്തുന്ന ക്രമത്തിൽ സ്ഥാനം 1, 2, 3… എല്ലാവരും കഴിഞ്ഞാൽ സ്കോർ കാർഡ് തനിയെ സേവ് (തീയതി, സമയം, റൂം കോഡ്). അഡ്മിന് മാത്രം: «📜 പഴയ സ്കോർ കാർഡുകൾ».
- ✍️ **ചോദ്യം ഉണ്ടാക്കുന്നവർ**: അഡ്മിൻ പേരും നമ്പറും ചേർത്ത് അവർക്ക് വേറെ PIN കൊടുക്കും. അവർ നമ്പർ + PIN കൊണ്ട് ലോഗിൻ ചെയ്ത്, അഡ്മിൻ കൊടുത്ത സെറ്റിൽ മാത്രം ചോദ്യം ചേർക്കും. അഡ്മിൻ അംഗീകരിച്ചാലേ ചോദ്യം റേസിൽ വരൂ. ഒരു സെറ്റിൽ 30 മാത്രം.
- സോളോ: നിങ്ങൾ തന്നെ അഡ്മിൻ, സമയപരിധി ഇല്ല, ഇതേ മാർക്ക്. സോളോ മാർക്ക് സ്റ്റാൻഡിംഗിൽ ചേരില്ല.

## Game rules (v4.0.0)
- Multiplayer room with a 6-character code. **2 to 11 racers** (the admin is not counted); anyone else joins as a spectator. Racers need a name and a 10-digit Indian mobile number (starts 6-9, no OTP).
- **The room admin (PIN phone) has no car.** Opens/claims the room, starts, decides answers, removes players, presses the winner button.
- (v4.1: a race is one **game of 5 questions** of a set; below was written for 30.) A race was **30 questions** (3 laps × 10), shuffled per race. **No answer timer for players.**
- **Admin queue, one person at a time,** earliest press first, across question numbers. Two admin phones: the first tap stands.
- **Verify window (server time):** T = question shown (`qa`) → answer pressed (`at`). The admin gets the same T from the press, shown as a countdown for the head of the queue and for everyone waiting. When T runs out the admin's app sends the car to the pit automatically (only while the admin's app is open); a late «ശരി» is refused by the Firebase rules (2 s network grace). A very fast answer gives a very short window.
- **One score: marks = steps.** Per checkpoint question, among those marked ശരി in press order: 1st 5, 2nd 3, 3rd 2, then 1. Wrong = 0, repair = 0. Nitro (3 straight correct) +3, low battery (< 20 %) −1 (minimum 1) — both change marks and steps equally. Standings use the same number.
- **No finish line.** A player is complete after 30 questions. The admin presses «🏆 വിജയി – റൂമിൽ നിന്ന് നീക്കുക»; places follow press order and the player leaves the room (their phone shows the place). After the last player the score card (place, name, marks, phone) is shown and saved automatically to `rallyCards` with date, time and room code; marks are also added to the standing. Admin-only list: «📜 പഴയ സ്കോർ കാർഡുകൾ», newest first.
- **Solo** keeps working: you are the admin (self-approve), same scoring, no verify window; ends when every car has used its 30 questions; places by marks.
- Battery, nitro, laps, repair questions as before.

## Question makers (v4)
- Admin → «👥 ചോദ്യം ഉണ്ടാക്കുന്നവർ» → «➕ പുതിയ ആളെ ചേർക്കുക»: name + 10-digit phone + a 6-digit maker PIN (random, editable; **not** the admin PIN). The PIN is shown once with a WhatsApp link to send it. Only a salted hash is stored (`sha256('zrr-maker-v4|'+phone+'|'+PIN)`).
- Forgotten PIN: «🔑 പുതിയ PIN». Remove: «🗑️ നീക്കുക» (their phone is logged out at once). Unlimited makers can work at the same time.
- Assign a set: tick makers → pick «സെറ്റ് N» → «✓ ടിക്ക് ചെയ്തവർക്ക് സെറ്റ് കൊടുക്കുക». A maker can add only into that set.
- Makers: Home → «📝 ചോദ്യം ചേർക്കുക / ലോഗിൻ» → phone + PIN. They see only their own questions (pending / approved), can edit or delete only their own. Editing an approved question sends it back to pending and frees its slot. Makers cannot open rooms as admin, decide answers or see standings/score cards.
- Admin → «⏳ അംഗീകരിക്കാനുള്ള ചോദ്യങ്ങൾ»: every pending question with who sent it; «✅ അംഗീകരിക്കുക», «✏️ മാറ്റുക», «🗑️ മായ്ക്കുക». Only approved questions count toward 30 and are played.
- **Hard stop at 30 per set:** an approved question takes a slot `rallySlot/{set}/{0..29}` in the same write; the rules allow a slot only if it is empty, so two approvals at once can never make 31.

## Admin (PIN lock)
- Home → **«📝 ചോദ്യം ചേർക്കുക / ലോഗിൻ»** (once unlocked: «🛡️ അഡ്മിൻ», a menu of tiles: approvals, makers, questions/sets, standing, old score cards). First time: «ആദ്യമായാണോ? PIN ഉണ്ടാക്കുക» (at least 6 characters, only the first PIN created is accepted). Later: type the PIN → «തുറക്കുക». The phone then shows 🛡️ and stays admin until «ഈ ഫോണിൽ അഡ്മിൻ പൂട്ടുക». The same PIN opens admin on another phone. «PIN മാറ്റുക» changes it.
- The PIN is never stored anywhere: the phone keeps its SHA-256 hash, Firebase keeps the hash at `rallyAdmin/h` (not readable by anyone). Every admin write includes `rallyProof/{id} = {k: hash, t: now}` in the same update and the rules accept it only if `k` matches.
- An admin-unlocked phone that creates or joins a room becomes that room's admin automatically (`rallyRooms/{CODE}/adm`, which the rules allow to change only with the PIN proof). Only the room admin can pick the set, start, decide each answer (one at a time), remove a player and reset. The admin phone never has a car. A room without the admin waits.
- Forgot the PIN: Firebase console → Realtime Database → Data → delete `rallyAdmin`, then create a new PIN in the app.

## Custom questions
- Admin page: question text, 4 options, tick the correct one, optional image from the phone (compressed to max 800 px JPEG, about 100 kB). Warning shown: no images of people or animals. Edit and delete are there too.
- Admin → «📝 ചോദ്യങ്ങൾ / സെറ്റുകൾ»: the admin's own questions are approved at once. New questions go to **OPTIONAL QUESTIONS 3**; when a set has 30 the next ones go automatically to 4, 5, …. A set is playable only with 30 questions (otherwise «ഉടൻ വരുന്നു (n/30)»). Sets 1 and 2 (questions.js) never change.
- Stored in Firebase (free Spark plan): approved `rallyQ/{set}/{id}` (text, `sl` slot, `by`/`bn` = maker phone/name), pending `rallyPend/{set}/{id}` and `rallyImg/{id}` (image as a JPEG data URL, because Firebase Storage needs the paid Blaze plan for new projects). Every phone reads them, so a room's players all see the same questions and images. Size: about 3 MB per 30-image set; Spark gives 1 GB stored and 10 GB/month download (≈ 2.5 MB per player per image-set race).

## Files
| File | What |
|---|---|
| `questions.js` | Exactly the same file as Zaman Cricket Quiz (not edited) |
| `engine.js` | Pure race rules, used by both Solo and multiplayer (Firebase transactions) |
| `app.js` | UI (race bar, leaderboard, speedometer), rooms, chat, speech, Web Audio engine sounds, solo computer cars |
| `database.rules.json` | Merged Firebase rules: cricket `rooms`/`chat` unchanged, plus `rallyRooms`/`rallyChat` |
| `sw.js`, `manifest.json` | PWA (network-first, works offline after the first visit) |
| `tests/` | `engine.test.js` (node), `rules.test.js` (Firebase emulator), plus `solo.e2e.js`, `editor.e2e.js`, `multi.e2e.js`, `eleven.e2e.js`, `games.e2e.js` (Playwright, 390×844, emulator) |

## Firebase
Data lives under `rallyRooms/{CODE}`, `rallyChat/{CODE}`, `rallyQ/`, `rallyImg/`, `rallyAdmin/`, `rallyProof/`, `rallyStand/`, separate from the cricket quiz's `rooms/` and `chat/` (whose rules are unchanged). Rooms are version 6 (`v: 6`); older app rooms are refused.
**Security (v4):** a car's marks (`g/cars/{id}/mk`) can change only in the same write as a new admin decision id (`dk`), the admin PIN proof `rallyProof/m{CODE}` and a waiting answer, at most +8 per decision (5 + nitro 3), steps always equal marks, and a ശരി only inside the verify window; a car's phone cannot change during a race. The standing lives at `rallyStand/{PIN hash}/` (only a phone that knows the PIN can read/write it); an addition is accepted only for a finished room, only that car's exact marks, to that car's phone, once per game. Changing the PIN moves the standing to the new hash. Room data (names, numbers) is readable by anyone who has the room code (no Firebase Auth), and rooms are deleted after 24 h.
The rules allow no listing, single-room reads, at most 11 racers, chat locked during a question, and deleting rooms only after 24 h. The app removes rooms older than 24 h automatically.

**v4 data (new paths, nothing old deleted):** `rallyMk/{admin hash}/{phone}` makers (admin only), `rallyMkI/{maker hash}` login lookup by key, `rallyMProof/m{phone}_…` maker proofs, `rallyPend/` pending questions, `rallySlot/` the 30 slots per set, `rallyCards/{admin hash}/` score cards. Questions made before v4 (no `sl`) stay valid; the admin's app gives them slots automatically the first time it is opened (nothing deleted). Rooms are now version 6 (`v: 6`); older rooms/apps are refused. Changing the admin PIN moves the standing, makers and score cards to the new hash.

**v4.0.0 needs the new rules published first:** Firebase console → project zaman-6587f → Realtime Database → Rules → paste the whole `database.rules.json` → Publish. Until then the app shows a "rules not published" warning and rooms, makers and score cards do not work (Solo works).
