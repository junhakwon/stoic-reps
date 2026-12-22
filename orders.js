// ---------- Orders: the app decides, you obey ----------
// One order at a time, full screen: "8 PULL-UPS". Do them, tap anywhere (or let the camera count), rest while the clock
// runs down, and the next order comes by itself, spoken aloud if you like. No menus and no choices: the plan comes from
// the same engine as Train's workout card (proposal / roundView / suggest in app.js), so the two always agree.
// Uses app.js globals; loaded after it.
var ord = null;   // { q: [order], i, phase: "go" | "rest" | "round" | "end", restEnd, timer, logged: set, pr }
const ordActive = () => !!ord;
const ORD_SPEAK = () => S.settings.voice !== false;

// what to do now, as a list of orders: the open round's sets still to do, else the next round's
function ordQueue() {
  const rec = recovery(), open = openRound();
  let v;
  if (open) v = roundView(open, null, rec);
  else v = proposal();
  const q = [];
  if (v.kind === "groove") for (const g of v.G) { const left = 3 - (g.n || 0); for (let k = 0; k < left; k++) q.push({ kind: "groove", ex: g.x, reps: S.settings.gtg[g.x], kg: gtgKg(g.x), v: QUICK_VAR.includes(g.x) ? gtgV(g.x) : 0, set: (g.n || 0) + k + 1, of: 3 }); }
  else if (v.kind === "walk") q.push({ kind: "walk" });
  else if (v.kind === "plan") {
    for (const o of v.plan) {
      const sg = suggest(o.ex, true), reps = o.back ? o.reps : sg.reps, kg = o.back ? o.kg : sg.kg, vv = o.back ? o.v : sg.v;
      for (let k = o.doneN; k < o.planned; k++) q.push({ kind: "set", ex: o.ex, reps, kg, v: vv || 0, set: k + 1, of: o.planned, back: !!o.back });
    }
    if (v.run && !v.run.done) q.push({ kind: "run", easy: !!v.run.easy, last: v.run.last });
  }
  return q;
}
const ordName = o => o.kind === "run" ? (o.easy ? "Easy run" : "Run") : o.kind === "walk" ? "Easy walk" : EX[o.ex].name;
function ordWhat(o) {   // the big words
  if (o.kind === "run") return { n: o.easy ? "20–30" : o.last && o.last.dist ? fmtKm(o.last.dist) : "Run", unit: o.easy ? "min easy run" : o.last && o.last.dist ? "km run" : "" };
  if (o.kind === "walk") return { n: "20–30", unit: "min walk" };
  return { n: String(o.reps), unit: isHold(o.ex) ? `s ${varName(o.ex, o.v).toLowerCase()} L-sit` : (o.reps === 1 ? EX[o.ex].one : EX[o.ex].name.toLowerCase()) };
}
function ordSub(o) {
  if (o.kind === "run" || o.kind === "walk") return "Log it when you're back.";
  const load = loadText(o.ex, o.kg, o.v).replace(/^ · | @ /, "").trim();
  return [load, `set ${o.set} of ${o.of}`, o.kind === "groove" ? "easy, groove" : o.back ? "back-off" : ""].filter(Boolean).join(" · ");
}
function ordSay(text) {
  if (!ORD_SPEAK() || !window.speechSynthesis) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = .95; u.pitch = .8; speechSynthesis.speak(u); } catch (e) {}
}
const ordSpoken = o => { const w = ordWhat(o); return o.kind === "set" || o.kind === "groove" ? `${w.n} ${w.unit}. Now.` : `${ordName(o)}. ${o.kind === "run" && !o.easy && o.last && o.last.dist ? fmtKm(o.last.dist) + " kilometres." : "Twenty to thirty minutes."}`; };

function ordStart() {
  unlockBeep();
  if (logDay) { logDay = null; }
  const q = ordQueue();
  ord = { q, i: 0, phase: q.length ? "go" : "end" };
  document.documentElement.classList.add("ordering"); $("#orders").hidden = false;
  keepAwake(true);
  if (typeof stopRest === "function") stopRest();
  ordDraw(); if (ord.phase === "go") ordSay(ordSpoken(q[0]));
}
function ordStop() {
  if (!ord) return; clearInterval(ord.timer); ord = null;
  try { speechSynthesis.cancel(); } catch (e) {}
  if (typeof camStop === "function") camStop();
  $("#orders").hidden = true; $("#orders").innerHTML = ""; document.documentElement.classList.remove("ordering");
  if (!(wodDay().wodRun)) keepAwake(false);
  render();
}
// you did it (tap, or the camera counted it): log the set and rest
function ordDone(reps) {
  if (!ord || ord.phase !== "go") return;
  const o = ord.q[ord.i];
  if (o.kind === "run" || o.kind === "walk") { ordStop(); openRunSheet(); return; }
  const n = reps == null ? o.reps : reps;
  const set = { t: Date.now(), ex: o.ex, reps: n, kg: o.kg, v: VARS[o.ex] ? o.v : 0, gtg: o.kind === "groove" };
  if (typeof ghostRecord === "function") ghostRecord(set);
  ord.pr = logSet(set); ord.logged = set; o.did = n;
  haptic(); sfx("hit"); beep(1, 520);
  if (typeof camPause === "function") camPause();
  const last = ord.i >= ord.q.length - 1;
  if (last) { ord.phase = "round"; ordDraw(); ordSay(ord.pr ? "New record. Round done." : "Round done."); return; }
  const sec = o.kind === "groove" ? 60 : S.settings.rest[o.kg > 0 ? "wt" : "bw"] || 90;
  ord.phase = "rest"; ord.restEnd = Date.now() + sec * 1000; ord.restSec = sec;
  clearInterval(ord.timer); ord.timer = setInterval(ordTick, 250);
  ordDraw(); const gs = typeof ghostSpoken === "function" ? ghostSpoken() : "";
  if (ord.pr) ordSay(`New record. ${gs}`); else ordSay(`${gs} Rest. Next, ${ordSpoken(ord.q[ord.i + 1]).replace(" Now.", "")}`);
}
function ordTick() {
  if (!ord || ord.phase !== "rest") return;
  const left = Math.max(0, Math.ceil((ord.restEnd - Date.now()) / 1000)), el = $("#ord-clock");
  if (el) el.textContent = left >= 60 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : left;
  const dr = $("#ord-drain"); if (dr) dr.style.transform = `scaleX(${Math.max(0, Math.min(1, (ord.restEnd - Date.now()) / 1000 / (ord.restSec || 90)))})`;   // the bar drains with the rest
  if (left === 3 || left === 2 || left === 1) { if (ord.beeped !== left) { ord.beeped = left; beep(1, 660); } }
  if (left <= 0) ordNext();
}
function ordNext() {
  if (!ord) return; clearInterval(ord.timer); ord.beeped = 0;
  ord.i++; ord.phase = "go"; beep(2, 880); haptic();
  ordDraw(); ordSay(ordSpoken(ord.q[ord.i]));
}
// in rest: you did fewer (or more) than ordered: fix the set just logged
function ordFix(d) {
  if (!ord || !ord.logged) return;
  const s = ord.logged; s.reps = Math.max(0, s.reps + d);
  if (s.reps === 0) { const i = S.sets.indexOf(s); if (i >= 0) S.sets.splice(i, 1); }
  else if (!S.sets.includes(s)) S.sets.push(s);
  save(); haptic(); sfx("tick");
  const el = $("#ord-did"); if (el) el.textContent = s.reps;
  if (typeof ghost !== "undefined" && ghost && ghost.done) { ghost.done.me = s.reps; const v = document.querySelector(".gh-verdict"); if (v) v.outerHTML = ghostResult(); }
}
function ordAnother() {   // the next round, decided for you
  const q = ordQueue(); clearInterval(ord.timer);
  Object.assign(ord, { q, i: 0, phase: q.length ? "go" : "end", logged: null, pr: null });
  ordDraw(); if (q.length) ordSay(ordSpoken(q[0]));
}

function ordDraw() {
  const el = $("#orders"); if (!el || !ord) return;
  const o = ord.q[ord.i], bar = ord.q.length ? `<div class="ord-bar">${ord.q.map((x, k) => `<i class="${k < ord.i || (k === ord.i && ord.phase !== "go") ? "done" : k === ord.i ? "now" : ""}"></i>`).join("")}</div>` : "";
  const top = `<div class="ord-top"><button class="ord-x" data-ord="stop" aria-label="Stop and go back">×</button>${bar}
    <button class="ord-voice${ORD_SPEAK() ? " on" : ""}" data-ord="voice" aria-pressed="${ORD_SPEAK()}" aria-label="Spoken orders">${ORD_SPEAK() ? "🔊" : "🔈"}</button></div>`;
  if (ord.phase === "end") {
    el.innerHTML = top + `<div class="ord-main ord-quiet"><p class="ord-kick">Nothing to do</p><div class="ord-word">Rest.</div>
      <p class="ord-sub">Everything is recovering. Come back tomorrow.</p></div><div class="ord-foot"><button class="ord-btn" data-ord="stop">Back</button></div>`;
    return;
  }
  if (ord.phase === "round") {
    const did = ord.q.filter(x => x.did != null), reps = did.reduce((t, x) => t + x.did, 0), nxt = proposal();
    const q = nextQuote(["discipline", "effort"], true);
    el.innerHTML = top + `<div class="ord-main ord-quiet"><p class="ord-kick">${ord.pr ? "★ New record · " : ""}Round done</p><div class="ord-word">${did.length} sets.<br>${reps} reps.</div>
      <blockquote class="ord-q">${esc(q.q)}<cite>${esc(q.a)}</cite></blockquote></div>
      <div class="ord-foot"><button class="ord-btn" data-ord="stop">Stop here</button>${nxt.kind === "walk" ? "" : `<button class="ord-btn primary" data-ord="another">Another round ›</button>`}</div>`;
    return;
  }
  if (ord.phase === "rest") {
    const n = ord.q[ord.i + 1], w = ordWhat(n), s = ord.logged;
    el.innerHTML = top + `<div class="ord-main ord-rest">${ord.pr ? `<p class="ord-pr">★ ${esc(ord.pr)}</p>` : ""}
      ${typeof ghostResult === "function" ? ghostResult() : ""}<p class="ord-kick">Rest</p><div id="ord-clock" class="ord-clock" aria-live="off">…</div><div class="ord-drain" aria-hidden="true"><i id="ord-drain"></i></div>
      <p class="ord-next">Next: <b>${esc(w.n)} ${esc(w.unit)}</b>${n.kind === "set" || n.kind === "groove" ? ` · ${esc(ordSub(n))}` : ""}</p></div>
      <div class="ord-fix"><span>Logged</span><button data-ord="fix" data-d="-1" aria-label="One fewer">−</button><b id="ord-did">${s.reps}</b><button data-ord="fix" data-d="1" aria-label="One more">+</button><span>${isHold(s.ex) ? "s" : EX[s.ex].one + (s.reps === 1 ? "" : "s")}</span></div>
      <div class="ord-foot"><button class="ord-btn" data-ord="more-rest" aria-label="30 seconds more rest">+30 s</button><button class="ord-btn" data-ord="skip-rest">Go now ›</button></div>`;
    ordTick(); return;
  }
  if (ord.goFor !== o) { ord.goFor = o; ord.goAt = Date.now(); }   // when this order appeared (the ghost's start line)
  const w = ordWhat(o), camOk = typeof camAvailable === "function" && camAvailable(o), camming = typeof cam !== "undefined" && !!cam;
  el.innerHTML = top + `<button class="ord-main ord-go" data-ord="done" aria-label="${esc(w.n + " " + w.unit)}. Tap when done.">
      <span class="ord-kick">${esc(ordName(o))}</span><span class="ord-n">${esc(w.n)}</span><span class="ord-unit">${esc(w.unit)}</span>
      <span class="ord-sub">${esc(ordSub(o))}</span>${typeof ghostHtml === "function" ? ghostHtml(o) : ""}</button>
    <div class="ord-foot">${o.kind === "run" || o.kind === "walk" ? `<button class="ord-btn" data-ord="skip">Skip</button><button class="ord-btn primary" data-ord="done">Done · log it</button>`
      : `<button class="ord-btn" data-ord="skip">Skip</button>${camOk && !camming ? `<button class="ord-btn" data-ord="cam">◉ Camera</button>` : ""}<span class="ord-hint">${camming && camOk ? "Or tap when done" : "Tap anywhere when done"}</span>`}</div>`;
  if (camming) { if (cam.o !== o) camArm(o); else camShow(); }
}
function ordSkip() {   // can't do this one: drop every order left for it
  const o = ord.q[ord.i];
  ord.q = ord.q.slice(0, ord.i).concat(ord.q.slice(ord.i + 1).filter(x => !o.ex || x.ex !== o.ex));
  if (ord.i >= ord.q.length) { ord.i = Math.max(0, ord.q.length - 1); ord.phase = ord.q.some(x => x.did != null) ? "round" : "end"; ordDraw(); return; }
  ord.phase = "go"; ordDraw(); ordSay(ordSpoken(ord.q[ord.i]));
}

document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-ord]"); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const a = b.dataset.ord;
  if (a === "begin") ordStart();
  else if (a === "stop") ordStop();
  else if (a === "done") { const c = typeof cam !== "undefined" && cam && cam.c; if (c && c.n) camFinish(); else ordDone(); }
  else if (a === "skip-rest") ordNext();
  else if (a === "more-rest" && ord && ord.phase === "rest") { ord.restEnd += 30000; ord.restSec = Math.max(ord.restSec || 90, (ord.restEnd - Date.now()) / 1000); ord.beeped = 0; ordTick(); }
  else if (a === "fix") ordFix(+b.dataset.d);
  else if (a === "another") ordAnother();
  else if (a === "skip") ordSkip();
  else if (a === "voice") { S.settings.voice = !ORD_SPEAK(); save(); if (!ORD_SPEAK()) try { speechSynthesis.cancel(); } catch (x) {} ordDraw(); }
  else if (a === "cam" && typeof camStart === "function") camStart(ord.q[ord.i]);
}, true);
document.addEventListener("keydown", e => {
  if (!ord) return;
  if (e.key === "Escape") { e.stopPropagation(); ordStop(); }
  else if ((e.key === " " || e.key === "Enter") && ord.phase === "go" && !(e.target.closest && e.target.closest("button:not(.ord-go)"))) { e.preventDefault(); ordDone(); }
}, true);
