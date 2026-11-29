# Zaman Repair Rally 🏁

A calm car-racing quiz game that teaches smartphone technology, made for **Zaman Smartphone Repair Academy, Valanchery**.
It's free to host and run: GitHub Pages for the site and the free Firebase Spark plan (Realtime Database) for the rooms and chat.

**Live:** https://zamanenterprises555-sketch.github.io/zaman-repair-rally/

## Game rules (v3.0.0)
- Multiplayer room with a 6-character code. **2 to 11 racers**; anyone else joins as a spectator. Auto-rejoin when you reopen the app, plus a personal rejoin link.
- **Solo mode** has every rule: your car plus 0 to 10 computer cars. In Solo you are the admin of your own local game. Computer cars answer after varied delays (about 2.5 to 21 s, sometimes wrong), so they are not always first.
- A race is **3 laps × 10 checkpoints = 30 questions**. Everyone gets the same question at the same time (pit cars get a repair question).
- Questions and options are shuffled for every race and rematch; the order is stored in the room so every phone matches.
- **No answer time limit and no reading countdown.** A question stays open until every racer has answered.
- **Answering does not move a car.** The player sees «ഉത്തരം കിട്ടി · അഡ്മിന്റെ അനുവാദം കാത്തിരിക്കുന്നു».
- **The game admin (Anwar)** tests outside the app, then marks each car «ശരി, മുന്നോട്ട്» or «തെറ്റ്, പിറ്റ് സ്റ്റോപ്പ്», then presses «ഫലം കാണിക്കുക». Only then the result is shown and the next question comes (after the 4.5 s reveal). The admin screen lists, per question, who pressed the app's correct option first, then everyone in press order (server time of the press), and who pressed a wrong option. A quick button marks the rest as the app says. A "skip" button lets the admin move on when someone never answers (that car waits, no move, no pit).
- **Steps:** among the cars marked correct, the one who pressed the app's correct option first gets **+5**, the 2nd **+4**, the 3rd **+3**, everyone after **+2**. Elapsed time does not matter, only the press order. (If the admin overrides and marks a car correct whose app option was wrong, it ranks after the app-correct ones.) One lap is 50 steps and the finish is at 150.
- **Marked wrong** = breakdown: the car goes to the **pit stop**. Next round it gets a repair question; when the admin marks that correct, the car is back in the race (no move that round).
- **Battery, nitro, pit, laps are kept:** battery starts at 100 %, −4 % per drive, +6 % per correct (+14 % more for a battery/charging/power question), −15 % for wrong, below 20 % one step less, pit repair charges to 60 %. 3 correct in a row = nitro +3 steps (12 % battery, needs 15 %).
- Calm screen: while a question is on screen only the question (and for the admin, the admin list) is shown; race bar, leaderboard and speedometer appear at the result moment. Engine sounds only at the result moment. Chat is locked while a question is live (app and Firebase rules).

## Admin (PIN lock)
- Home → **«📝 ചോദ്യം ചേർക്കുക / അഡ്മിൻ»** (first card on the home screen). First time: «ആദ്യമായാണോ? PIN ഉണ്ടാക്കുക» (at least 6 characters, only the first PIN created is accepted). Later: type the PIN → «തുറക്കുക». The phone then shows 🛡️ and stays admin until «ഈ ഫോണിൽ അഡ്മിൻ പൂട്ടുക». The same PIN opens admin on another phone. «PIN മാറ്റുക» changes it.
- The PIN is never stored anywhere: the phone keeps its SHA-256 hash, Firebase keeps the hash at `rallyAdmin/h` (not readable by anyone). Every admin write includes `rallyProof/{id} = {k: hash, t: now}` in the same update and the rules accept it only if `k` matches.
- An admin-unlocked phone that creates or joins a room becomes that room's admin automatically (`rallyRooms/{CODE}/adm`, which the rules allow to change only with the PIN proof). Only the room admin can pick the set, start, mark, show results and reset. A room without the admin waits.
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
Data lives under `rallyRooms/{CODE}`, `rallyChat/{CODE}`, `rallyQ/`, `rallyImg/`, `rallyAdmin/`, `rallyProof/`, separate from the cricket quiz's `rooms/` and `chat/` (whose rules are unchanged). Rooms are version 3 (`v: 3`); old v2 app rooms are refused.
The rules allow no listing, single-room reads, at most 11 racers, chat locked during a question, and deleting rooms only after 24 h. The app removes rooms older than 24 h automatically.
**v3 needs these rules published** (multiplayer, admin PIN and custom questions) (Firebase console → Realtime Database → Rules → paste `database.rules.json` → Publish). Solo works without them.
