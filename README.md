# Zaman Repair Rally 🏁

A calm car-racing quiz game that teaches smartphone technology, made for **Zaman Smartphone Repair Academy, Valanchery**.
It's free to host and run: GitHub Pages for the site and the free Firebase Spark plan (Realtime Database) for the rooms and chat.

**Live:** https://zamanenterprises555-sketch.github.io/zaman-repair-rally/

## Game rules (v3.1.0)
- Multiplayer room with a 6-character code. **2 to 11 racers**; anyone else joins as a spectator. Auto-rejoin when you reopen the app, plus a personal rejoin link.
- **Solo mode** has every rule: your car plus 0 to 10 computer cars. In Solo you are the admin of your own local game. Computer cars answer after varied delays (about 2.5 to 21 s, sometimes wrong), so they are not always first. The admin marks every car, computer cars too.
- A race is **3 laps × 10 checkpoints = 30 questions**. Questions and options are shuffled per race (order stored in the room so every phone matches).
- **No answer time limit and no reading countdown.**
- **Each car has its own question.** Answering does not move the car; the player sees «ഉത്തരം കിട്ടി · അഡ്മിന്റെ അനുവാദം കാത്തിരിക്കുന്നു» and stays on that question.
- **Admin approves one person at a time.** The admin screen groups players by the question they are on: question text, the app's correct answer, «🥇 ഈ ചോദ്യത്തിൽ ആദ്യം ശരി അമർത്തിയത്», then everyone in press order (server time) with «ആപ്പിൽ ശരി · ക്രമം n» or «ആപ്പിൽ തെറ്റ്». «✅ ശരി, മുന്നോട്ട്» moves **only that car +5 steps** and that person gets the next question at once. Everyone else stays on their own question. Players can be on different question numbers; whoever is approved more is ahead. There is no shared “next question” and no batch result.
- **«❌ തെറ്റ്, പിറ്റ് സ്റ്റോപ്പ്»** = breakdown: the car goes to the pit at the same checkpoint (battery −15 %) and that person gets a repair question; no next question until the admin approves a repair. Repair marked wrong → another repair question. Repair approved → back on track (battery 60 %, no move), then the next checkpoint question (the missed one is skipped).
- One lap is 50 steps, finish at 150 (30 × 5). The race ends when every car has finished or used its 30 questions; ranking by steps.
- **Battery and nitro:** battery starts at 100 %, −4 % per drive, +6 % per correct (+14 % more for a battery/charging/power question), below 20 % one step less. 3 approved in a row = nitro +3 steps (12 % battery, needs 15 %).
- Calm screen: while I answer only the question is shown; after answering I see my last result, the race bar and leaderboard. Chat is locked during the race (app and Firebase rules).

## Admin (PIN lock)
- Home → **«📝 ചോദ്യം ചേർക്കുക / അഡ്മിൻ»** (first card on the home screen). First time: «ആദ്യമായാണോ? PIN ഉണ്ടാക്കുക» (at least 6 characters, only the first PIN created is accepted). Later: type the PIN → «തുറക്കുക». The phone then shows 🛡️ and stays admin until «ഈ ഫോണിൽ അഡ്മിൻ പൂട്ടുക». The same PIN opens admin on another phone. «PIN മാറ്റുക» changes it.
- The PIN is never stored anywhere: the phone keeps its SHA-256 hash, Firebase keeps the hash at `rallyAdmin/h` (not readable by anyone). Every admin write includes `rallyProof/{id} = {k: hash, t: now}` in the same update and the rules accept it only if `k` matches.
- An admin-unlocked phone that creates or joins a room becomes that room's admin automatically (`rallyRooms/{CODE}/adm`, which the rules allow to change only with the PIN proof). Only the room admin can pick the set, start, approve/mark each car and reset. A room without the admin waits.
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
Data lives under `rallyRooms/{CODE}`, `rallyChat/{CODE}`, `rallyQ/`, `rallyImg/`, `rallyAdmin/`, `rallyProof/`, separate from the cricket quiz's `rooms/` and `chat/` (whose rules are unchanged). Rooms are version 4 (`v: 4`, per-car questions); older app rooms (v1, v3) are refused.
The rules allow no listing, single-room reads, at most 11 racers, chat locked during a question, and deleting rooms only after 24 h. The app removes rooms older than 24 h automatically.
**v3.1 needs these rules published** (multiplayer, admin PIN and custom questions) (Firebase console → Realtime Database → Rules → paste `database.rules.json` → Publish). Solo works without them.
