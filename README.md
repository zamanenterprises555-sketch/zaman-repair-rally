# Zaman Repair Rally 🏁

A calm car-racing quiz game that teaches smartphone technology, made for **Zaman Smartphone Repair Academy, Valanchery**.
It's free to host and run: GitHub Pages for the site and the free Firebase Spark plan (Realtime Database) for the rooms and chat.

**Live:** https://zamanenterprises555-sketch.github.io/zaman-repair-rally/

## കളിയുടെ നിയമം (v3.2.0) · ലളിതമായി
- 🛡️ **അഡ്മിൻ (അൻവർ) കളിക്കില്ല, അഡ്മിന് കാർ ഇല്ല.** അഡ്മിൻ റൂം തുറക്കും, റേസ് തുടങ്ങും, ഉത്തരങ്ങൾക്ക് തീരുമാനം കൊടുക്കും. റേസ് മുഴുവൻ ട്രാക്കും «സ്ഥാനങ്ങൾ»-ഉം മാർക്കും അഡ്മിന്റെ സ്ക്രീനിൽ കാണാം.
- റൂമിൽ റേസറാകാൻ **പേരും 10 അക്ക മൊബൈൽ നമ്പറും** വേണം (6, 7, 8, 9 ൽ തുടങ്ങണം, OTP ഇല്ല). ഇതേ നമ്പർ = ഇതേ ആൾ. അറിയാത്ത നമ്പർ ഉള്ള ആളെ അഡ്മിന് «നീക്കുക».
- ഉത്തരം അമർത്തിയാൽ കാർ നീങ്ങില്ല, «അനുവാദം കാത്തിരിക്കുന്നു». സമയപരിധി ഇല്ല.
- അഡ്മിൻ സ്ക്രീനിൽ **ഒരാളെ മാത്രം** കാണിക്കും: കാത്തിരിക്കുന്നവരിൽ ആദ്യം ഉത്തരം അമർത്തിയ ആളെ (പേര്, നമ്പർ, ചോദ്യം, അമർത്തിയത്, ആപ്പിൽ ശരിയോ തെറ്റോ). «✅ ശരി, മുന്നോട്ട്» / «❌ തെറ്റ്, പിറ്റ് സ്റ്റോപ്പ്» കൊടുത്താൽ ഉടൻ അടുത്ത ആൾ വരും. അതുകൊണ്ട് പിന്നീട് അമർത്തിയ ആൾ മുന്നിൽ കയറില്ല.
- ശരി = ആ കാർ മാത്രം +5 ചുവട്, അയാൾക്ക് ഉടൻ അടുത്ത ചോദ്യം. തെറ്റ് = പിറ്റ് സ്റ്റോപ്പ്, റിപ്പയർ ചോദ്യം; റിപ്പയറിന് ശരി കിട്ടിയാൽ തിരികെ ട്രാക്കിൽ (നീങ്ങില്ല), പിന്നെ അടുത്ത ചോദ്യം.
- ⭐ **മാർക്ക്**: ഓരോ ചോദ്യത്തിലും ശരി കിട്ടിയ ക്രമത്തിൽ 5, 3, 2, ബാക്കി 1. തെറ്റ് = 0 (ക്രമത്തിൽ എണ്ണില്ല). റിപ്പയർ = 0. കളി കഴിഞ്ഞാൽ ഓരോ നമ്പറിന്റെയും ആകെ മാർക്കിൽ (സ്റ്റാൻഡിംഗ്) തനിയെ ചേരും. സ്റ്റാൻഡിംഗ് അഡ്മിന് മാത്രം (ഹോം → 🏆 സ്റ്റാൻഡിംഗ്, PIN വേണം).
- റേസ് നടക്കുമ്പോഴും അഡ്മിന് «➕ ചോദ്യം ചേർക്കുക». ഇപ്പോഴത്തെ റേസിലെ ചോദ്യങ്ങൾ മാറില്ല; പുതിയത് അടുത്ത സെറ്റിലേക്ക് (30 തികഞ്ഞാലേ കളിക്കാം).
- സോളോ പഴയതുപോലെ: നിങ്ങളുടെ കാറും കമ്പ്യൂട്ടർ കാറുകളും, നിങ്ങൾ തന്നെ അഡ്മിൻ, നമ്പർ വേണ്ട. സോളോ മാർക്ക് സ്റ്റാൻഡിംഗിൽ ചേരില്ല.

## Game rules (v3.2.0)
- Multiplayer room with a 6-character code. **2 to 11 racers** (the admin is not counted); anyone else joins as a spectator. Auto-rejoin when you reopen the app, plus a personal rejoin link.
- **Racers need a name and a 10-digit Indian mobile number** (starts 6-9, no OTP). The number is the person's stable ID across games and phones. The last name + number are remembered on the device and shown in the form. Spectators need no number and cannot become racers without one. The same number cannot be in a room twice.
- **The room admin (PIN phone) has no car.** Controller only: opens/claims the room, starts, decides answers, can remove a player («നീക്കുക»: lobby = out of the room and banned; race = car out, the others go on). Track + leaderboard + marks table are always on the admin screen.
- **Solo is unchanged**: your car plus 0 to 10 computer cars; you are the admin and decide every car; no phone number.
- A race is **3 laps × 10 checkpoints = 30 questions**, shuffled per race. **No time limit.** Each car has its own question number.
- **Admin queue, one person at a time:** only people who answered and wait for a decision, earliest press first. The admin sees only the first one (name, number, question, what they pressed, app correct/wrong, the marks a ശരി would give) and «✅ ശരി, മുന്നോട്ട്» / «❌ തെറ്റ്, പിറ്റ് സ്റ്റോപ്പ്». After the decision the next waiting person appears. The queue is global by answer time, across different question numbers. Two admin phones: the first tap stands (Firebase refuses the second).
- **ശരി** = that car alone +5 steps and its next question at once. **തെറ്റ്** = pit stop and a repair question; repair wrong = another repair; repair ശരി = back on track (battery 60 %, no move), then the next checkpoint question.
- **Marks:** per checkpoint question, among the people marked ശരി in press order: 1st 5, 2nd 3, 3rd 2, everyone after 1. തെറ്റ് = 0 and takes no slot. Repair questions = 0. Shown to the admin during the race; end of game shows marks (ranked by marks) and the car race result.
- **Cross-game standing:** when a room race finishes, the admin phone adds each racer's marks to that phone number's total (rallyStand). Admin-only screen: Home → «🏆 സ്റ്റാൻഡിംഗ്» (PIN needed). Solo games are not added.
- **During a race** the admin can add a question (same form, image optional, no living beings). It goes to the next incomplete optional set; the running race keeps its stored question list.
- Battery, nitro, laps as before. Finish at 150 steps; the race ends when every car has finished or used its 30 questions (or was removed).

## Admin (PIN lock)
- Home → **«📝 ചോദ്യം ചേർക്കുക / അഡ്മിൻ»** (first card on the home screen). First time: «ആദ്യമായാണോ? PIN ഉണ്ടാക്കുക» (at least 6 characters, only the first PIN created is accepted). Later: type the PIN → «തുറക്കുക». The phone then shows 🛡️ and stays admin until «ഈ ഫോണിൽ അഡ്മിൻ പൂട്ടുക». The same PIN opens admin on another phone. «PIN മാറ്റുക» changes it.
- The PIN is never stored anywhere: the phone keeps its SHA-256 hash, Firebase keeps the hash at `rallyAdmin/h` (not readable by anyone). Every admin write includes `rallyProof/{id} = {k: hash, t: now}` in the same update and the rules accept it only if `k` matches.
- An admin-unlocked phone that creates or joins a room becomes that room's admin automatically (`rallyRooms/{CODE}/adm`, which the rules allow to change only with the PIN proof). Only the room admin can pick the set, start, decide each answer (one at a time), remove a player and reset. The admin phone never has a car. A room without the admin waits.
- Forgot the PIN: Firebase console → Realtime Database → Data → delete `rallyAdmin`, then create a new PIN in the app.

## Custom questions
- Admin page: question text, 4 options, tick the correct one, optional image from the phone (compressed to max 800 px JPEG, about 100 kB). Warning shown: no images of people or animals. Edit and delete are there too.
- New questions go to **OPTIONAL QUESTIONS 3**; when a set has 30 the next ones go automatically to 4, 5, …. A set is playable only with 30 questions (otherwise «ഉടൻ വരുന്നു (n/30)»). Sets 1 and 2 (questions.js) never change.
- Stored in Firebase (free Spark plan): `rallyQ/{set}/{id}` (text) and `rallyImg/{id}` (image as a JPEG data URL, because Firebase Storage needs the paid Blaze plan for new projects). Every phone reads them, so a room's players all see the same questions and images. Size: about 3 MB per 30-image set; Spark gives 1 GB stored and 10 GB/month download (≈ 2.5 MB per player per image-set race).

## Files
| File | What |
|---|---|
| `questions.js` | Exactly the same file as Zaman Cricket Quiz (not edited) |
| `engine.js` | Pure race rules, used by both Solo and multiplayer (Firebase transactions) |
| `app.js` | UI (race bar, leaderboard, speedometer), rooms, chat, speech, Web Audio engine sounds, solo computer cars |
| `database.rules.json` | Merged Firebase rules: cricket `rooms`/`chat` unchanged, plus `rallyRooms`/`rallyChat` |
| `sw.js`, `manifest.json` | PWA (network-first, works offline after the first visit) |
| `tests/` | `engine.test.js` (node), `rules.test.js` (Firebase emulator), plus `solo.e2e.js`, `editor.e2e.js`, `multi.e2e.js`, `eleven.e2e.js` (Playwright, 390×844, emulator) |

## Firebase
Data lives under `rallyRooms/{CODE}`, `rallyChat/{CODE}`, `rallyQ/`, `rallyImg/`, `rallyAdmin/`, `rallyProof/`, `rallyStand/`, separate from the cricket quiz's `rooms/` and `chat/` (whose rules are unchanged). Rooms are version 5 (`v: 5`: admin without a car, phone numbers, marks); older app rooms (v1, v3, v4) are refused.
**Security (v3.2):** a car's marks (`g/cars/{id}/mk`) can change only in the same write as a new admin decision id (`dk`), the admin PIN proof `rallyProof/m{CODE}` and a waiting answer, at most +5 per decision; a car's phone cannot change during a race. The standing lives at `rallyStand/{PIN hash}/` (only a phone that knows the PIN can read/write it); an addition is accepted only for a finished room, only that car's exact marks, to that car's phone, once per game. Changing the PIN moves the standing to the new hash. Room data (names, numbers) is readable by anyone who has the room code (no Firebase Auth), and rooms are deleted after 24 h.
The rules allow no listing, single-room reads, at most 11 racers, chat locked during a question, and deleting rooms only after 24 h. The app removes rooms older than 24 h automatically.
**v3.2 needs these rules published** (multiplayer, admin PIN and custom questions) (Firebase console → Realtime Database → Rules → paste `database.rules.json` → Publish). Solo works without them.
