/* ================================================================== STILL WATERS
   A quiet lake, a dock, a campfire. Cast, wait for a bite, reel in: the fish asks a question from a deck you've started
   (GAMEKIT.qp). No timers on the question. Answer to land it; a wrong answer and it slips the hook (you see the answer).
   Each deck is a species; RARITY comes from how weak the card is (your shakiest cards are the rare fish). The sky follows
   your clock (day / dusk / night). Journal: species per deck, biggest catch, recent catches with their facts.
   Practice only: SRS cards are not changed. Stats in SH.gm.wat {caught, sp:{g:{n, big, r:[c,u,r,l]}}, log:[...]}; Aurei via gEarn("wat"). */
(function () {
"use strict";
const K = window.GAMEKIT, {sfx, gEarn, gStat, gSave, rnd, pick, shuffle, wait, auTag, burst, floatTxt, shake} = K, QPK = K.qp;
const WT = {root: null, pool: null, phase: "idle", q: null, timers: [], tab: "lake", choices: false};
const FISH = {world: "Map Carp", cur: "Goldfish", cap: "Capital Pike", flag: "Banner Tetra", riv: "River Trout", sea: "Sea Bass", mtn: "Alpine Char", elem: "Glow Eel",
  astra: "Starfish", pres: "Oval Sturgeon", ukpm: "Westminster Kipper", sci: "Lab Guppy", ev: "Coelacanth", sp: "Cosmic Jelly", bone: "Bonefish", mus: "Mighty Mullet",
  tube: "Tube Eel", apt: "Flying Fish", lm: "Monument Koi", city: "Urban Catfish", pop: "Shoal Sardine", iso: "Passport Perch", tel: "Dial Dory"};
const fishName = g => FISH[g] || `${QPK.name[g] || "Mystery"} Minnow`;
const RAR = [["Common", "#b7c4d1", 1], ["Uncommon", "#6ee07a", 2], ["Rare", "#4fb3e8", 4], ["Legendary", "#f2c84b", 8]];
const clear = () => { WT.timers.forEach(clearTimeout); WT.timers = []; };
const later = (f, ms) => WT.timers.push(setTimeout(f, ms));
function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
const skyNow = () => { const h = new Date().getHours(); return h >= 7 && h < 17 ? "day" : (h >= 17 && h < 20) || (h >= 5 && h < 7) ? "dusk" : "night"; };

function fishSVG(g, rar) {   // a little pixel fish in the deck's colour, fins by rarity
  const col = (typeof DECKCOL !== "undefined" && DECKCOL[g]) || "#4fb3e8";
  const rows = ["....KKKK......", "..KKccccKK..KK", ".KcccccccccKcK", "KcWKccccccccK.", "KccccccccccKcK", ".KKccccccKK..KK", "...KKKKKK......"];
  const pal = {K: "#0e1620", c: col, W: "#fff"};
  let h = ""; rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) h += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${pal[ch]}"/>`; }));
  return `<svg class="wt-fish r${rar}" viewBox="0 0 15 7" shape-rendering="crispEdges">${h}<rect x="5" y="2" width="5" height="1" fill="rgba(255,255,255,.35)"/></svg>`;
}

/* ---------------------------------------------------------------- scene */
function scene() {
  const sky = skyNow(), stars = sky === "night" ? Array.from({length: 46}, () => `<i style="left:${rnd(100)}%;top:${rnd(48)}%;--d:${(Math.random() * 4).toFixed(1)}s;--s:${1 + rnd(2)}px"></i>`).join("") : "";
  const flies = sky !== "day" ? Array.from({length: 10}, () => `<i style="left:${8 + rnd(40)}%;top:${48 + rnd(30)}%;--d:${(Math.random() * 6).toFixed(1)}s"></i>`).join("") : "";
  return `<div class="wt-scene ${sky}" id="wtScene"><div class="wt-sky"><div class="wt-stars">${stars}</div><i class="wt-orb"></i><i class="wt-cloud c1"></i><i class="wt-cloud c2"></i></div>
    <div class="wt-hills"><i class="h1"></i><i class="h2"></i></div>
    <div class="wt-lake" id="wtLake"><i class="wt-glint"></i><i class="wt-shim s1"></i><i class="wt-shim s2"></i><i class="wt-shim s3"></i><i class="wt-orbref"></i></div>
    <div class="wt-shore"></div><div class="wt-fire"><i class="f1"></i><i class="f2"></i><i class="f3"></i><b class="logs"></b><span class="smk"></span><span class="smk s2"></span></div>
    <div class="wt-flies">${flies}</div>
    <div class="wt-dock"><i></i></div>
    <div class="wt-me" id="wtMe">${buddy("idle", "wtbud", "", "wat")}</div>
    <svg class="wt-line" id="wtLine" viewBox="0 0 100 100" preserveAspectRatio="none"><path id="wtLinePath" d=""/></svg>
    <div class="wt-bob" id="wtBob"><i></i></div><div class="wt-ripples" id="wtRip"></div></div>`;
}
function wtStart(root) { WT.root = root; render(); }
async function render() {
  clear(); WT.phase = "loading";
  WT.root.innerHTML = `<div class="wt">${scene()}<div class="wt-ui" id="wtUi"><div class="gload"><i></i><span>Baiting the hook...</span></div></div></div>`;
  WT.pool = await QPK.build();
  WT.phase = "idle"; ui(); rodRest();
}
function ui() {
  const st = gStat("wat"), n = WT.pool?.length || 0;
  $("#wtUi").innerHTML = `<div class="wt-top"><button class="gback" data-do="openGames">&larr; Games</button>
      <div class="wt-tabs"><button class="${WT.tab === "lake" ? "on" : ""}" data-do="wtTab" data-arg="lake">Lake</button><button class="${WT.tab === "journal" ? "on" : ""}" data-do="wtTab" data-arg="journal">Journal</button></div>
      <div class="wt-tally">${st.caught || 0} caught · ${auTag(K.gToday("wat"))}</div></div>
    ${WT.tab === "journal" ? journal() : `<div class="wt-card" id="wtCard">${n ? `<div class="wt-hint"><b>Still Waters</b><span>Cast your line. When the float dips, reel in. Each fish asks a question from your decks; the rare ones are your shakiest cards.</span></div><button class="pxbtn big" data-do="wtCast" id="wtCastBtn">Cast <kbd>Space</kbd></button>` : `<div class="wt-hint"><b>The lake is empty</b><span>Study a few cards in any deck and the fish will come.</span></div>`}</div>`}`;
}
function rodRest() { line(null); const b = $("#wtBob"); if (b) b.className = "wt-bob"; }
function line(to) {   // fishing line from the rod tip (explorer's hand) to the float
  const p = $("#wtLinePath"); if (!p) return;
  if (!to) { p.setAttribute("d", ""); return; }
  const sx = 22, sy = 52, [tx, ty] = to, mx = (sx + tx) / 2, my = Math.max(sy, ty) + 6;
  p.setAttribute("d", `M${sx} ${sy} Q${mx} ${my} ${tx} ${ty}`);
}
function ripple(x, y, big) { const r = $("#wtRip"); if (!r) return; const e = document.createElement("i"); e.className = big ? "big" : ""; e.style.left = x + "%"; e.style.top = y + "%"; r.appendChild(e); setTimeout(() => e.remove(), 1800); }

/* ---------------------------------------------------------------- fishing */
function wtCast() {
  if (WT.phase !== "idle" || !WT.pool?.length) return;
  clear(); WT.phase = "cast"; sfx("whoosh");
  const x = 40 + Math.random() * 42, y = 66 + Math.random() * 18; WT.at = [x, y];
  const b = $("#wtBob"); b.style.left = x + "%"; b.style.top = y + "%"; b.className = "wt-bob fly";
  $("#wtMe")?.classList.add("cast");
  $("#wtCard").innerHTML = `<div class="wt-wait"><span>Waiting for a bite</span><i></i><i></i><i></i></div><button class="tnav" data-do="wtReelIn">Reel in</button>`;
  later(() => { $("#wtMe")?.classList.remove("cast"); b.className = "wt-bob float"; line(WT.at); sfx("splash"); ripple(x, y, true); WT.phase = "wait"; nibble(0); }, 650);
}
function nibble(k) {
  const wait0 = 1200 + Math.random() * 2600;
  later(() => {
    if (WT.phase !== "wait") return;
    if (k < 2 && Math.random() < .55) { const b = $("#wtBob"); b.classList.add("nib"); ripple(...WT.at); sfx("tick"); later(() => b.classList.remove("nib"), 400); return nibble(k + 1); }
    bite();
  }, wait0);
}
function bite() {
  WT.phase = "bite"; const b = $("#wtBob"); b.className = "wt-bob float bite"; ripple(...WT.at, true); sfx("splash");
  $("#wtCard").innerHTML = `<div class="wt-bite">A bite!</div><button class="pxbtn big" data-do="wtReel" id="wtReelBtn">Reel in <kbd>Space</kbd></button>`;
  $("#wtReelBtn")?.focus();
  later(() => { if (WT.phase !== "bite") return; WT.phase = "idle"; b.className = "wt-bob float"; $("#wtCard").innerHTML = `<div class="wt-hint"><b>It got away</b><span>Too slow on the reel. The lake is patient; cast again.</span></div><button class="pxbtn big" data-do="wtCast">Cast <kbd>Space</kbd></button>`; rodRest(); }, 2600);
}
function chooseQ() {
  const P = WT.pool, top = P.slice(0, Math.min(P.length, 40));
  const q = Math.random() < .6 ? top[Math.floor(Math.random() ** 1.6 * top.length)] : pick(P);
  const rank = P.indexOf(q) / P.length, rar = rank < .1 ? 3 : rank < .3 ? 2 : rank < .6 ? 1 : 0;
  return {...q, rar, size: Math.round((12 + (hash(q.a.id) % 60)) * (1 + rar * .35))};
}
async function wtReel() {
  if (WT.phase !== "bite") return;
  clear(); WT.phase = "q"; WT.choices = false; sfx("click");
  const q = WT.q = chooseQ(), b = $("#wtBob"); b.className = "wt-bob float tug";
  $("#wtCard").innerHTML = `<div class="wt-qhead"><span style="color:${RAR[q.rar][1]}">${RAR[q.rar][0]}</span> ${esc(fishName(q.g))} on the line...</div>${await QPK.promptHTML(q, "wt-q")}
    <form id="wtForm" class="wt-form" autocomplete="off"><input id="wtIn" placeholder="Your answer..." spellcheck="false"><button class="pxbtn">Land it</button></form>
    <div class="wt-acts"><button class="tnav" data-do="wtChoices">Show choices (half Aurei)</button><button class="tnav" data-do="wtLet">Let it go</button></div><div class="wt-ch" id="wtCh"></div>`;
  QPK.light($("#wtCard"), q);
  $("#wtForm").onsubmit = e => { e.preventDefault(); answer($("#wtIn").value); };
  $("#wtIn").focus();
}
function wtChoices() {
  if (WT.phase !== "q" || WT.choices) return; WT.choices = true;
  $("#wtCh").innerHTML = QPK.choices(WT.q).map(o => `<button class="tnav" data-v="${esc(o)}">${esc(o)}</button>`).join("");
  $("#wtCh").querySelectorAll("button").forEach(b => b.onclick = () => answer(b.dataset.v));
}
async function answer(raw) {
  if (WT.phase !== "q" || !raw.trim()) return;
  const q = WT.q;
  if (!QPK.check(q, raw)) { if (!WT.choices && raw.trim().length && !WT.miss1) { WT.miss1 = true; shake($("#wtIn")); sfx("bad"); floatTxt($("#wtIn"), "The line strains... one more try", "warn"); $("#wtIn").select(); return; } return slip(); }
  WT.phase = "land"; WT.miss1 = false;
  const st = gStat("wat"); st.caught = (st.caught || 0) + 1; st.sp ||= {}; const sp = st.sp[q.g] ||= {n: 0, big: 0, r: [0, 0, 0, 0]};
  sp.n++; sp.r[q.rar]++; const rec = q.size > sp.big; if (rec) sp.big = q.size;
  sp.ids ||= []; const fresh = !sp.ids.includes(q.a.id); if (fresh) { sp.ids.push(q.a.id); if (sp.ids.length > 800) sp.ids.shift(); }
  st.log = [[q.g, q.a.id, q.a.n, q.size, q.rar, Date.now(), QPK.fact(q)], ...(st.log || [])].slice(0, 120);
  const got = gEarn("wat", WT.choices ? Math.max(1, Math.floor(RAR[q.rar][2] / 2)) : RAR[q.rar][2]); gSave(); K.trophyCheck?.();
  const b = $("#wtBob"); b.className = "wt-bob"; line(null); ripple(...WT.at, true); sfx("splash");
  $("#wtMe")?.classList.add("reel");
  const leap = document.createElement("div"); leap.className = "wt-leap"; leap.innerHTML = fishSVG(q.g, q.rar); leap.style.left = WT.at[0] + "%"; leap.style.top = WT.at[1] + "%"; $("#wtScene").appendChild(leap); setTimeout(() => leap.remove(), 1500);
  await wait(500); sfx(q.rar >= 2 ? "fanfare" : "ok"); $("#wtMe")?.classList.remove("reel");
  $("#wtCard").innerHTML = `<div class="wt-catch r${q.rar}"><div class="wt-fishbig">${fishSVG(q.g, q.rar)}</div>
      <div class="kick" style="color:${RAR[q.rar][1]}">${RAR[q.rar][0]} catch${rec ? " · new record!" : ""}${fresh ? " · new for your journal" : ""}</div>
      <h3 class="pxh">${esc(q.a.n)}</h3><div class="mut tiny">a ${esc(fishName(q.g))}</div><div class="mut tiny">${q.size} cm · ${esc(QPK.name[q.g])}</div>
      ${QPK.fact(q) && QPK.fact(q) !== q.a.n ? `<p class="wt-fact">${esc(QPK.fact(q))}</p>` : ""}<div class="wt-au">${auTag("+" + got)}</div></div>
    <button class="pxbtn big" data-do="wtAgain" id="wtAgainBtn">Cast again <kbd>Space</kbd></button>`;
  if (q.rar >= 2) burst($("#wtCard"), q.rar === 3 ? 60 : 30, ["#f2c84b", "#4fb3e8", "#fff"]);
  WT.phase = "caught"; $("#wtAgainBtn")?.focus();
}
function slip(let_) {
  const q = WT.q; WT.phase = "caught"; WT.miss1 = false; clear();
  $("#wtBob").className = "wt-bob"; line(null); ripple(...WT.at); sfx(let_ ? "splash" : "bad");
  $("#wtCard").innerHTML = `<div class="wt-slip"><div class="kick">${let_ ? "You let it go" : "It slipped the hook"}</div><h3 class="pxh">${esc(q.a.n)}</h3>${QPK.fact(q) && QPK.fact(q) !== q.a.n ? `<p class="wt-fact">${esc(QPK.fact(q))}</p>` : ""}<p class="mut tiny">It'll be back in the lake. Fish swim in circles.</p></div>
    <button class="pxbtn big" data-do="wtAgain" id="wtAgainBtn">Cast again <kbd>Space</kbd></button>`;
  $("#wtAgainBtn")?.focus();
}
const wtLet = () => { if (WT.phase === "q") slip(true); };
const wtAgain = () => { WT.phase = "idle"; rodRest(); wtCast(); };
const wtReelIn = () => { if (WT.phase !== "wait" && WT.phase !== "cast") return; clear(); WT.phase = "idle"; rodRest(); ui(); };
function wtTab(t) { if (WT.phase === "q" || WT.phase === "bite") return; clear(); WT.tab = t; WT.phase = "idle"; rodRest(); ui(); }

/* ---------------------------------------------------------------- journal */
function journal() {
  const st = gStat("wat"), sp = st.sp || {}, inPool = new Set((WT.pool || []).map(q => q.g));
  const decks = [...new Set([...Object.keys(sp), ...inPool])].sort((a, b) => (sp[b]?.n || 0) - (sp[a]?.n || 0));
  const f = WT.jsp && sp[WT.jsp] ? WT.jsp : null, log = (st.log || []).filter(l => !f || l[0] === f);
  const poolN = g => (WT.pool || []).filter(q => q.g === g).length;
  return `<div class="wt-journal"><h3 class="pxh">Angler's journal</h3>
    <div class="wt-jhow">Every deck you've started is a <b>species</b> in this lake, and every fish is one of that deck's cards: land it by answering it.
      <b>Rarity</b> shows how shaky the card is for you: ${RAR.map(r => `<span class="wt-rl" style="--c:${r[1]}">${r[0]}</span>`).join(" ")} (Legendary = your weakest cards, worth the most Aurei).
      <b>Size</b> is just for fun. Catching a card you haven't landed before adds it to that species' page. Tap a species to see its catches.</div>
    <div class="wt-species">${decks.map(g => { const s = sp[g], n = poolN(g), u = s?.ids?.length || 0; return `<button class="wt-spc ${s ? "" : "unk"} ${f === g ? "on" : ""}" data-do="wtSp" data-arg="${g}">
      <div class="wt-spf">${fishSVG(g, s ? Math.max(...[3, 2, 1, 0].filter(i => s.r[i])) : 0)}</div><b>${s ? esc(fishName(g)) : "???"}</b><small>${esc(QPK.name[g] || g)}</small>
      ${s ? `<div class="wt-spn">${s.n} landed · biggest ${s.big} cm</div><div class="wt-spn mut">${u} different card${u === 1 ? "" : "s"}</div>
        <div class="wt-rr">${RAR.map((r, i) => `<i style="--c:${r[1]}" title="${r[0]}">${s.r[i]}<em>${r[0][0]}</em></i>`).join("")}</div>` : `<div class="wt-spn mut">Not caught yet</div>`}</button>`; }).join("")}</div>
    <h4>${f ? `${esc(fishName(f))} catches <button class="tnav sm" data-do="wtSp" data-arg="">Show all</button>` : "Recent catches"}</h4>
    <div class="wt-log">${log.length ? log.map(l => `<div><span class="wt-dot" style="background:${RAR[l[4]][1]}" title="${RAR[l[4]][0]}"></span><b>${esc(l[2])}</b><small>${esc(fishName(l[0]))} · ${l[3]} cm · ${new Date(l[5]).toLocaleDateString(undefined, {day: "numeric", month: "short"})}</small><span class="mut tiny">${esc(l[6] && l[6] !== l[2] ? l[6] : "")}</span></div>`).join("") : `<p class="mut">Nothing landed yet. Cast a line on the Lake tab.</p>`}</div></div>`;
}
function wtSp(g) { WT.jsp = WT.jsp === g ? null : g || null; ui(); }

function key(e) {
  if (!WT.root?.isConnected) return document.removeEventListener("keydown", key);
  if (e.target.tagName === "INPUT") return;
  if (e.code === "Space") { e.preventDefault(); if (WT.phase === "idle") wtCast(); else if (WT.phase === "bite") wtReel(); else if (WT.phase === "caught") wtAgain(); }
}
document.addEventListener("keydown", key);
Object.assign(ACT, {wtCast, wtReel, wtChoices, wtLet, wtAgain, wtReelIn, wtTab, wtSp});
K.register("wat", {start: r => { document.removeEventListener("keydown", key); document.addEventListener("keydown", key); wtStart(r); }, stop: () => { clear(); WT.phase = "idle"; document.removeEventListener("keydown", key); }});
})();
