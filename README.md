# Unbothered

(Formerly Unbowed and Stoic Reps. Data is still stored under the `stoicreps.v1` key, so logs carry over.)

A small offline training log (pull-ups, push-ups, squats, lunges) with double-progression suggestions, a daily
workout picked from your last four weeks (what's due, what's recovered),
runs, pool and open-water swims (credited to the whole body) and soccer read from Garmin .fit files (or added by hand),
records, charts and verified Stoic quotes. Installable on iPhone: open the site in Safari → Share → Add to Home Screen.

All data stays on the device (localStorage). Use More → Backup to export/import JSON. The app also keeps its own automatic backup: once a day a copy of the log goes into the app's Cache Storage (the last
10 days are kept). If the saved log ever can't be read, it is set aside untouched (under `stoicreps.v1.rescue`) and the newest
backup is put back, with a note saying so. The log itself, its key and its shape are unchanged.

Opening is offline-first: the service worker serves the app from its cache at once and fetches a new version in the
background, and the page reloads into it when nothing is open (no set being logged, no orders, rest timer or camera).
The 3D figure's ~110k particles are built once and kept on the device (keyed by a fingerprint of everything that shapes
them), so later launches skip the build: about 0.9 s to a live figure instead of 3.4 s under 4× CPU throttling.

The figure stands on a floor: a faint pool of light in the look's colour, with soft contact shadows under its feet,
hands, hips and chest that are tight and dark at the floor and spread and fade as each lifts (a jump leaves the floor
under it). On the bare Train screen the figure is placed from the Begin button's measured position, so its feet stand just
above it on any screen height, with the head kept in view. A hot muscle's points are finer and each a little fainter, so
they add up to glowing ember with its light and shadow showing instead of a flat white blob. Standing between moves,
the figure glances about: every few seconds the head turns (on a critically damped spring, no snap) to look somewhere
and holds there, and the chest follows a little later.

Small things that add up: the rest clock in Begin's orders fits any screen, drains as a line under it and takes
+30 s; the screen stays on during any rest timer, and the screen lock is taken back when you return to the app (iOS
drops it in the background); the automatic copy is written the moment the app goes to the background, and More →
Backup says when the last one was made. Touching a line chart reads out the nearest point's date and value. Switching
Progress sections from far down starts the new one at its top, and its numbers count up. The workout carousel takes
the height of the card in view, number fields get a Done key, the tab and title bars no longer let text show through,
and once the day's work is in, Begin reads "Done today". In the hurdles the figure clears each barrier (84 cm, the women's
100 m hurdle): the hips lift well clear and the flight pose is held for the whole time the barrier passes under, from
the lead foot to the trail knee; a check in tests/moves.test.mjs keeps every part of the legs above the bar. Nothing goes through the floor either: moves in
the air (a handstand, a hang, a jump, the bike) now keep to the ground rule too, which also watches the hands, knees,
elbows, seat and head and lifts the whole body by the overlap; a planted foot that the ankle's range would tip toe- or
heel-first into the floor turns at the ankle until it rests on it. Only diving, swimming and kayaking (in water) skip it. The deadlift's and the clean's barbell runs from hand to
hand (it is set each frame from both grips, centred between them), so it sits in both palms however the arms move.
On the skateboard the rider stands on the deck (11.5 cm up): a foot over the deck is held on it and the body rises
to match, while the pushing foot steps onto the ground in front of the board and pushes behind it.
Charts draw a smooth line that never overshoots a point, a soft fill under it and a ringed latest point, with the
latest value set clear of the line. Progress's big numbers count up as you arrive. Scrolling a screen past its big
title brings in a compact blurred title bar, the sticky section switchers sit on a solid background, and the workout
carousel fades at its edge instead of cutting the next card off.

Quotes are checked word for word against public-domain translations: Marcus Aurelius and Epictetus (tr. George Long),
Seneca (tr. Richard M. Gummere). About 40% of quotes are in the Stoic spirit instead: the Dark Knight trilogy, Rocky, Roosevelt,
Invictus, Kipling, Shakespeare, Frankl and others (see quotes.js for sources).

Home-screen widget: iPhone doesn't let web apps make widgets, so `widget/unbothered-widget.js` is a script for the free
Scriptable app. Unbothered hands it your streak and today's workout when you tap ⇪ Widget (More → Home-screen widget has the setup).

## Void
The default look (looks.css): the Orders screen everywhere. Black, off-white, giant numbers, no cards. Progress opens on a few
big numbers (your best set, streak, 30-day reps and km); the body map is flat shapes. Gotham, Marble and Classic are still in
More → Look. Train's three words stay at the bottom in "Just the Core", so Progress and More are always one tap away.

## Orders, the camera and the ghost
Train opens on just the Core and one button: **Begin** (More → Look → Train screen → Everything brings the full screen back;
"Everything else" under Begin opens it for a visit). Begin gives one order at a time, full screen ("10 SQUATS"), from the same
plan as the workout card (orders.js): tap anywhere when done, rest while the clock runs down, and the next order comes by
itself, spoken if you like. − / + in the rest fixes the set if you did fewer or more.
**◉ Camera**: prop the phone up and it counts your reps (cam.js, core/reps.js): MediaPipe's pose model in vendor/mediapipe runs
on the phone (no frame leaves it); only full-range reps count, a half rep is called out, and the set logs itself once you
stop. The rep times are kept on the set (`rt`, ms from the order appearing), so next time your **ghost** (ghost.js) races you
at that pace; untimed sets just give the ghost's number. After each set: who won.

## Living Core
Train's home is a 3D figure of your training (core/core.js, Three.js in vendor/, rebuilt with `sh tools/build-three.sh`):
muscles glow by recent load, grow denser with 12 weeks of development, the streak is the heartbeat, and the data lens pins
exact numbers to each muscle. Tap a muscle to fly into its time tunnel (core/dive.js): every session that worked it is a ring
(size = volume, brightness = intensity, records blaze); drag up to go back in time, tap a ring for its numbers. Logging a set is a charge: hold Log set until it's full and release, and its energy flies into
those muscles on the Core (a tap logs with Reduce Motion, a keyboard or a screen reader, or via the link under the button);
reps and kg are drag dials with a detent per unit. Finishing a workout round plays the finish on the Core. Pull down on the Core (or tap ✦ Sky) to look up into your sky
(core/sky.js): every training day of the year is a star on a spiral (strength, cardio, WOD by colour; records are novas), and
lines join each week's days, brighter for weeks of 3+. Weeks / Year zoom, tap a star for that day. Progress → Body has the
flat "Your year" grid. ▶ Week replays the last 7 days on the Core (each day's muscles flare in turn, about 15-20 s) and
ends on one insight: the change against the week before, and the muscle that's waited longest. More → Look → Ambient sound
adds a generative soundscape on the Core (a drone, a thump on each heartbeat, notes that turn major as you recover); off by
default. The model behind it is core/model.js. With Reduce Motion on, without WebGL, or with
More → Look → Living Core off, Train shows the flat screen with the same numbers.

### Idle moves

The figure plays from the moment the app opens, resting 2.5 s between moves: a baseball swing, a golf swing, stretches,
pull-ups, squats, a barbell deadlift and back squat, and sport
routines: a track sprint, freestyle swimming, a javelin throw, boxing, soccer keepy-uppies and a shot, a football throw,
tennis strokes. It has a light skeleton (`core/moves.js`, pure math, tested in `tests/moves.test.mjs`): poses are
interpolated with monotone cubic curves, hands, head and shins follow through slightly late, and balls fly real
parabolas. Each particle rides one or two bones in the shader (blended at the joints). Each joint's curve is also blurred over a short window of
time (wider for the hips and chest than the hands), so moves flow instead of stepping from key to key; in swings and
throws the hips turn before the shoulders; feet settle onto the floor instead of striking it (the body rises, eased in over the last couple of centimetres and handed softly from one foot to the other). The blur is fine-grained (21 samples) so it leaves no steps in the acceleration; poses carry a little momentum through their turnarounds instead of stopping dead; follow-through and blur width ease in and out on smootherstep curves; and a move fades on and off the same way, so nothing jolts at its start or end. Between moves the figure breathes and sways its weight slightly. The javelin isn't welded to the hand: the wrist turns so it keeps pointing down the runway (tip a little up on the approach, raised to its flight angle from the withdrawal on) while the arm pulls through along it. Thrown things (the football, the javelin) leave from wherever the hand really is at the release and fly a real projectile's arc under gravity, nose following the path (the football at 12 m/s, 17° up, in a tight spiral). Boxing gloves are padded mitts with a blunt knuckle roll, a sewn-on thumb and a strapped cuff. The skeleton has the finer joints a body moves with: an upper spine (the back curves along its length; lifts keep it braced), a neck that shares the head's turn, a shoulder girdle that lifts and slides with the arm (scapulohumeral rhythm), wrists, and ankles that keep a planted foot flat on the floor (the shin pivots over it) and let the toes point in the air. Hands, forearms, arms, chest and head carry follow-through: each is a damped spring with a share of its parents' inertia, so a hand trails the swing and flicks past, the head settles after a turn, the chest lags the hips. The gear is modelled on the real things, in its own colours: a leather football with seams and laces, an Olympic barbell with sleeves, collars and red and blue bumper plates, a wooden bat, a golf iron, a strung racket, an optic-yellow tennis ball with its seam, a soccer ball with black pentagons, a 2.6 m javelin with its cord grip and steel point. The gear lives in a buffer of its own and only what's in play is drawn. It plays fifty sports (core/sports.js, their gear in core/gear.js): baseball, golf, track, swimming, javelin, boxing, soccer, football, tennis, basketball (dribbling with crossovers into a jump shot), volleyball, badminton, table tennis, cricket, ice hockey, rugby, handball, lacrosse, softball, squash, cycling, rowing, skiing, surfing, skateboarding, kayaking, speed skating, figure skating, curling, ten-pin bowling, karate, taekwondo, judo, wrestling, fencing, archery, darts, billiards, Muay Thai, diving, gymnastics (cartwheels), climbing, weightlifting (the clean and jerk), shot put, discus, hammer, high jump (a Fosbury flop), long jump, hurdles and ultimate, each with its own gear and setting (a hoop-ready basketball with its channels, a road bike, a rowing machine, a pool table, a dartboard, a bouldering wall, a high-jump bar and mat…). A ball can ride a hand while it's held, bounce off the floor between touches, and fly from the real hand when it's let go; two-handed tools (a hockey stick, a lacrosse stick, a kayak paddle, a pool cue, a drawn bow) run through both hands. The camera eases along with a move that travels, so a lunge or a slide stays in frame. The joints move as a chain rather than in lockstep (the trunk a beat behind the hips, the upper arms behind the trunk, forearms and hands behind those), and the body is never frozen: through every move it breathes, sways its weight and looks about with slow, smooth drift (mirror-image while the arms are posed symmetrically, so a stretch stays even), elbows and standing knees never lock dead straight, the head keeps the eyes level when the trunk leans to the side, and long holds settle a little instead of stopping. Planted feet stay planted: where a sole is on the floor it is pinned to its spot and the hip and knee bend to keep the ankle there (worked out as the move plays, a little ahead of time, so no frame stalls). The pin eases off as the foot lifts, gives way if the body moves out of the leg's reach, and turns a foot dragged quickly along the floor into a small skimming step; on skis, skates and boards, where feet are meant to glide, it stays off. The hands are jointed too: the fingers bend at the knuckles and again halfway along, and the thumb at its base. Hanging free they keep a relaxed curl. They close into a fist around whatever they hold (a bat, a racket, a stick, a bar, the bow's grip), cup a ball while it's held, and open as it's thrown or released; fighters and sprinters keep loose fists. The grip eases in and out over a beat, and the muscle-flex uniforms are packed four to a vec4 to leave room in the shader for the finger bones. You can turn or
pinch the figure while it plays; it keeps your angle until the move ends. A tap on a muscle, the lens, logging or the
weekly replay stop it. Off in More → Settings → Idle moves.

The figure's muscles follow the anatomy (three-headed deltoids, fanned pecs and lats, a six-pack, obliques, serratus,
the quads, hamstrings and calves), drawn as points strung along fibre lines on each muscle's surface and lit by a key light from above, so each muscle
reads as its own bulge with shadow seams between them. Thin bright lines mark the tendons and landmarks (the abs' centre
line and inscriptions, collarbones, the groin's V, the chest's lower edge, the spine's groove, the shoulder blades, the
quads' and hamstrings' seams, kneecap tendons, the calf's split, Achilles, IT band). The back adds infraspinatus, teres,
rhomboids and erectors; the hips and legs the sartorius, tensor and peroneus. About 40,000 points; those in front of
the body's centre glow brighter and those behind fade, for depth. Glossy highlights catch the curve of each muscle and baked shadow sits where surfaces turn into the body (inner arms
and thighs, the flanks). The skin follows real contours (lofted through sections: the thigh full at the hip and slim at
the knee, the calf's bulge, the deltoid cap, the forearm's taper, a sloping neck, a head with cranium and jaw). The collarbones and kneecaps sit under the skin; a navel and nipples mark the torso; the face has a brow, nose, lips
and ears; the skin stretches over a swelling muscle. Hands have a palm, fingers and thumb; feet a heel, arch and toes; veins wander over the forearms and biceps; the chest
and shoulders are broad, the hips narrower. Each pec is a thick fan in three heads (collarbone, breastbone, rib line) with a V of bare breastbone between them, a rounded lower edge sweeping into the armpit and a tendon that twists under the deltoid; the upper head also lifts the arm forward. Each deltoid is three rounded heads (front, side, rear) converging in a V on the arm, the side head packed in tendon chevrons under the acromion's bony point, with seams between them and teres minor beneath the rear head. The back shows the lats' broad V from the spine and hip crest twisting into the armpit, the traps' diamond in upper, middle and lower parts, infraspinatus over the shoulder blade, rhomboids, and two erector columns either side of the spine, the glutes (medius fanning from the hip's crest, maximus in thick diagonal bundles from the sacrum over a rounded belly, with the cleft, the fold under each cheek and the sacral dimples), with the blade's border and the muscles' edges traced. During a move every muscle follows its real action: doing its job it shortens
along its fibres and bulges; pulled the other way it lengthens and thins (biceps and triceps on the elbow, quads and
hamstrings on the knee, front, side and rear delts, pecs and lats on the shoulder, traps on a raised arm, glutes on the
hip, abs and erectors on the trunk, obliques on its twist). The skin swells over a working muscle. Most of
each muscle always shows, so the body reads whole; development and heat add the rest. A faint skin shell, lit at its edges,
outlines the body from any angle.

A first visit (nothing saved on the device) shows the app with sample data, so a shared link shows what it can do.
Nothing is saved while it shows; the first real log, an import or "Start fresh" clears it. `?demo=1` previews it on any device, without touching a log already there ("Exit sample" goes back to it).

The bare Core ("Just the Core") is the home screen. Coming back after 5 minutes away returns to it.

## Tests
- `node --test tests/*.test.mjs`: camera rep counting (core/reps.js) and the Living Core model (recovery, development, heat, heartbeat, palette, rings, sky layout, constellations, weekly replay). No dependencies.
- `sh tests/e2e/run.sh`: browser tests (needs Python 3 and Node with Playwright + Chromium). With `CAM_VIDEO=squat.y4m` it also
  runs the camera test on a real exercise video (see tests/e2e/cam.e2e.cjs for the one used).
