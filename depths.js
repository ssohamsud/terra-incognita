/* ================================================================== THE FORGOTTEN DEPTHS
   A dungeon descent where your WEAKEST cards are the monsters (GAMEKIT.qp: every card you've seen in a started deck,
   scored by lapses / ease / interval). Type the answer to strike. A wrong answer or the monster's attack timer running out
   costs a heart, shows you the answer, and sends that monster to the back of the floor: a floor only clears when every monster
   is beaten (like relearning steps). Elites (cards you've lapsed on) take two hits, spaced apart. Every 5th floor is a boss
   with a hoard of weak cards. Between floors: a chest with a choice of relics. Practice only: SRS cards are not changed.
   Stats in SH.gm.dep {runs, bestFloor, kills, bosses}; Aurei via GAMEKIT.gEarn("dep"). */
(function () {
"use strict";
const K = window.GAMEKIT, {sfx, gEarn, gStat, gSave, rnd, pick, shuffle, wait, auTag, burst, floatTxt, shake, clamp} = K, QPK = K.qp;
const D = {root: null, pool: null, run: null, raf: null, busy: false};
const HEARTS = 5, BASE_T = 16;

/* ---------------------------------------------------------------- monsters */
function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let h = seed || 1; return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; }; }
const NOUN = {world: "Cartograph", cur: "Coin Mimic", cap: "Gatekeeper", flag: "Banner Wraith", riv: "River Eel", sea: "Kraken", mtn: "Yeti", elem: "Alchemic Slime",
  astra: "Star Wisp", pres: "Ghost of Office", ukpm: "Ghost of Whitehall", sci: "Homunculus", ev: "Chronophage", sp: "Void Mote", bone: "Skeleton", mus: "Flesh Golem",
  tube: "Tunnel Rat", apt: "Luggage Mimic", lm: "Gargoyle", city: "Smog Elemental", pop: "Census Swarm"};
const ADJ = [[0, "Faint"], [3, "Restless"], [6, "Grim"], [9, "Dread"], [12, "Forgotten"]];
const adjOf = w => ADJ.filter(x => w >= x[0]).pop()[1];
function hsl(h, s, l) { return `hsl(${h | 0} ${s | 0}% ${l | 0}%)`; }
function monsterSVG(q, big) {   // 12x12 mirrored pixel creature seeded by the card id, tinted by deck colour
  const R = rng(hash(q.g + q.a.id)), col = (typeof DECKCOL !== "undefined" && DECKCOL[q.g]) || "#9b6bff";
  const base = (() => { const m = /#(..)(..)(..)/.exec(col); if (!m) return 270; const [r, g, b] = m.slice(1).map(x => parseInt(x, 16) / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    return !d ? 270 : (mx === r ? 60 * (((g - b) / d) % 6) : mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4)) + 360; })() % 360;
  const N = 12, half = 6, cells = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < half; x++) {
    const edge = Math.abs(y - 6) / 6 + (half - 1 - x) / half * .55;
    cells.push(R() > .35 + edge * .45 ? (R() > .82 ? 2 : 1) : 0);
  }
  const at = (x, y) => cells[y * half + (x < half ? x : N - 1 - x)];
  let h = "";
  const c1 = hsl(base + R() * 30 - 15, 55, 48), c2 = hsl(base + 40, 60, 66), c0 = hsl(base, 45, 18);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = at(x, y); if (!v) continue; h += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${v === 2 ? c2 : c1}"/>`; }
  // outline + eyes
  let o = ""; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!at(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const X = x + dx, Y = y + dy; return X >= 0 && Y >= 0 && X < N && Y < N && at(X, Y); })) o += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${c0}"/>`;
  const ey = 3 + Math.floor(R() * 2), ex = 2 + Math.floor(R() * 2);
  const eyes = `<g class="dp-eyes"><rect x="${ex}" y="${ey}" width="2" height="2" fill="#fff"/><rect x="${N - ex - 2}" y="${ey}" width="2" height="2" fill="#fff"/><rect x="${ex + 1}" y="${ey + 1}" width="1" height="1" fill="#e0243a"/><rect x="${N - ex - 1}" y="${ey + 1}" width="1" height="1" fill="#e0243a"/></g>`;
  return `<svg class="dp-mon-svg" viewBox="-1 -1 14 14" shape-rendering="crispEdges">${o}${h}${eyes}</svg>`;
}
const monName = q => `${adjOf(q.w)} ${NOUN[q.g] || "Shade"}`;

/* ---------------------------------------------------------------- relics */
const RELICS = {
  flask: ["Heart flask", "+1 heart (max and now)", r => { r.maxHp++; r.hp++; }],
  glass: ["Hourglass", "+5 s before each monster strikes", r => { r.t += 5; }],
  lantern: ["Lantern", "Once per floor: show the first letter", r => { r.lantern = (r.lantern || 0) + 1; }],
  aegis: ["Aegis", "Blocks the next hit", r => { r.aegis = (r.aegis || 0) + 1; }],
  quill: ["Scholar's quill", "+50% Aurei from now on", r => { r.mul += .5; }],
  wind: ["Second wind", "Heal to full", r => { r.hp = r.maxHp; }],
  eye: ["Oracle's eye", "Once per floor: show 4 choices", r => { r.eye = (r.eye || 0) + 1; }],
};
const RELIC_ICON = {flask: "#e0574a", glass: "#f2c84b", lantern: "#ffb347", aegis: "#4fb3e8", quill: "#e8e0c8", wind: "#6ee07a", eye: "#c77dff"};

/* ---------------------------------------------------------------- screens */
function dpStart(root) { D.root = root; intro(); }
async function intro() {
  const st = gStat("dep");
  D.root.innerHTML = `<div class="dp"><div class="dp-wall"></div><div class="gload"><i></i><span>Lighting the torches...</span></div></div>`;
  D.pool = await QPK.build();
  const n = D.pool.length;
  D.root.innerHTML = `<div class="dp dp-intro"><div class="dp-wall"></div><i class="dp-torch l"></i><i class="dp-torch r"></i>
    <button class="gback" data-do="openGames">&larr; Games</button>
    <div class="dp-ibox">
      <div class="kick">The Forgotten Depths</div><h2 class="pxh">Descend.</h2>
      <p>Down here, every monster is a card you keep forgetting. Type its answer to strike it down.</p>
      <ol class="dp-how"><li><b>Strike</b> by typing the answer before the monster attacks.</li><li><b>Miss</b> and you lose a heart, see the answer, and that monster waits at the back of the floor.</li>
        <li><b>Elites</b> (cards you've lapsed on) take two hits. Every fifth floor guards a <b>boss</b>.</li><li><b>Chests</b> between floors hold relics.</li></ol>
      <div class="dp-mons">${D.pool.slice(0, 5).map(q => `<div class="dp-mini" title="${esc(monName(q))}">${monsterSVG(q)}</div>`).join("")}</div>
      <p class="mut tiny">${n ? `${n} cards from ${new Set(D.pool.map(q => q.g)).size} decks lurk below. The weakest go deepest.` : "Nothing lurks below yet: study some cards in any deck first."}</p>
      <div class="dp-stats mut tiny">${st.runs ? `Deepest: floor ${st.bestFloor || 1} · ${st.kills || 0} monsters slain · ${st.bosses || 0} bosses` : "Not played yet"}</div>
      <button class="pxbtn big" data-do="dpGo" ${n < 6 ? "disabled" : ""}>Enter the Depths &darr;</button>
    </div></div>`;
}
function newRun() {
  D.run = {floor: 0, hp: HEARTS, maxHp: HEARTS, t: BASE_T, mul: 1, relics: [], kills: 0, au: 0, used: new Set(), log: [], lanternUsed: false, eyeUsed: false};
  nextFloor();
}
function floorMonsters(f) {
  const P = D.pool, N = Math.min(P.length, 120), boss = f % 5 === 0;
  // deeper floors draw from weaker cards: a window over the weakest-first list that slides towards the top
  const fresh = P.slice(0, N).filter(q => !D.run.used.has(q.g + q.a.id));
  const src = fresh.length >= 4 ? fresh : P.slice(0, N);
  const span = Math.max(6, Math.round(src.length * .5)), start = Math.max(0, Math.round((src.length - span) * Math.max(0, 1 - f / 12)));
  const win = shuffle(src.slice(start, start + span));
  if (boss) {
    const hoard = src.slice(0, 5); hoard.forEach(q => D.run.used.add(q.g + q.a.id));
    return [{boss: true, hoard, hp: hoard.length, max: hoard.length, q: hoard[0], k: 0}];
  }
  const n = clamp(3 + Math.floor(f / 2), 3, 7);
  return win.slice(0, n).map(q => { D.run.used.add(q.g + q.a.id); const elite = q.r[4] >= 2; return {q, hp: elite ? 2 : 1, max: elite ? 2 : 1, elite}; });
}
function nextFloor() {
  const R = D.run; R.floor++; R.lanternUsed = false; R.eyeUsed = false;
  R.queue = floorMonsters(R.floor);
  const st = gStat("dep"); if (R.floor > (st.bestFloor || 0)) { st.bestFloor = R.floor; gSave(); }
  render(); sfx("whoosh");
  setTimeout(() => fight(), 650);
}
function render() {
  const R = D.run;
  D.root.innerHTML = `<div class="dp dp-run ${R.floor % 5 === 0 ? "boss" : ""}"><div class="dp-wall"></div><i class="dp-torch l"></i><i class="dp-torch r"></i><div class="dp-hurt" id="dpHurt"></div>
    <div class="dp-top"><button class="gback" data-do="dpQuit">&larr; Leave</button>
      <div class="dp-floor"><small>Floor</small><b>${R.floor}</b></div>
      <div class="dp-hearts" id="dpHearts">${heartsHTML()}</div>
      <div class="dp-relics" id="dpRelics">${R.relics.map(k => `<span class="dp-rel" title="${esc(RELICS[k][0])}: ${esc(RELICS[k][1])}" style="--rc:${RELIC_ICON[k]}"><i></i></span>`).join("")}</div>
      <div class="dp-au">${auTag(R.au)}</div></div>
    <div class="dp-left" id="dpLeft">${R.queue.length} left on this floor</div>
    <div class="dp-arena"><div class="dp-me" id="dpMe">${buddy("idle", "dpbud", "", "dep")}</div>
      <div class="dp-monwrap" id="dpMonWrap"></div></div>
    <div class="dp-panel" id="dpPanel"></div></div>`;
}
const heartsHTML = () => { const R = D.run; let h = ""; for (let i = 0; i < R.maxHp; i++) h += `<i class="${i < R.hp ? "on" : ""}"></i>`; return h + (R.aegis ? `<em class="dp-aeg" title="Aegis">${R.aegis}</em>` : ""); };
function upHud() { const R = D.run; $("#dpHearts") && ($("#dpHearts").innerHTML = heartsHTML()); $("#dpLeft") && ($("#dpLeft").textContent = `${R.queue.length} left on this floor`); const a = D.root.querySelector(".dp-au"); if (a) a.innerHTML = auTag(R.au); }

async function fight() {
  const R = D.run; if (!R) return;
  if (!R.queue.length) return floorCleared();
  const M = R.queue[0], q = M.boss ? M.hoard[M.k % M.hoard.length] : M.q; R.M = M; R.q = q;
  const wrap = $("#dpMonWrap"); if (!wrap) return;
  wrap.innerHTML = `<div class="dp-mon ${M.elite ? "elite" : ""} ${M.boss ? "boss" : ""} in" id="dpMon">${monsterSVG(M.boss ? M.hoard[0] : q)}</div>
    <div class="dp-mname">${M.boss ? `Warden of Floor ${R.floor}` : esc(monName(q))}${M.elite ? ` <em>elite</em>` : ""}</div>
    <div class="dp-mhp">${Array.from({length: M.max}, (_, i) => `<i class="${i < M.hp ? "on" : ""}"></i>`).join("")}</div>
    <div class="dp-timer"><i id="dpT"></i></div>`;
  $("#dpPanel").innerHTML = `${await QPK.promptHTML(q, "dp-q")}
    <form id="dpForm" class="dp-form" autocomplete="off"><input id="dpIn" placeholder="Type the answer to strike..." spellcheck="false"><button class="pxbtn">Strike</button></form>
    <div class="dp-acts">${R.relics.includes("lantern") && !R.lanternUsed ? `<button class="tnav" data-do="dpLantern">Lantern: first letter</button>` : ""}${R.relics.includes("eye") && !R.eyeUsed ? `<button class="tnav" data-do="dpEye">Oracle's eye: 4 choices</button>` : ""}<button class="tnav" data-do="dpFlee">I don't know</button></div><div class="dp-choices" id="dpCh"></div>`;
  QPK.light($("#dpPanel"), q);
  $("#dpForm").onsubmit = e => { e.preventDefault(); strike($("#dpIn").value); };
  $("#dpIn").focus(); D.busy = false;
  const secs = M.boss ? Math.max(8, R.t - 4) : R.t; R.t0 = performance.now(); R.tl = secs * 1000;
  cancelAnimationFrame(D.raf);
  const tick = now => { if (!D.run || D.run.M !== M || D.busy) return; const p = (now - R.t0) / R.tl; const el = $("#dpT"); if (el) el.style.width = Math.max(0, 100 - p * 100) + "%"; if (p >= 1) return hurt("Too slow!"); D.raf = requestAnimationFrame(tick); };
  D.raf = requestAnimationFrame(tick);
}
async function strike(raw) {
  const R = D.run; if (!R || D.busy || !raw.trim()) return;
  if (!QPK.check(R.q, raw)) { shake($("#dpIn")); sfx("bad"); return hurt("Wrong!"); }
  D.busy = true; cancelAnimationFrame(D.raf);
  const M = R.M, mon = $("#dpMon");
  $("#dpMe")?.classList.add("lunge"); sfx("hit"); mon?.classList.add("hitfx");
  floatTxt(mon, M.boss ? "-1" : "Hit!", "ok");
  M.hp--; M.k = (M.k || 0) + 1;
  await wait(380); $("#dpMe")?.classList.remove("lunge");
  if (M.hp > 0) {
    mon?.classList.remove("hitfx");
    if (M.boss) { await wait(250); return fight(); }
    // elite: retreats to the back of the floor (spaced second hit)
    floatTxt(mon, "It retreats...", "warn"); await wait(600);
    R.queue.push(R.queue.shift()); upHud(); return fight();
  }
  // slain
  mon?.classList.add("die"); sfx("coin");
  const a = Math.round((M.boss ? 15 : M.elite ? 4 : 2) * R.mul); R.au += a; R.kills++;
  R.log.push({q: R.q, ok: 1});
  const st = gStat("dep"); st.kills = (st.kills || 0) + 1; if (M.boss) st.bosses = (st.bosses || 0) + 1; gSave();
  $("#dpPanel").insertAdjacentHTML("beforeend", `<div class="dp-slain">${M.boss ? "The Warden falls!" : `The ${esc(monName(R.q))} was <b>${esc(R.q.a.n)}</b>`} ${auTag("+" + a)}</div>`);
  if (M.boss) burst(mon, 60);
  R.queue.shift(); upHud();
  await wait(M.boss ? 1400 : 900);
  fight();
}
async function hurt(why) {
  const R = D.run; if (!R || D.busy) return;
  D.busy = true; cancelAnimationFrame(D.raf);
  const M = R.M, q = R.q;
  $("#dpMon")?.classList.add("attack");
  await wait(220);
  if (R.aegis) { R.aegis--; floatTxt($("#dpMe"), "Blocked!", "ok"); sfx("thud"); }
  else { R.hp--; shake($("#dpMe")); sfx("bad"); const h = $("#dpHurt"); if (h) { h.classList.remove("on"); void h.offsetWidth; h.classList.add("on"); } }
  upHud();
  R.log.push({q, ok: 0});
  $("#dpIn") && ($("#dpIn").disabled = true);
  $("#dpPanel").insertAdjacentHTML("beforeend", `<div class="dp-reveal"><small>${esc(why)} The answer was</small><b>${esc(q.a.n)}</b>${QPK.fact(q) && QPK.fact(q) !== q.a.n ? `<span class="mut tiny">${esc(QPK.fact(q))}</span>` : ""}<button class="pxbtn" id="dpOn">${R.hp > 0 ? "Fight on &rarr;" : "..."}</button></div>`);
  if (R.hp <= 0) { await wait(900); return death(); }
  if (M.boss) M.k = (M.k || 0) + 1;              // boss: next card from its hoard
  else R.queue.push(R.queue.shift());             // the monster waits at the back of the floor
  const go = () => { document.removeEventListener("keydown", kd); fight(); };
  const kd = e => { if (e.key === "Enter") { e.preventDefault(); go(); } };
  setTimeout(() => document.addEventListener("keydown", kd), 250);
  $("#dpOn").onclick = go; $("#dpOn").focus();
}
function floorCleared() {
  const R = D.run; const bonus = Math.round(5 * R.mul); R.au += bonus; upHud();
  sfx("fanfare");
  const opts = shuffle(Object.keys(RELICS).filter(k => k !== "wind" || R.hp < R.maxHp)).slice(0, 3);
  $("#dpMonWrap").innerHTML = `<div class="dp-chest open"><i></i></div>`;
  $("#dpPanel").innerHTML = `<div class="dp-floorup"><div class="kick">Floor ${R.floor} cleared ${auTag("+" + bonus)}</div><h3 class="pxh">A chest! Take one relic.</h3>
    <div class="dp-relpick">${opts.map(k => `<button class="dp-relbtn" data-do="dpRelic" data-arg="${k}" style="--rc:${RELIC_ICON[k]}"><span class="dp-rel big"><i></i></span><b>${esc(RELICS[k][0])}</b><small>${esc(RELICS[k][1])}</small></button>`).join("")}</div>
    <button class="tnav" data-do="dpRelic" data-arg="">Leave it and descend</button></div>`;
}
function dpRelic(k) {
  const R = D.run; if (!R) return;
  if (k && RELICS[k]) { RELICS[k][2](R); if (k !== "wind" && k !== "aegis") R.relics.push(k); sfx("coin"); }
  nextFloor();
}
function death() {
  const R = D.run; cancelAnimationFrame(D.raf);
  const st = gStat("dep"); st.runs = (st.runs || 0) + 1; gSave();
  const got = gEarn("dep", R.au); K.trophyCheck?.();
  const missed = [...new Map(R.log.filter(l => !l.ok).map(l => [l.q.g + l.q.a.id, l.q])).values()];
  D.run = null;
  $("#dpPanel").innerHTML = "";
  const c = document.createElement("div"); c.className = "dp-end";
  c.innerHTML = `<div class="dp-endin"><div class="kick bad">You fell on floor ${R.floor}</div><h2 class="pxh">The Depths keep you... for now.</h2>
    <div class="dp-endstats"><div><b>${R.floor}</b><small>floor</small></div><div><b>${R.kills}</b><small>slain</small></div><div>${auTag("+" + got)}<small>Aurei${got < R.au ? " (daily cap)" : ""}</small></div></div>
    ${missed.length ? `<div class="dp-missed"><small>The ones that got you</small>${missed.slice(0, 12).map(q => `<div><span class="qp-deck" style="--dc:${DECKCOL[q.g] || "#9fb3c8"}">${esc(QPK.name[q.g])}</span><b>${esc(q.a.n)}</b><span class="mut">${esc(QPK.fact(q))}</span></div>`).join("")}</div>` : ""}
    <div class="bpe-act"><button class="pxbtn big" data-do="dpGo">Descend again</button><button class="tnav" data-do="openGames">Back to games</button></div></div>`;
  D.root.querySelector(".dp")?.appendChild(c);
}
function dpLantern() { const R = D.run; if (!R || R.lanternUsed) return; R.lanternUsed = true; const n = R.q.a.n; floatTxt($("#dpIn"), `Starts with "${n[0]}" · ${n.length} letters`, "warn"); $("#dpIn").focus(); D.root.querySelector('[data-do="dpLantern"]')?.remove(); }
function dpEye() {
  const R = D.run; if (!R || R.eyeUsed) return; R.eyeUsed = true; D.root.querySelector('[data-do="dpEye"]')?.remove();
  $("#dpCh").innerHTML = QPK.choices(R.q).map(o => `<button class="tnav" data-v="${esc(o)}">${esc(o)}</button>`).join("");
  $("#dpCh").querySelectorAll("button").forEach(b => b.onclick = () => strike(b.dataset.v));
}
const dpFlee = () => hurt("You hesitated.");
const dpGo = () => { sfx("click"); newRun(); };
const dpQuit = () => { if (D.run && D.run.au) { if (!confirm("Leave the Depths? You keep the Aurei you've earned on this run.")) return; gEarn("dep", D.run.au); const st = gStat("dep"); st.runs = (st.runs || 0) + 1; gSave(); } cancelAnimationFrame(D.raf); D.run = null; ACT.openGames(); };
Object.assign(ACT, {dpGo, dpRelic, dpLantern, dpEye, dpFlee, dpQuit});
K.register("dep", {start: dpStart, stop: () => { cancelAnimationFrame(D.raf); D.run = null; }});
})();
