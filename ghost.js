// ---------- The ghost: every set races who you were last time ----------
// The ghost is the same set (same exercise, same load, same set number) from your last session before today. Its number
// is the one to beat. If the camera counted that set, its reps were timed (set.rt: ms from the order appearing to each rep),
// so the ghost moves live along the lane beside you, rep by rep, at the pace you went then. Without timings, it waits at
// its finish line. After the set: who won. Uses app.js / orders.js / cam.js globals; loaded after them.
var ghost = null;   // { o, g, at (when the order appeared), timer, pendingRt, mine }
function ghostFor(o) {
  if (!o || (o.kind !== "set" && o.kind !== "groove")) return null;
  const ss = sessions(o.ex, true), last = ss[ss.length - 1]; if (!last) return null;
  const same = last.sets.filter(s => (s.kg || 0) === (o.kg || 0) && (s.v || 0) === (o.v || 0));
  const g = same[o.set - 1] || same[same.length - 1]; if (!g) return null;
  return { reps: g.reps, rt: Array.isArray(g.rt) && g.rt.length ? g.rt : null, day: last.d };
}
// the lane, drawn into the order screen
function ghostHtml(o) {
  const g = ghostFor(o);
  if (!ghost || ghost.o !== o) { if (ghost) clearInterval(ghost.timer); ghost = g ? { o, g, at: (ord && ord.goAt) || Date.now(), mine: 0 } : null; if (ghost && g.rt) ghost.timer = setInterval(ghostMove, 100); }
  if (!g) return "";
  const len = Math.max(g.reps, o.reps, 1);
  return `<span class="gh" aria-label="Your ghost from ${esc(shortDay(g.day))} did ${g.reps}">
      <span class="gh-lane"><i class="gh-dot gh-them" style="--p:${g.rt ? 0 : (g.reps / len).toFixed(3)}"></i><i class="gh-dot gh-you" style="--p:0"></i><i class="gh-goal" style="--p:${(o.reps / len).toFixed(3)}"></i></span>
      <span class="gh-txt"><b>Ghost · ${g.reps}</b> <span>${esc(shortDay(g.day))}${g.rt ? " · racing at that pace" : ""}</span></span></span>`;
}
function ghostMove() {
  if (!ghost || !ord || ord.phase !== "go") return;
  const g = ghost.g, t = Date.now() - ghost.at, n = g.rt.filter(x => x <= t).length, len = Math.max(g.reps, ghost.o.reps, 1);
  const el = document.querySelector(".gh-them"); if (el) el.style.setProperty("--p", (n / len).toFixed(3));
  if (n !== ghost.them) { ghost.them = n; if (n === g.reps && ghost.mine < g.reps) ordSay("Your ghost is done."); }
}
// a rep counted by the camera: your dot moves
function ghostTick(n) {
  if (!ghost) return; ghost.mine = n; const len = Math.max(ghost.g.reps, ghost.o.reps, 1);
  const el = document.querySelector(".gh-you"); if (el) el.style.setProperty("--p", Math.min(1, n / len).toFixed(3));
  if (n === ghost.g.reps + 1) { const lane = document.querySelector(".gh"); if (lane) lane.classList.add("passed"); }
}
// the camera's rep times for the set about to be logged (ms from the order appearing, or from the camera being ready if
// that was later), kept on the set so it can race you next time
function ghostSave(times) {
  if (!ord || !times || !times.length) return;
  const base = Math.max(ord.goAt || 0, (typeof cam !== "undefined" && cam && cam.readyAt) || 0) || times[0];
  ord.pendingRt = times.map(t => Math.max(0, Math.round(t - base)));
}
function ghostRecord(set) {
  if (ord && ord.pendingRt && ord.pendingRt.length) set.rt = ord.pendingRt;
  if (ord) ord.pendingRt = null;
  if (ghost) { clearInterval(ghost.timer); ghost.done = { g: ghost.g.reps, me: set.reps }; }
}
// after the set: the verdict, shown in the rest
function ghostResult() {
  if (!ghost || !ghost.done) return "";
  const { g, me } = ghost.done, d = me - g;
  const txt = d > 0 ? `You beat your ghost by ${d}.` : d === 0 ? "Dead even with your ghost." : `Your ghost wins by ${-d}.`;
  return `<p class="gh-verdict ${d > 0 ? "win" : d < 0 ? "lose" : ""}">${txt}</p>`;
}
const ghostSpoken = () => !ghost || !ghost.done ? "" : ghost.done.me > ghost.done.g ? "You beat your ghost." : ghost.done.me === ghost.done.g ? "Even with your ghost." : "Your ghost wins.";
