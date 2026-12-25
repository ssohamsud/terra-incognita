/* ================================================================== INCOGNITA GAMES
   Laid-back games next to the serious decks. Loaded after the main page script, so it can use the page's globals
   ($, esc, norm, strip, shLoad, shSave, wallet, buddy, avatarSVG, SHOP, SHOPI, EARN, ACT ...).
   - Top bar: Study / Games / Outpost tabs in the middle, your explorer as the menu for everything else (#gMe).
   - Games hub (#gamesview): game cards, today's Aurei from games, game trophies.
   - Rewards: Aurei from games are kept in the shop doc as SH.gau (wallet() adds it), capped per game per day (G_CAP);
     per-game stats in SH.gm[game]; today's tally in SH.gday {d, <game>: aurei}.
   - Games: Border Patrol (bp), Wayfinder (way.js), Forgotten Depths (depths.js), Still Waters (waters.js); the last three load on demand. */
(function () {
"use strict";
const G_CAP = 300;
const today = () => new Date().toLocaleDateString("en-CA");
const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const wait = ms => new Promise(r => setTimeout(r, ms));

/* ---------------------------------------------------------------- rewards + stats */
function gs() { const sh = shLoad(); sh.gm ||= {}; sh.gau ||= 0; if (!sh.gday || sh.gday.d !== today()) sh.gday = {d: today()}; return sh; }
function gEarn(game, amt) {
  const sh = gs(), got = sh.gday[game] || 0, a = Math.max(0, Math.min(Math.round(amt), G_CAP - got));
  if (a) { sh.gday[game] = got + a; sh.gau += a; shSave(); }
  return a;
}
const gStat = game => (gs().gm[game] ||= {});
const gToday = game => gs().gday[game] || 0;
const gSave = () => shSave();

/* ---------------------------------------------------------------- tiny sound kit (Web Audio, no files) */
const SND = {on: localStorage.getItem("terra-gsnd") !== "0", ctx: null};
function actx() { if (!SND.ctx) { try { SND.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } } if (SND.ctx.state === "suspended") SND.ctx.resume(); return SND.ctx; }
function tone(f, d, type = "sine", vol = .12, t0 = 0, slide) {
  const C = actx(); if (!C || !SND.on) return; const t = C.currentTime + t0, o = C.createOscillator(), g = C.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(g).connect(C.destination); o.start(t); o.stop(t + d + .05);
}
function noise(d, vol = .1, hp = 800, t0 = 0, lp) {
  const C = actx(); if (!C || !SND.on) return; const t = C.currentTime + t0, n = Math.floor(C.sampleRate * d), b = C.createBuffer(1, n, C.sampleRate), x = b.getChannelData(0);
  for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain(); s.buffer = b; f.type = "highpass"; f.frequency.value = hp; g.gain.value = vol;
  let node = s.connect(f); if (lp) { const l = C.createBiquadFilter(); l.type = "lowpass"; l.frequency.value = lp; node = node.connect(l); } node.connect(g).connect(C.destination); s.start(t);
}
const SFX = {
  stamp() { tone(90, .18, "sine", .5, 0, 45); noise(.12, .35, 200, 0, 1800); },
  paper() { noise(.22, .07, 2500); },
  ok() { tone(660, .12, "triangle", .12); tone(990, .18, "triangle", .12, .09); },
  bad() { tone(160, .28, "square", .06, 0, 110); },
  coin() { [988, 1319, 1760].forEach((f, i) => tone(f, .12, "square", .045, i * .06)); },
  click() { tone(1400, .03, "square", .03); },
  tick() { tone(2200, .02, "square", .02); },
  whoosh() { noise(.35, .06, 600); },
  fanfare() { [523, 659, 784, 1047].forEach((f, i) => tone(f, .3, "triangle", .1, i * .11)); },
  splash() { noise(.5, .16, 300, 0, 4000); tone(300, .2, "sine", .05, 0, 120); },
  hit() { noise(.1, .25, 300, 0, 3000); tone(140, .12, "square", .08, 0, 70); },
  thud() { tone(70, .2, "sine", .4, 0, 40); },
};
const sfx = k => { try { SFX[k]?.(); } catch {} };

/* ---------------------------------------------------------------- shared visuals */
function burst(el, n = 40, cols = ["#f2c84b", "#ff5d73", "#4fb3e8", "#6ee07a", "#c77dff"]) {
  if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const r = el.getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    const p = document.createElement("i"); p.className = "gconf";
    const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 260;
    p.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 3}px;background:${pick(cols)};--dx:${Math.cos(a) * v}px;--dy:${Math.sin(a) * v - 140}px;--r:${rnd(720) - 360}deg`;
    document.body.appendChild(p); setTimeout(() => p.remove(), 1300);
  }
}
function floatTxt(el, txt, cls = "") {
  if (!el) return; const r = el.getBoundingClientRect(), f = document.createElement("div");
  f.className = "gfloat " + cls; f.textContent = txt; f.style.left = (r.left + r.width / 2) + "px"; f.style.top = (r.top + r.height / 3) + "px";
  document.body.appendChild(f); setTimeout(() => f.remove(), 1400);
}
function shake(el, k = "gshake") { if (!el) return; el.classList.remove(k); void el.offsetWidth; el.classList.add(k); }
const AU_ICON = `<svg class="au" viewBox="0 0 8 8" shape-rendering="crispEdges"><path fill="#8a5a14" d="M2 0h4v1h1v1h1v4H7v1H6v1H2V7H1V6H0V2h1V1h1z"/><path fill="#f2c84b" d="M2 1h4v1h1v4H6v1H2V6H1V2h1z"/><path fill="#fff3b0" d="M2 2h1v1H2zM3 1h2v1H3z"/><path fill="#b98523" d="M4 3h1v2H4z"/></svg>`;
const auTag = n => `<span class="gau">${AU_ICON}<b>${n}</b></span>`;
const randEq = () => {
  const by = s => SHOP.filter(it => it[1] === s && it[3] >= 0).map(it => it[0]);
  const body = rnd(2), hs = body ? pick([4, 5, 6, 7, 8, 9, 10, 3, 11, 14, 18, 19, 20, 21, 22, 23, 25, 28, 29]) : pick([0, 1, 2, 3, 11, 0, 2, 12, 13, 14, 15, 16, 17, 18, 19, 24, 25, 26, 27, 30]);
  return {body, hs, ey: rnd(6), fx: Math.random() < .35 ? pick(body ? [1, 2, 6, 7, 12, 13, 17, 18, 19, 20, 21] : [1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 13, 14, 15, 16, 20, 22]) : 0, skin: rnd(SKINS.length), hair: Math.random() < .88 ? rnd(9) : rnd(HAIRS.length), hat: Math.random() < .55 ? pick(by("hat")) : "hat0", coat: pick(by("coat")), gear: Math.random() < .5 ? pick(by("gear")) : "gear0", pet: Math.random() < .12 ? pick(by("pet")) : "pet0", bg: "bg0"};
};
const figure = (eq, cls = "") => `<span class="gfig ${cls}">${avatarSVG(eq, false, "avs")}</span>`;
window.GAMEKIT = {gEarn, gStat, gToday, gSave, sfx, SND, burst, floatTxt, shake, auTag, AU_ICON, randEq, figure, rnd, pick, shuffle, clamp, wait, G_CAP, today};

/* ---------------------------------------------------------------- QUESTION POOL for the Depths and Still Waters (10 Dec)
   Every card you've SEEN in any started deck (not archived), with a weakness score from its SRS record
   [due, ivl, ease, reps, lapses, step]: lapses weigh most, then low ease, short interval, still learning, overdue.
   Prompts: a text clue where the deck has one; a flag picture (Flags); or a small map with the place lit up (map decks).
   Answers are checked with the deck's own spellings (okAns). Nothing here changes your SRS cards: it's practice. */
const QP_JSON = {rail: "rail.json", world: "game.json", tube: "tube.json", elem: "elements.json", cur: "currency.json", cap: "capitals.json", flag: "flags.json", city: "cities.json", riv: "rivers.json", mtn: "mountains.json", pop: "populations.json", astra: "astra.json", pres: "presidents.json", apt: "airportq.json", ukpm: "ukpm.json", sci: "scientists.json", lm: "landmarks.json", ev: "events.json", sp: "space.json", bone: "bones.json", mus: "muscles.json", sea: "seas.json", iso: "isocodes.json", tel: "phone.json", atlas: "atlas.json"};
const QP_MAP = {world: "world.svg", riv: "rivers.svg", sea: "seas.svg", mus: "muscles.svg", tube: "tube.svg", rail: "rail.svg"};
const QP_NAME = {rail: "UK stations", world: "Subdivisions", tube: "Tube", elem: "Elements", cur: "Currencies", cap: "Capitals", flag: "Flags", city: "Cities", riv: "Rivers", mtn: "Mountains", pop: "Populations", astra: "Constellations", pres: "US presidents", apt: "Airports", ukpm: "UK PMs", sci: "Scientists", lm: "Landmarks", ev: "Key events", sp: "Space", bone: "Bones", mus: "Muscles", sea: "Seas & lakes", iso: "Country codes", tel: "Dialling codes", atlas: "Atlas"};
const QP = {json: {}, svg: {}};
const QP_ATL = new Set(["flag", "cap", "city", "cur", "high", "sov"]);
async function qpJSON(g) { if (!QP.json[g]) QP.json[g] = fetch(QP_JSON[g]).then(r => r.json()).catch(() => null); return QP.json[g]; }
async function qpSVG(g) { if (!QP.svg[g]) QP.svg[g] = fetch(QP_MAP[g]).then(r => r.text()).then(t => t.replace(/^[\s\S]*?(<svg)/, "$1").replace(/\sid="[^"]*"/, "")).catch(() => ""); return QP.svg[g]; }
const qpWeak = r => { const [due, ivl, ease, reps, lapses, step] = r; const od = Math.max(0, (Date.now() - due) / 864e5);
  return lapses * 3 + (2500 - Math.min(2500, ease || 2500)) / 250 + (step >= 0 ? 2.5 : 0) + 4 / (1 + (ivl || 0)) + Math.min(3, od / Math.max(1, ivl || 1)); };
function qpPrompt(g, a, D) {
  const grp = D.countries?.[a.c]?.name || "";
  switch (g) {
    case "cur": case "cap": return {text: a.q, kind: "text"};
    case "pop": return {text: `Population ${a.q}`, sub: `A country in ${a.cont}`, kind: "text"};
    case "apt": return {text: a.q, sub: `Airport code · ${a.cont}. Which city?`, kind: "code"};
    case "tel": return {text: a.q, sub: `Dialling code · ${a.cont}. Which country?`, kind: "code"};
    case "iso": return {text: a.q, sub: `Country code (${a.a2}) · ${a.cont}. Which country?`, kind: "code"};
    case "mtn": return {text: a.q, sub: "Which mountain?", kind: "text"};
    case "sci": return {text: a.q, sub: "Who discovered or made it?", kind: "text"};
    case "ev": return {text: a.q, sub: "What year? (e.g. 1066, or 44 BC)", kind: "text"};
    case "pres": return {text: `US president ${a.q}`, kind: "text"};
    case "ukpm": return {text: `UK prime minister ${a.q}`, kind: "text"};
    case "sp": return {text: a.t, sub: a.q, kind: "text"};
    case "elem": return {text: `Element ${a.sym}`, sub: `Atomic number ${a.z}`, kind: "code"};
    case "lm": return {text: a.desc || a.t, sub: "Which landmark?", kind: "text"};
    case "bone": return {text: a.t.split(" · ").slice(1).join(" · ") || a.t, sub: `Which bone? (${a.t.split(" · ")[0]})`, kind: "text"};
    case "astra": return {text: `Constellation ${a.t.split(" · ")[0]}`, sub: "Its Latin name?", kind: "text"};
    case "city": return {text: `A city of ${a.t.split(" · ")[1] || "millions"}`, sub: `in ${a.t.split(" · ")[0]}`, kind: "text"};
    case "flag": return {text: "Whose flag is this?", kind: "flag", code: a.code};
    case "world": return {text: a.t ? `A ${a.t.toLowerCase()} of ${grp}` : grp, kind: "map"};
    case "tube": return {text: "Which station?", sub: grp ? `${grp} line` : "", kind: "map"};
    case "rail": return {text: "Which station?", sub: grp, kind: "map"};
    case "riv": return {text: "Which river?", sub: a.t, kind: "map"};
    case "sea": return {text: `Which ${a.t.toLowerCase()}?`, sub: grp, kind: "map"};
    case "mus": return {text: "Which muscle?", sub: a.t, kind: "map"};
    case "atlas": { const pl = D.nations?.[a.k]?.n || "";   // 13 Dec: Atlas facts (the per-country decks were archived into it)
      if (a.f === "flag") return {text: "Whose flag is this?", kind: "flag", code: D.nations[a.k].code};
      if (a.f === "cap") return {text: `Capital of ${pl}`, kind: "text"};
      if (a.f === "city") return {text: `Biggest city of ${pl}`, kind: "text"};
      if (a.f === "cur") return {text: `Currency of ${pl}`, kind: "text"};
      if (a.f === "high") return {text: `Highest point of ${pl}`, kind: "text"};
      if (a.f === "sov") return {text: `${pl}: ${a.q.toLowerCase()}?`, kind: "text"};
      if (a.f === "iso") return {text: a.n.split(" ")[0], sub: `Country code · ${a.cont}. Which place?`, kind: "code", ans: pl};
      if (a.f === "tel") return {text: a.n, sub: `Dialling code · ${a.cont}. Which place?`, kind: "code", ans: pl}; }
  }
  return {text: a.q || a.t || "?", kind: "text"};
}
async function qpBuild(opt = {}) {   // -> [{g, a, r, w, D, n}] sorted weakest first
  const decks = Object.keys(QP_JSON).filter(g => { try { return !ARCHIVED.has(g) && Object.keys(deckCards(g)).length; } catch { return false; } });
  const out = [];
  await Promise.all(decks.map(async g => {
    const D = await qpJSON(g); if (!D) return;
    const byId = new Map(D.answers.map((a, n) => [a.id, n])), cards = deckCards(g);
    for (const [id, r] of Object.entries(cards)) { const n = byId.get(id); if (n == null || !r) continue; if (g === "atlas" && (!QP_ATL.has(D.answers[n].f) || (D.answers[n].f === "flag" && D.answers[n].img !== "f"))) continue; out.push({g, n, a: D.answers[n], r, w: qpWeak(r), D}); }
  }));
  out.sort((x, y) => y.w - x.w);
  if (out.some(q => q.g === "flag" || (q.g === "atlas" && q.a.f === "flag"))) { try { await bpLoad(); } catch {} }
  return out;
}
async function qpPromptHTML(q, cls = "") {   // the prompt block (text / flag / mini map with the place lit up)
  const P = qpPrompt(q.g, q.a, q.D);
  let vis = "";
  if (P.kind === "flag") vis = `<div class="qp-vis">${flagEl(P.code, "qp-flag")}</div>`;
  if (P.kind === "map") {
    const t = await qpSVG(q.g), b = q.a.b || [0, 0, 100, 100], w0 = Math.max(b[2] - b[0], 1), h0 = Math.max(b[3] - b[1], 1);
    const k = q.g === "tube" ? 9 : q.g === "mus" ? 2.2 : 3.2, w = q.g === "rail" ? (q.a.vw || 20) * .7 : Math.max(w0 * k, q.g === "world" ? 12 : q.g === "tube" ? 60 : 24), h = Math.max(h0 * k, w * .62);
    const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, vb = [cx - w / 2, cy - h / 2, w, Math.max(h, w * .62)];
    vis = `<div class="qp-vis qp-map qp-${q.g}">${t.replace(/<svg\b[^>]*?viewBox="[^"]*"/, m => m.replace(/viewBox="[^"]*"/, `viewBox="${vb.map(v => v.toFixed(2)).join(" ")}"`)).replace(/(<svg\b)/, `$1 preserveAspectRatio="xMidYMid meet" data-n="${q.n}"`)}</div>`;
  }
  return `<div class="qp ${cls}">${vis}<div class="qp-deck" style="--dc:${(typeof DECKCOL !== "undefined" && DECKCOL[q.g]) || "#9fb3c8"}">${esc(QP_NAME[q.g] || q.g)}</div><div class="qp-text">${esc(P.text)}</div>${P.sub ? `<div class="qp-sub">${esc(P.sub)}</div>` : ""}</div>`;
}
function qpLight(root, q) { root?.querySelectorAll(`.qp-map [data-a="${q.n}"]`).forEach(e => e.classList.add("qp-hi")); }
const qpCheck = (q, raw) => okAns(q.a.n, q.a.ti, raw);
function qpChoices(q, pool, k = 4) {   // multiple choice: same deck, same group first
  const same = q.D.answers.filter((a, n) => n !== q.n && a.n !== q.a.n && a.c === q.a.c), any = q.D.answers.filter((a, n) => n !== q.n && a.n !== q.a.n);
  const opts = [...new Set([...shuffle(same).slice(0, k - 1).map(a => a.n), ...shuffle(any).map(a => a.n)])].slice(0, k - 1);
  return shuffle([q.a.n, ...opts]);
}
const qpFact = q => { const a = q.a; return q.g === "ev" ? a.t : q.g === "cur" || q.g === "cap" ? a.t : q.g === "pop" ? a.t : q.g === "apt" ? a.t : a.t || ""; };
GAMEKIT.qp = {build: qpBuild, promptHTML: qpPromptHTML, light: qpLight, check: qpCheck, choices: qpChoices, fact: qpFact, name: QP_NAME, weak: qpWeak};

/* ---------------------------------------------------------------- trophies from games */
const EARNG = {
  bp_cap: ["Catch 50 forgeries in Border Patrol", () => [gStat("bp").caught || 0, 50]],
  bp_stamp: ["Reach day 8 in Border Patrol", () => [gStat("bp").bestDay || 0, 8]],
  way_boots: ["Finish 25 Wayfinder routes", () => [gStat("way").done || 0, 25]],
  way_sextant: ["Finish 10 Wayfinder routes in the fewest steps", () => [gStat("way").perfect || 0, 10]],
  dep_lamp: ["Reach floor 10 of the Forgotten Depths", () => [gStat("dep").bestFloor || 0, 10]],
  dep_blade: ["Defeat 3 Depths bosses", () => [gStat("dep").bosses || 0, 3]],
  wat_rod: ["Catch 100 fish in Still Waters", () => [gStat("wat").caught || 0, 100]],
  wat_koi: ["Catch a legendary fish", () => [gStat("wat").legend || 0, 1]],
};
const TROPHY_ITEMS = [
  ["bp_cap", "hat", "Border officer's cap", -1, 1, "l", "Fifty forgeries caught. Nobody gets past you.", HAT([null, null, ".....KKKKKK.....", "....KNNYYNNK....", "...KNNNNNNNNK...", "...KKKKKKKKKKK..", "........KKKK...."], {N: "#1f2a4f", Y: "#f2c84b"}), "Earned"],
  ["bp_stamp", "gear", "Golden stamp", -1, 1, "l", "Day eight at the border and still stamping.", HAT(["..KK...", ".KYYK..", ".KYYK..", "KKKKKK.", "KRRRRK.", "KKKKKK."], {Y: "#f2c84b", R: "#c0392b"}), "Earned"],
  ["way_boots", "gear", "Wayfinder's staff", -1, 1, "l", "Twenty-five routes walked.", HAT(["..G....", ".GKG...", "..K....", "..K....", "..K....", "..K...."], {G: "#6ee07a"}), "Earned"],
  ["way_sextant", "gear", "Brass sextant", -1, 1, "l", "Ten routes in the fewest possible steps.", HAT(["KKKKK..", "KYYYK..", ".KYK...", ".KYK...", "KYYYK..", "KKKKK.."], {Y: "#e8c15a"}), "Earned"],
  ["dep_lamp", "gear", "Delver's lamp", -1, 1, "l", "Lit the way to floor ten.", HAT(["..KK...", ".KYYK..", "KYWWYK.", "KYWWYK.", ".KYYK..", "..KK..."], {Y: "#ffb02e", W: "#fff3b0"}), "Earned"],
  ["dep_blade", "gear", "Runeblade", -1, 1, "l", "Three bosses of the Depths, felled.", HAT(["....KC.", "...KCK.", "..KCK..", ".KCK...", "KYK....", ".K....."], {C: "#9ae8f2", Y: "#e8c15a"}), "Earned"],
  ["wat_rod", "gear", "Angler's rod", -1, 1, "l", "A hundred fish from the still waters.", HAT(["......K", ".....K.", "....K..", "...K...", "..K....", ".KB...."], {B: "#8a5a3b"}), "Earned"],
  ["wat_koi", "pet", "Golden koi", -1, 1, "l", "A legend from the deep, now following you around.", HAT(["........", "..KKKK..", ".KYYYYK.", "KYWYYYYK", ".KYYYYKK", "..KKKK.K", "........", "........"], {Y: "#f2a23a", W: "#fff"}), "Earned"],
];
for (const it of TROPHY_ITEMS) if (!SHOPI[it[0]]) { SHOP.push(it); SHOPI[it[0]] = it; }
Object.assign(EARN, EARNG);
function trophyCheck() {
  const sh = shLoad(); for (const id in EARNG) if (!sh.own[id]) { let h = 0, n = 1; try { [h, n] = EARNG[id][1](); } catch {} if (h >= n) { sh.own[id] = 1; shSave(); try { shFlash(`Trophy earned: ${SHOPI[id][2]}`); } catch {} } }
}
GAMEKIT.trophyCheck = trophyCheck;

/* ---------------------------------------------------------------- top bar */
const ICON = {
  study: `<svg viewBox="0 0 24 24"><path d="M2 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2z"/><path d="M22 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8z"/></svg>`,
  games: `<svg viewBox="0 0 24 24"><rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10v5M4.5 12.5h5"/><circle cx="16" cy="11" r="1"/><circle cx="18.5" cy="13.5" r="1"/></svg>`,
  shop: `<svg viewBox="0 0 24 24"><path d="M4 10h16l-1.5-5h-13z"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/></svg>`,
};
function navSetup() {
  const nav = document.querySelector(".topnav"); if (!nav || $("#gtabs")) return;
  const tabs = document.createElement("div"); tabs.id = "gtabs"; tabs.className = "gtabs";
  tabs.innerHTML = `<button class="gtab" id="gtStudy" data-do="gStudy">${ICON.study}<span>Study</span></button><button class="gtab" id="gtGames" data-do="openGames">${ICON.games}<span>Games</span></button><button class="gtab" id="gtShop" data-do="gShop">${ICON.shop}<span>Outpost</span></button><i class="gtab-ink" id="gtInk"></i>`;
  nav.parentNode.insertBefore(tabs, nav);
  // the explorer menu: everything that isn't one of the three tabs
  const me = document.createElement("span"); me.className = "gmewrap";
  me.innerHTML = `<button class="gme" id="gMe" data-do="gMenu" title="You: profile, leaderboard, focus, settings" aria-label="Your menu"><span class="gmeav"></span><i>&#9662;</i></button><div class="gmenu" id="gMenu" hidden><div class="gmhead" id="gmHead"></div><div class="gmlist" id="gmList"></div></div>`;
  const live = document.createElement("button"); live.className = "glive"; live.id = "gLive"; live.hidden = true; live.dataset.do = "openPm";
  nav.insertBefore(live, nav.firstChild);
  nav.appendChild(me);
  const list = me.querySelector("#gmList");
  const add = (id, label) => { const b = $("#" + id); if (!b) return; b.classList.add("gmi"); let s = b.querySelector("span"); if (!s) { s = document.createElement("span"); b.appendChild(s); } s.textContent = label; b.hidden = false; list.appendChild(b); };
  add("navPb", "Profile"); add("navPath", "The Grand Path"); add("navGoal", "Goals"); add("navFog", "Mappa Incognita"); add("navLb", "Leaderboard"); add("navFr", "Friends"); add("navPm", "Focus & flights"); add("navAbout", "About & credits"); add("navHub", "Copy for study hub"); add("navSet", "Settings"); add("navFs", "Full screen");
  for (const id of ["navHome", "navShop"]) { const b = $("#" + id); if (b) b.style.display = "none"; }
  const aw = nav.querySelector(".addwrap"); if (aw) aw.style.display = "none";
  // the focus timer pill only shows while a timer runs
  setInterval(() => {
    const src = $("#navPm"), on = src?.classList.contains("live");
    live.hidden = !on; if (on) { const t = src.querySelector("span")?.textContent || ""; if (live.textContent !== t) live.textContent = t; live.classList.toggle("brk", src.classList.contains("brk")); }
    syncTabs();
  }, 400);
  meAvatar();
  document.addEventListener("click", e => { const m = $("#gMenu"); if (m && !m.hidden && (!e.target.closest(".gmewrap") || e.target.closest(".gmi"))) m.hidden = true; });
}
let MEK = "";
function meAvatar() { const a = document.querySelector(".gmeav"); if (!a) return; let eq; try { eq = buddyEq(); } catch { eq = DEF_EQ; } const k = JSON.stringify(eq); if (k !== MEK) { MEK = k; a.innerHTML = avatarSVG(eq, false, "avs"); } }
function gMenu() {
  const m = $("#gMenu"); if (!m) return; m.hidden = !m.hidden; if (m.hidden) return; meAvatar();
  let w = null; try { w = wallet(); } catch {}
  const name = (typeof STORE !== "undefined" && STORE.username) || "Explorer";
  $("#gmHead").innerHTML = `<div class="gmav">${avatarSVG(buddyEq(), false, "avs")}</div><div><b>${esc(name)}</b>${w ? `<small>Level ${w.L} · ${esc(rankInfo(w.L).full || "")}</small><span class="gmbal">${AU_ICON}${w.bal.toLocaleString()}</span>` : ""}</div>`;
}
function syncTabs() {
  meAvatar();
  const vis = id => { const v = $(id); return v && !v.hidden; };
  const t = GV.open ? "gtGames" : vis("#shopview") ? "gtShop" : "gtStudy";
  for (const b of document.querySelectorAll(".gtab")) b.classList.toggle("on", b.id === t);
  const on = $("#" + t), ink = $("#gtInk");
  if (on && ink) { const k = on.offsetLeft + "," + on.offsetWidth; if (ink.dataset.k !== k) { ink.dataset.k = k; ink.style.transform = `translateX(${on.offsetLeft}px)`; ink.style.width = on.offsetWidth + "px"; } }
}
function gStudy() { if (GV.open) closeGames(); try { if (typeof play !== "undefined" && play) return; } catch {} const anyOpen = ["#shopview", "#pbview", "#libview", "#pqview"].some(s => $(s) && !$(s).hidden); if (anyOpen || !$("#homeview") || $("#homeview").hidden) { try { hideOverlays(); } catch {} ACT.openHome?.(); } }
function gShop() { if (GV.open) closeGames(); ACT.openShop?.(); }

/* ---------------------------------------------------------------- the Games hub */
const GV = {open: false, game: null, stop: null};
const GAMES_LIST = [
  {id: "bp", name: "Border Patrol", tag: "Spot the forged detail. Fix it. Stamp it.", decks: "Flags · Capitals · Currencies · Airport codes · Country codes · Dialling codes", col: "#e0574a", ready: true},
  {id: "way", name: "Wayfinder", tag: "Find the shortest way across the map, one neighbour at a time.", decks: "Countries · World subdivisions · Tube", col: "#4fb3e8", src: "way.js"},
  {id: "dep", name: "The Forgotten Depths", tag: "Descend. Your weakest cards are the monsters.", decks: "Every deck you've started", col: "#9b6bff", src: "depths.js"},
  {id: "pc", name: "The Quiz Crawl", tag: "A pub at every Underground station. Conquer London one quiz night at a time, three stars a pub.", decks: "Pub quiz · flags · landmarks · your decks", col: "#e8a35a", src: "pubcrawl.js"},
  {id: "wat", name: "Still Waters", tag: "A quiet lake, a campfire, and fish that bite with questions.", decks: "Every deck you've started", col: "#2ed3c6", src: "waters.js"},
];
const GAME_MOD = {};   // id -> {start(root), stop(), stats()} registered by each game file
GAMEKIT.register = (id, mod) => { GAME_MOD[id] = mod; };
function openGames() {
  try { if (typeof play !== "undefined" && play) return; if (typeof study !== "undefined" && study) return; } catch {}
  try { hideOverlays(); } catch {}
  GV.open = true; $("#gamesview").hidden = false; document.body.classList.add("ingames"); renderHub(); syncTabs();
}
function closeGames() {
  if (!GV.open) return; stopGame(); GV.open = false; $("#gamesview").hidden = true; document.body.classList.remove("ingames");
}
function stopGame() { try { GV.stop?.(); } catch {} GV.stop = null; GV.game = null; }
const ART = {
  bp: `<div class="ga-bp"><div class="ga-win"></div><i class="ga-plane"></i><div class="ga-desk"></div><div class="ga-pass"><i></i></div><div class="ga-stamp">DENIED</div></div>`,
  way: `<div class="ga-way"><svg viewBox="0 0 200 110"><g class="hx">${[...Array(28)].map((_, i) => { const c = i % 7, r = Math.floor(i / 7), x = 22 + c * 26 + (r % 2) * 13, y = 18 + r * 22; return `<polygon points="${[0, 1, 2, 3, 4, 5].map(k => [x + 12 * Math.cos(Math.PI / 3 * k + Math.PI / 6), y + 12 * Math.sin(Math.PI / 3 * k + Math.PI / 6)].map(v => v.toFixed(1)).join(",")).join(" ")}" class="${[0, 8, 9, 16, 17, 25].includes(i) ? "p" : i === 26 ? "e" : ""}" style="--d:${[0, 8, 9, 16, 17, 25].indexOf(i) * .25}s"/>`; }).join("")}</g></svg></div>`,
  dep: `<div class="ga-dep"><i class="t1"></i><i class="t2"></i><i class="glow"></i><i class="eyes e1"></i><i class="eyes e2"></i></div>`,
  pc: `<div class="ga-pc"><i class="lamp"></i><div class="board"><b>QUIZ</b><span>TONIGHT</span></div><i class="mat m1">1</i><i class="mat m2">4</i><i class="pint"></i><i class="bar"></i></div>`,
  wat: `<div class="ga-wat"><i class="moon"></i><i class="hill"></i><i class="lake"></i><i class="ring r1"></i><i class="ring r2"></i><i class="fire"></i></div>`,
};
function renderHub() {
  stopGame();
  const sh = gs(); let w = null; try { w = wallet(); } catch {}
  const tot = GAMES_LIST.reduce((t, g) => t + gToday(g.id), 0);
  const tro = Object.keys(EARNG).map(id => { let h = 0, n = 1; try { [h, n] = EARNG[id][1](); } catch {} const own = sh.own[id]; return `<div class="gtro ${own ? "got" : ""}" title="${esc(EARNG[id][0])}"><span class="gtroi">${pxSVG(pxRows(SHOPI[id][7].rows.filter(Boolean), {K: "#1b1420", ...SHOPI[id][7].pal}), "art")}</span><b>${esc(SHOPI[id][2])}</b><small>${own ? "Earned" : `${Math.min(h, n)} / ${n}`}</small><i style="--p:${Math.min(1, h / n)}"></i></div>`; }).join("");
  const card = g => { const st = gStat(g.id); const best = g.id === "bp" ? (st.bestDay ? `Best: day ${st.bestDay} · ${st.best || 0} pts` : "Not played yet") : g.id === "way" ? (st.done ? `${st.done} routes · ${st.perfect || 0} perfect` : "Not played yet") : g.id === "dep" ? (st.bestFloor ? `Deepest: floor ${st.bestFloor}` : "Not played yet") : g.id === "pc" ? (st.nights ? `${st.p2 ? `${Object.values(st.p2).filter(p => p.place === 1).length} of 270 pubs · ${Object.values(st.p2).reduce((t, p) => t + (p.stars || 0), 0)} stars` : `${Object.values(st.pubs || {}).filter(p => p.place === 1).length} pubs conquered`}` : "Not played yet") : (st.caught ? `${st.caught} fish caught` : "Not played yet");
    return `<button class="gcard${g.soon ? " soon" : ""}" ${g.soon ? "disabled" : `data-do="gPlay" data-arg="${g.id}"`} style="--gc:${g.col}"><div class="gart">${ART[g.id]}</div><div class="gbody"><h3>${esc(g.name)}</h3><p>${esc(g.tag)}</p><div class="gmeta"><span>${esc(g.decks)}</span></div><div class="gfoot"><span class="mut">${esc(best)}</span><span class="gtoday">${auTag(gToday(g.id))}<small>/ ${G_CAP} today</small></span></div></div><span class="gplay">${g.soon ? "Soon" : "Play"}</span></button>`; };
  $("#gamesin").innerHTML = `<div class="ghub">
    <div class="ghead"><div><div class="kick">Games</div><h2 class="pxh">Play a little. Learn a lot.</h2><p class="mut">No streaks to protect and no reviews due. Questions come from the decks you've studied, and every game pays Aurei (up to ${G_CAP} per game a day).</p></div>
      <div class="gwal">${w ? `<div class="gwb">${AU_ICON}<b>${w.bal.toLocaleString()}</b><small>Aurei</small></div>` : ""}<div class="gwt"><b>+${tot}</b><small>from games today</small></div></div></div>
    <div class="ggrid">${GAMES_LIST.map(card).join("")}</div>
    <div class="gsub"><h3>More to play</h3><div class="gmore"><button class="gsm" data-do="gPub"><b>Pub Quiz</b><small>Endless trivia by topic</small></button><button class="gsm" data-do="gXp"><b>Expedition</b><small>Today's rare-answer dive</small></button></div></div>
    <div class="gsub"><h3>Game trophies</h3><div class="gtros">${tro}</div></div>
  </div>`;
}
async function gPlay(id) {
  const g = GAMES_LIST.find(x => x.id === id); if (!g) return;
  sfx("click");
  if (!GAME_MOD[id] && g.src) {
    $("#gamesin").innerHTML = `<div class="gload"><i></i><span>Loading ${esc(g.name)}...</span></div>`;
    try { await new Promise((res, rej) => { const s = document.createElement("script"); s.src = g.src + "?v=" + (window.GAMES_V || 3); s.onload = res; s.onerror = rej; document.body.appendChild(s); }); }
    catch { $("#gamesin").innerHTML = `<div class="gload"><span>Couldn't load ${esc(g.name)}. Check your connection.</span><button class="tnav" data-do="openGames">Back</button></div>`; return; }
  }
  const mod = GAME_MOD[id]; if (!mod) return;
  stopGame(); GV.game = id; GV.stop = () => mod.stop?.();
  mod.start($("#gamesin"));
}
const gPub = () => { closeGames(); (ACT.openPQ || window.openPQ)?.(); };
const gXp = () => { closeGames(); (ACT.openXP || window.openXP)?.(); };

/* ================================================================== BORDER PATROL
   You're the officer at a pixel border desk. Each traveller hands over a passport (flag + place of issue = the capital),
   a banknote (currency) and a boarding pass (an airport code in their home country). The country NAME is always true;
   on a forged set one or two details belong to another country. Mark what's off, stamp DENIED, then fix it on the
   correction slip (type the capital/currency, pick the flag/airport). Stamp APPROVED when everything checks out.
   Days get harder: more documents, less famous countries, look-alike forgeries from the same region, two forgeries.
   Three citations (a forgery waved through, or an honest traveller turned away) and you're relieved of duty. */
const BP = {data: null, flags: null, run: null, timer: null, raf: null, studiedOnly: localStorage.getItem("terra-bp-studied") === "1"};
const LOOKALIKE = new Set(["id|mc", "mc|id", "td|ro", "ro|td", "ie|ci", "ci|ie", "nl|lu", "lu|nl", "au|nz", "nz|au", "sn|ml", "ml|sn"]);
const NAMES = {
  "Europe": [["Elena", "Lukas", "Sofia", "Mateo", "Ingrid", "Piotr", "Chloe", "Nikos", "Anja", "Luca"], ["Novak", "Laurent", "Rossi", "Berg", "Kowalski", "Silva", "Jansen", "Petrov", "Murphy", "Weber"]],
  "Asia": [["Arjun", "Mei", "Yuki", "Farid", "Linh", "Aigerim", "Hana", "Ravi", "Siti", "Omar"], ["Sharma", "Chen", "Tanaka", "Rahimi", "Nguyen", "Kim", "Haddad", "Perera", "Wong", "Aziz"]],
  "Africa": [["Amara", "Kwame", "Zainab", "Tendai", "Fatou", "Youssef", "Nia", "Sipho", "Abebe", "Leila"], ["Okafor", "Mensah", "Diallo", "Moyo", "Ndiaye", "Haile", "Kamau", "Traore", "Banda", "Benali"]],
  "North America": [["Jordan", "Camila", "Diego", "Avery", "Marisol", "Tyrone", "Lucia", "Noah", "Paola", "Kai"], ["Ramirez", "Johnson", "Brown", "Hernandez", "Baptiste", "Morales", "Clarke", "Lopez", "Smith", "Reyes"]],
  "South America": [["Valentina", "Thiago", "Isabela", "Santiago", "Renata", "Joaquin", "Gabriela", "Mateus"], ["Gonzalez", "Oliveira", "Rojas", "Fernandez", "Costa", "Vargas", "Pereira", "Castro"]],
  "Oceania": [["Mere", "Tane", "Isla", "Sione", "Leilani", "Jack", "Ana", "Tama"], ["Taufa", "Ngata", "Wilson", "Faleolo", "Kaufana", "Walker", "Tui", "Reid"]],
};
const tiTests = ti => (ti || []).map(([m, v]) => { if (m === "r") { try { const r = new RegExp(v); return s => r.test(s); } catch { return () => false; } } return m === "c" ? s => s.includes(v) : s => s === v; });
function okAns(name, ti, raw) {
  const v1 = norm(raw || ""), v2 = strip(v1); if (!v1) return false;
  const full = String(name).split(/\s*[,/]\s*/).flatMap(n => [norm(n), strip(norm(n))]).concat([norm(name), strip(norm(name))]);
  return full.includes(v1) || full.includes(v2) || tiTests(ti).some(t => t(v1) || t(v2));
}
const flagSrc = code => BP.flags?.[code] ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(BP.flags[code])}` : "";
const flagEl = (code, cls = "bpflag") => { const s = flagSrc(code); return s ? `<img class="${cls}" alt="" src="${s}" draggable="false">` : `<span class="${cls} bpfl-wait"></span>`; };
async function bpLoad() {
  if (!BP.data) BP.data = (await (await fetch("bp.json")).json()).countries;
  if (!BP.flags) { try { BP.flags = (typeof FLAGIMG !== "undefined" && FLAGIMG) || await (await fetch("flagimg.json")).json(); } catch { BP.flags = {}; } }
}
function bpStudiedSet() {
  const seen = new Set();
  for (const g of ["cap", "flag", "cur", "iso", "tel"]) { let c = {}; try { c = deckCards(g); } catch {} for (const k in c) seen.add(k); }
  return new Set(BP.data.filter(r => r.ids.concat(r.ids2 || []).some(id => seen.has(id))).map(r => r.code));
}
const DAYS = d => ({
  fields: d === 1 ? ["flag", "cap"] : d === 2 ? ["flag", "cap", "cur", "iso"] : d === 3 ? ["flag", "cap", "cur", "iso", "apt"] : ["flag", "cap", "cur", "iso", "apt", "tel"],
  fame: [0, 62, 48, 34, 22, 12][d] ?? 0, p: d === 1 ? .45 : .5, p2: d >= 4 ? Math.min(.45, .12 * (d - 3)) : 0, near: d >= 3,
  pat: Math.max(14, 30 - 2.5 * d), n: Math.min(12, 5 + d),
});
const DAY_NEWS = {1: "Passports only: check each flag and its place of issue.", 2: "New: travellers carry cash (check the currency), and passports show the 3-letter country code.", 3: "New: boarding passes. The airport code must be in their home country. Forgers now copy from neighbours.", 4: "New: arrival cards with a home phone number. Check the dialling code. Two forgeries on one traveller are now possible.", 5: "The whole world is travelling today. Keep your eyes sharp."};
const FIELD_NAME = {flag: "Flag", cap: "Place of issue", cur: "Currency", apt: "Boarding pass", iso: "Country code", tel: "Phone number"};
const FKEYS = ["flag", "cap", "cur", "apt", "iso", "tel"];
const telPre = (a, b) => { const x = a.replace(/\D/g, ""), y = b.replace(/\D/g, ""); return x.startsWith(y) || y.startsWith(x); };   // +44 vs +44 1534: too close to call a forgery
function bpPool(cfg) {
  let pool = BP.data;
  if (BP.studiedOnly && BP.studied?.size >= 8) pool = pool.filter(r => BP.studied.has(r.code));
  else pool = pool.filter(r => r.fame >= cfg.fame);
  if (pool.length < 10) pool = BP.data.slice(0, 40);
  return pool;
}
function bpDecoy(X, f, cfg) {
  const near = cfg.near && Math.random() < .75;
  const cands = shuffle(BP.data.filter(Y => Y.code !== X.code && (!near || Y.reg === X.reg || (Math.random() < .3 && Y.cont === X.cont))));
  const all = near ? cands.concat(shuffle(BP.data.filter(Y => Y.code !== X.code))) : cands;
  for (const Y of all) {
    if (f === "flag" && !LOOKALIKE.has(X.code + "|" + Y.code)) return Y.code;
    if (f === "cap" && !okAns(X.cap, X.capti, Y.cap)) return Y.cap;
    if (f === "cur" && !okAns(X.cur, X.curti, Y.cur) && !okAns(Y.cur, Y.curti, X.cur)) return Y.cur;
    if (f === "apt" && Y.apt.length) return Y.apt[0][0];
    if (f === "iso" && Y.iso && Y.iso !== X.iso && (Y.iso[0] === X.iso[0] || Math.random() < .35)) return Y.iso;   // lookalikes: same first letter (AUT for AUS)
    if (f === "tel" && Y.tel && !telPre(Y.tel, X.tel)) return Y.tel;
  }
  return null;
}
function bpTraveller() {
  const R = BP.run, cfg = DAYS(R.day), pool = bpPool(cfg);
  let X; for (let i = 0; i < 30; i++) { X = pick(pool); if (!R.recent.includes(X.code)) break; }
  R.recent.push(X.code); if (R.recent.length > 25) R.recent.shift();
  const fields = cfg.fields.filter(f => (f !== "apt" || X.apt.length) && (f !== "iso" || X.iso) && (f !== "tel" || X.tel));
  const doc = {flag: X.code, cap: X.cap.split(" / ")[0], cur: X.cur.split(",")[0], apt: X.apt.length ? X.apt[rnd(Math.min(2, X.apt.length))][0] : null, iso: X.iso, tel: X.tel};
  const forged = [];
  if (Math.random() < cfg.p) {
    const n = Math.random() < cfg.p2 ? 2 : 1;
    for (const f of shuffle(fields).slice(0, n)) { const v = bpDecoy(X, f, cfg); if (v) { doc[f] = v; forged.push(f); } }
  }
  const nm = NAMES[X.cont] || NAMES.Europe;
  return {X, doc, forged, fields, name: `${pick(nm[0])} ${pick(nm[1])}`, eq: randEq(), ph: String(rnd(900) + 100) + " " + String(rnd(9000) + 1000), no: X.code.toUpperCase() + (100000 + rnd(899999)), marks: new Set(), t0: 0, pat: cfg.pat};
}
function bpStart(root) {
  BP.root = root; stopBP();
  root.innerHTML = `<div class="gload"><i></i><span>Opening the border...</span></div>`;
  bpLoad().then(() => { BP.studied = bpStudiedSet(); bpIntro(); }).catch(() => { root.innerHTML = `<div class="gload"><span>Couldn't load Border Patrol data.</span><button class="tnav" data-do="openGames">Back</button></div>`; });
}
function bpIntro() {
  const st = gStat("bp"), n = BP.studied.size;
  BP.root.innerHTML = `<div class="bpintro">
    <button class="gback" data-do="openGames">&larr; Games</button>
    <div class="bpi-art">${ART.bp}</div>
    <div class="bpi-body"><div class="kick">Border Patrol</div><h2 class="pxh">Papers, explorer.</h2>
      <p>Travellers queue at your desk with a <b>passport</b> (flag, place of issue, country code), some <b>cash</b>, a <b>boarding pass</b> and an <b>arrival card</b> with their home phone number. The country name is always genuine, but forgers swap in details from somewhere else.</p>
      <ol class="bpi-how"><li><b>Inspect.</b> Does the flag match? Is the place of issue its capital? Is the cash its currency? The 3-letter code its own? Is the airport in that country? Does the phone number start with its dialling code?</li>
      <li><b>Mark</b> anything off (click it, or keys 1 to 6), then stamp <b>DENIED</b> and fix it on the correction slip.</li>
      <li>All genuine? Stamp <b>APPROVED</b>. Three citations and you're off the job.</li></ol>
      <label class="bpi-tog"><input type="checkbox" id="bpStud" ${BP.studiedOnly ? "checked" : ""}> <span>Only countries I've studied <small class="mut">(${n} so far in Flags, Capitals, Currencies or the code decks${n < 8 ? "; needs 8" : ""})</small></span></label>
      <div class="bpi-row"><button class="pxbtn big" data-do="bpGo">Start shift</button><span class="mut">${st.bestDay ? `Best: day ${st.bestDay} · ${st.best} pts · ${st.caught || 0} forgeries caught` : "Keys: A approve · D deny · 1-6 mark"}</span></div>
    </div></div>`;
  $("#bpStud").onchange = e => { BP.studiedOnly = e.target.checked; localStorage.setItem("terra-bp-studied", BP.studiedOnly ? "1" : "0"); };
}
function bpGo() {
  actx(); sfx("click");
  BP.run = {day: 1, strikes: 0, score: 0, au: 0, i: 0, recent: [], log: [], caught: 0, fixed: 0, dayStats: null, phase: "", combo: 0};
  bpDayStart();
}
function bpDayStart() {
  const R = BP.run; R.i = 0; R.dayStats = {ok: 0, caught: 0, fixed: 0, missed: 0, wrong: 0, au: 0}; R.cfg = DAYS(R.day);
  bpFrame();
  bpToast(`<b>Day ${R.day}</b><span>${esc(DAY_NEWS[Math.min(R.day, 5)])}</span>`, 2600, "day");
  setTimeout(() => bpNext(), 900);
}
function bpFrame() {
  const R = BP.run, board = shuffle(BP.data.filter(r => r.apt.length)).slice(0, 7);
  BP.root.innerHTML = `<div class="bp" id="bp">
    <div class="bp-hud"><button class="gback sm" data-do="bpQuit">&larr;</button><div class="bph-day">DAY <b id="bpDay">${R.day}</b></div><div class="bph-prog" id="bpProg"></div>
      <div class="bph-score">SCORE <b id="bpScore">${R.score}</b><i id="bpCombo"></i></div><div class="bph-cit" id="bpCit"></div><div class="bph-au" id="bpAu">${auTag(gToday("bp"))}</div>
      <button class="gsnd ${SND.on ? "" : "off"}" data-do="gSnd" title="Sound">${SND.on ? "&#9835;" : "&#215;"}</button></div>
    <div class="bp-scene" id="bpScene">
      <div class="bps-wall"></div><div class="bps-win"><i class="bps-cloud c1"></i><i class="bps-cloud c2"></i><i class="bps-plane"></i><i class="bps-plane p2"></i></div>
      <div class="bps-board"><div class="bpb-h"><span>DEPARTURES</span><span id="bpClock"></span></div>${board.map((r, i) => `<div class="bpb-r" style="--i:${i}"><b>${esc(r.apt[0][0])}</b><span>${esc(r.apt[0][1].toUpperCase().slice(0, 14))}</span><em>${String(8 + i).padStart(2, "0")}:${pick(["05", "20", "35", "50"])}</em><i class="${pick(["on", "on", "bd", "dl"])}">${pick(["ON TIME", "ON TIME", "BOARDING", "DELAYED"])}</i></div>`).join("")}</div>
      <div class="bps-floor"></div><div class="bps-rope"></div>
      <div class="bps-queue" id="bpQueue">${[0, 1, 2, 3].map(i => `<span class="bpq" style="--i:${i}">${figure(randEq())}</span>`).join("")}</div>
      <div class="bps-trav" id="bpTrav"></div>
      <div class="bps-counter"><div class="bps-glass"></div></div>
      <div class="bps-me" id="bpMe">${buddy("idle", "bpme", "", "apt")}</div>
    </div>
    <div class="bp-desk" id="bpDesk">
      <div class="bpd-ledger" id="bpLedger"><div class="bpl-h">LEDGER</div><div id="bpLog"></div></div>
      <div class="bpd-docs" id="bpDocs"></div>
      <div class="bpd-stamps"><button class="bpst ok" data-do="bpStamp" data-arg="ok" title="Approve (A)"><span class="bpst-h"></span><span class="bpst-b">APPROVED</span><kbd>A</kbd></button><button class="bpst no" data-do="bpStamp" data-arg="no" title="Deny (D)"><span class="bpst-h"></span><span class="bpst-b">DENIED</span><kbd>D</kbd></button></div>
    </div>
    <div class="bp-toast" id="bpToast" hidden></div>
  </div>`;
  bpHud(); bpLedger();
  BP.clock = setInterval(() => { const c = $("#bpClock"); if (c) { const d = new Date(); c.textContent = d.toTimeString().slice(0, 5); } }, 1000);
  BP.key = e => bpKey(e); document.addEventListener("keydown", BP.key);
  BP.raf = requestAnimationFrame(bpTick);
}
function bpHud() {
  const R = BP.run; if (!$("#bp")) return;
  $("#bpScore").textContent = R.score; $("#bpDay").textContent = R.day;
  $("#bpCit").innerHTML = [0, 1, 2].map(i => `<i class="${i < R.strikes ? "x" : ""}" title="Citations"></i>`).join("");
  $("#bpProg").innerHTML = Array.from({length: R.cfg.n}, (_, i) => `<i class="${i < R.i ? "d" : i === R.i ? "c" : ""}"></i>`).join("");
  $("#bpAu").innerHTML = auTag(gToday("bp"));
  $("#bpCombo").textContent = R.combo >= 3 ? `x${Math.min(5, 1 + Math.floor(R.combo / 3))}` : "";
}
function bpLedger() {
  const L = $("#bpLog"); if (!L) return;
  L.innerHTML = BP.run.log.slice(-8).reverse().map(e => `<div class="bpl-r ${e.res}"><span class="bpl-f">${flagEl(e.X.code, "bplf")}</span><div><b>${esc(e.X.name)}</b><small>${esc(e.X.cap.split(" / ")[0])} · ${esc(e.X.cur.split(",")[0])}${e.X.apt.length ? " · " + esc(e.X.apt[0][0]) : ""}</small>${e.forged.length ? `<em>forged: ${e.forged.map(f => FIELD_NAME[f].toLowerCase()).join(", ")}</em>` : ""}</div><i>${e.res === "good" ? "&#10003;" : "&#10007;"}</i></div>`).join("") || `<div class="mut tiny">Processed travellers appear here, with their real details.</div>`;
}
async function bpNext() {
  const R = BP.run; if (!R || !$("#bp")) return;
  if (R.i >= R.cfg.n) return bpDayEnd();
  const T = R.T = bpTraveller(); R.phase = "walk";
  const tv = $("#bpTrav"); tv.className = "bps-trav in"; tv.innerHTML = `<div class="bpt-pat"><i id="bpPat"></i></div><div class="bpt-bub" id="bpBub"></div>${figure(T.eq, "big")}`;
  const q = $("#bpQueue"); if (q) { q.classList.remove("step"); void q.offsetWidth; q.classList.add("step"); }
  bpHud();
  await wait(650); if (BP.run !== R) return;
  bpSay(pick([`Heading home to ${T.X.name}.`, `Back to ${T.X.name}, please.`, `Flying home. ${T.X.name}.`, `${T.X.name}. Going home.`, `Just visiting family in ${T.X.name}.`]));
  bpDocs(); sfx("paper");
  R.phase = "inspect"; T.t0 = performance.now();
}
function bpSay(t) { const b = $("#bpBub"); if (!b) return; b.textContent = t; b.classList.remove("show"); void b.offsetWidth; b.classList.add("show"); }
function bpDocs() {
  const T = BP.run.T, d = T.doc, has = f => T.fields.includes(f);
  const exp = new Date(Date.now() + (400 + rnd(2500)) * 864e5).toLocaleDateString("en-GB", {day: "2-digit", month: "short", year: "numeric"}).toUpperCase();
  const mk = (f, n) => `data-f="${f}" data-n="${n}"`;
  $("#bpDocs").innerHTML = `
    <div class="bpdoc pass" style="--r:-2deg"><div class="pp-l"><div class="pp-guil"></div><div class="pp-title">PASSPORT</div><div class="pp-photo">${figure(T.eq)}</div><div class="pp-holo"></div></div>
      <div class="pp-r"><div class="pp-country">${esc(T.X.name.toUpperCase())}</div>
        <div class="bp-f pp-flag" ${mk("flag", 1)}><small>NATIONAL FLAG</small>${flagEl(d.flag)}<kbd>1</kbd></div>
        <div class="pp-row"><small>SURNAME / GIVEN NAMES</small><b>${esc(T.name.toUpperCase())}</b></div>
        <div class="bp-f pp-row" ${mk("cap", 2)}><small>PLACE OF ISSUE</small><b>${esc(d.cap.toUpperCase())}</b><kbd>2</kbd></div>
        ${has("iso") ? `<div class="bp-f pp-row" ${mk("iso", 5)}><small>COUNTRY CODE</small><b class="pp-code">${esc(d.iso)}</b><kbd>5</kbd></div>` : ""}
        <div class="pp-row two"><span><small>PASSPORT NO.</small><b>${esc(T.no)}</b></span><span><small>EXPIRES</small><b>${esc(exp)}</b></span></div>
        <div class="pp-mrz">${esc("P<" + (has("iso") ? d.iso : T.X.code.toUpperCase()) + T.name.toUpperCase().replace(/ /g, "<<") + "<".repeat(12))}</div>
        <div class="pp-ink" id="bpInk"></div></div></div>
    ${has("cur") || has("tel") ? `<div class="bp-col">` : ""}${has("cur") ? `<div class="bpdoc note bp-f" ${mk("cur", 3)} style="--r:3deg"><div class="nt-in"><span class="nt-n">${[10, 20, 50, 100, 500, 1000][rnd(6)]}</span><span class="nt-c">${esc(d.cur.toUpperCase())}</span><i class="nt-seal"></i><span class="nt-n r">${["A", "B", "C", "K", "X"][rnd(5)]}${rnd(9e6) + 1e6}</span></div><kbd>3</kbd></div>` : ""}${has("tel") ? `<div class="bpdoc arr bp-f" ${mk("tel", 6)} style="--r:2deg"><div class="arr-h">ARRIVAL CARD</div><div class="arr-r"><small>HOME PHONE</small><b><span class="arr-cc">${esc(d.tel.replace(" / ", "/"))}</span> ${esc(T.ph)}</b></div><div class="arr-r"><small>PURPOSE OF VISIT</small><b>RETURNING HOME</b></div><kbd>6</kbd></div>` : ""}${has("cur") || has("tel") ? `</div>` : ""}
    ${has("apt") && d.apt ? `<div class="bpdoc bpass bp-f" ${mk("apt", 4)} style="--r:-1deg"><div class="bpp-h"><span>BOARDING PASS</span><span>${esc(T.name.split(" ")[1].toUpperCase())}/${esc(T.name.split(" ")[0].toUpperCase())}</span></div><div class="bpp-m"><span class="bpp-c">${esc(pick(["LHR", "LGW", "STN", "MAN", "EDI"]))}</span><i class="bpp-pl"></i><span class="bpp-c to">${esc(d.apt)}</span></div><div class="bpp-f"><span>GATE <b>${pick("ABCDE")}${1 + rnd(40)}</b></span><span>SEAT <b>${1 + rnd(40)}${pick("ABCDEF")}</b></span><span>FINAL DESTINATION</span></div><div class="bpp-bar"></div><kbd>4</kbd></div>` : ""}`;
  for (const el of document.querySelectorAll("#bpDocs .bp-f")) el.onclick = () => bpMark(el.dataset.f);
}
function bpMark(f) {
  const R = BP.run, T = R?.T; if (!T || R.phase !== "inspect" || !f || !T.fields.includes(f) || (f === "apt" && !T.doc.apt)) return;
  if (T.marks.has(f)) T.marks.delete(f); else T.marks.add(f);
  sfx("click");
  for (const el of document.querySelectorAll("#bpDocs .bp-f")) el.classList.toggle("marked", T.marks.has(el.dataset.f));
}
function bpKey(e) {
  if (!BP.run || !$("#bp") || e.target.closest?.("input,textarea")) return;
  const k = e.key.toLowerCase();
  if (BP.run.phase === "inspect") {
    if (k === "a") { e.preventDefault(); bpStamp("ok"); } else if (k === "d") { e.preventDefault(); bpStamp("no"); }
    else if (/^[1-6]$/.test(k)) { e.preventDefault(); bpMark(FKEYS[+k - 1]); }
  } else if (k === "enter" && BP.run.phase === "next") { e.preventDefault(); $("#bpContinue")?.click(); }
}
async function bpStamp(kind) {
  const R = BP.run, T = R?.T; if (!T || R.phase !== "inspect") return;
  if (kind === "no" && !T.marks.size) { bpSay("What's wrong with my papers?"); floatTxt($("#bpDocs"), "Mark what's off first", "warn"); sfx("bad"); return; }
  R.phase = "stamp";
  const btn = document.querySelector(`.bpst.${kind}`); btn?.classList.add("press"); setTimeout(() => btn?.classList.remove("press"), 300);
  await wait(160);
  const ink = $("#bpInk"); if (ink) ink.innerHTML = `<span class="ink ${kind}">${kind === "ok" ? "APPROVED" : "DENIED"}<small>${today()}</small></span>`;
  sfx("stamp"); shake($("#bpDesk"));
  const forged = new Set(T.forged), secs = (performance.now() - T.t0) / 1000, speed = clamp(1 - secs / T.pat, 0, 1);
  let pts = 0, au = 0, res = "good";
  const me = $("#bpMe");
  if (kind === "ok") {
    if (forged.size) { res = "bad"; R.strikes++; R.combo = 0; R.dayStats.missed++; bpCitation(`Forgery waved through: ${T.forged.map(f => FIELD_NAME[f].toLowerCase()).join(" and ")}`); }
    else { pts = 10 + Math.round(10 * speed); au = 2; R.dayStats.ok++; R.combo++; }
  } else {
    const falseM = [...T.marks].filter(f => !forged.has(f)), missedM = T.forged.filter(f => !T.marks.has(f));
    if (!forged.size) { res = "bad"; R.strikes++; R.combo = 0; R.dayStats.wrong++; bpCitation(`An honest traveller turned away (${[...T.marks].map(f => FIELD_NAME[f].toLowerCase()).join(", ")} was genuine)`); }
    else if (falseM.length) { res = "bad"; R.strikes++; R.combo = 0; R.dayStats.wrong++; bpCitation(`Right to deny, but the ${falseM.map(f => FIELD_NAME[f].toLowerCase()).join(" and ")} was genuine`); }
    else { pts = 20 * T.forged.length + Math.round(10 * speed) - (missedM.length ? 10 : 0); au = 4; R.dayStats.caught++; R.caught++; R.combo++; }
  }
  const mult = Math.min(5, 1 + Math.floor(R.combo / 3));
  if (pts > 0) { pts *= mult; R.score += pts; floatTxt($("#bpTrav"), `+${pts}`, "good"); sfx("ok"); if (me) me.innerHTML = buddy("cheer", "bpme", "", "apt"); }
  else { sfx("bad"); if (me) me.innerHTML = buddy("no", "bpme", "", "apt"); }
  const got = gEarn("bp", au); R.au += got; R.dayStats.au += got;
  bpHud();
  // the traveller reacts
  const tv = $("#bpTrav");
  bpSay(res === "good" ? (kind === "ok" ? pick(["Thank you!", "Cheers.", "Have a good one.", "Lovely."]) : pick(["...Fine. You got me.", "How did you know?", "Worth a try.", "Curses."])) : kind === "ok" ? pick(["Hehehe.", "Pleasure doing business.", "Smooth."]) : pick(["But they're real!", "I'll be complaining.", "Unbelievable."]));
  // a correct deny opens the correction slip for the forged fields
  if (kind === "no" && forged.size) { await wait(450); await bpFix(T); }
  else if (res === "bad" && forged.size && kind === "ok") { await wait(300); bpReveal(T); await bpWaitNext(); }
  else if (res === "bad") { bpReveal(T); await bpWaitNext(); }
  else await wait(700);
  if (BP.run !== R) return;
  R.log.push({X: T.X, forged: T.forged, res}); bpLedger();
  tv?.classList.add(kind === "ok" && res === "good" ? "outl" : "outr"); sfx("whoosh");
  $("#bpDocs")?.classList.add("away");
  R.i++; bpHud();
  if (R.strikes >= 3) { await wait(500); return bpOver(); }
  await wait(450); if (BP.run !== R) return; $("#bpDocs")?.classList.remove("away"); if (me) me.innerHTML = buddy("idle", "bpme", "", "apt");
  bpNext();
}
function bpCitation(txt) { bpToast(`<b class="bad">CITATION</b><span>${esc(txt)}</span>`, 2600, "cit"); shake($("#bp"), "gshake2"); }
function bpToast(html, ms, cls = "") { const t = $("#bpToast"); if (!t) return; t.className = "bp-toast " + cls; t.innerHTML = html; t.hidden = false; clearTimeout(BP.tt); BP.tt = setTimeout(() => { t.hidden = true; }, ms); }
function bpReveal(T) {
  const X = T.X, rows = [["flag", "Flag", flagEl(X.code, "bpfs")], ["cap", "Capital", esc(X.cap)], ["cur", "Currency", esc(X.cur)], ["apt", "Airports", esc(X.apt.map(a => `${a[0]} ${a[1]}`).join(" · "))], ["iso", "Country code", esc(X.iso)], ["tel", "Dialling code", esc(X.tel)]].filter(r => T.fields.includes(r[0]));
  const slip = document.createElement("div"); slip.className = "bp-slip reveal"; slip.id = "bpSlip";
  slip.innerHTML = `<div class="bps-h">THE REAL ${esc(X.name.toUpperCase())}</div>${rows.map(r => `<div class="bps-r ${T.forged.includes(r[0]) ? "was" : ""}"><small>${r[1]}</small><span>${r[2]}</span>${T.forged.includes(r[0]) ? `<em>forged: ${r[0] === "flag" ? flagEl(T.doc.flag, "bpfs") : esc(T.doc[r[0]])}</em>` : ""}</div>`).join("")}<button class="pxbtn" id="bpContinue">Next traveller &rarr;</button>`;
  $("#bpDesk").appendChild(slip);
}
function bpWaitNext() { BP.run.phase = "next"; return new Promise(res => { const b = $("#bpContinue"); if (!b) return res(); b.onclick = () => { sfx("click"); $("#bpSlip")?.remove(); res(); }; b.focus(); }); }
/* flags that LOOK like X's: shared colours (from the flag SVG, bucketed into named hues), known lookalikes, same region/continent, a little randomness */
const FLAG_NAMED = {white: "#ffffff", black: "#000000", red: "#ff0000", blue: "#0000ff", green: "#008000", yellow: "#ffff00", orange: "#ffa500", navy: "#000080", maroon: "#800000", gold: "#ffd700", purple: "#800080", lime: "#00ff00", aqua: "#00ffff", silver: "#c0c0c0", gray: "#808080", grey: "#808080"};
const FLAG_PAL = {};
function flagPal(code) {
  if (FLAG_PAL[code]) return FLAG_PAL[code];
  const svg = BP.flags?.[code] || "", out = new Set();
  for (const m of svg.matchAll(/(?:fill|stop-color)\s*[:=]\s*["']?\s*(#[0-9a-fA-F]{3,6}\b|[a-zA-Z]+)/g)) {
    let c = m[1].toLowerCase(); if (c[0] !== "#") c = FLAG_NAMED[c]; if (!c) continue;
    if (c.length === 4) c = "#" + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
    const r = parseInt(c.slice(1, 3), 16) / 255, g = parseInt(c.slice(3, 5), 16) / 255, b = parseInt(c.slice(5, 7), 16) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn, sat = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    let h = 0; if (d) h = mx === r ? 60 * (((g - b) / d) % 6) : mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4); if (h < 0) h += 360;
    out.add(l > .88 && sat < .35 ? "white" : l < .14 ? "black" : sat < .18 ? "grey" : h < 15 || h >= 340 ? "red" : h < 42 ? "orange" : h < 70 ? "yellow" : h < 170 ? "green" : h < 255 ? "blue" : "purple");
  }
  out.delete("grey");
  return FLAG_PAL[code] = out;
}
function flagDecoys(X, forged, n) {
  const px = flagPal(X.code);
  const score = Y => { const py = flagPal(Y.code); let inter = 0; for (const c of py) if (px.has(c)) inter++;
    const jac = inter / Math.max(1, new Set([...px, ...py]).size);
    return jac * 3 + (LOOKALIKE.has(X.code + "|" + Y.code) ? 3 : 0) + (Y.reg === X.reg ? 1 : Y.cont === X.cont ? .5 : 0) + Math.random() * .9; };
  return BP.data.filter(Y => Y.code !== X.code && Y.code !== forged && BP.flags?.[Y.code]).map(Y => [score(Y), Y.code]).sort((a, b) => b[0] - a[0]).slice(0, n).map(r => r[1]);
}
function bpFix(T) {
  const R = BP.run, X = T.X;
  return new Promise(res => {
    const slip = document.createElement("div"); slip.className = "bp-slip"; slip.id = "bpSlip";
    // 6 choices WITHOUT the forged one (you've just caught it): the real flag + 5 that look like it; airports: the real one + 4 from the same continent
    const opt = f => f === "flag" ? shuffle([X.code, ...flagDecoys(X, T.doc.flag, 5)])
      : f === "tel" ? shuffle([X.tel, ...shuffle(BP.data.filter(Y => Y.tel && !telPre(Y.tel, X.tel) && Y.tel !== T.doc.tel && Y.cont === X.cont)).slice(0, 5).map(Y => Y.tel)].filter((v, i, a) => a.indexOf(v) === i))
      : shuffle([X.apt[0][0], ...shuffle(BP.data.filter(Y => Y.code !== X.code && Y.apt.length && Y.apt[0][0] !== T.doc.apt && Y.cont === X.cont)).slice(0, 4).map(Y => Y.apt[0][0])]);
    slip.innerHTML = `<div class="bps-h">CORRECTION SLIP · ${esc(X.name.toUpperCase())}</div><p class="mut tiny">Fix the forged details for a bonus.</p>` + T.forged.map(f =>
      f === "cap" || f === "cur" || f === "iso" ? `<label class="bps-in" data-f="${f}"><small>${f === "cap" ? "Real capital (place of issue)" : f === "iso" ? "Real 3-letter country code" : "Real currency"}</small><input autocomplete="off" spellcheck="false" placeholder="Type it..."><i></i></label>`
        : `<div class="bps-ch" data-f="${f}"><small>${f === "flag" ? "The real flag of " + esc(X.name) : f === "tel" ? "The real dialling code of " + esc(X.name) : "An airport really in " + esc(X.name)}</small><div>${opt(f).map(o => `<button data-v="${esc(o)}">${f === "flag" ? flagEl(o, "bpfs") : esc(o)}</button>`).join("")}</div><i></i></div>`).join("") +
      `<div class="bps-act"><button class="pxbtn" id="bpFixGo">File correction &crarr;</button><button class="tnav" id="bpFixSkip">Skip</button></div>`;
    $("#bpDesk").appendChild(slip); R.phase = "fix";
    const pickv = {};
    slip.querySelectorAll(".bps-ch button").forEach(b => b.onclick = () => { const box = b.closest(".bps-ch"); if (box.classList.contains("done")) return; box.querySelectorAll("button").forEach(x => x.classList.toggle("sel", x === b)); pickv[box.dataset.f] = b.dataset.v; sfx("click"); });
    slip.querySelector("input")?.focus();
    slip.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); go(); } });
    let done = false;
    const go = async () => {
      if (done) return; done = true; let good = 0;
      for (const f of T.forged) {
        const box = slip.querySelector(`[data-f="${f}"]`); let ok = false;
        if (f === "cap") ok = okAns(X.cap, X.capti, box.querySelector("input").value);
        else if (f === "cur") ok = okAns(X.cur, X.curti, box.querySelector("input").value);
        else if (f === "iso") ok = box.querySelector("input").value.trim().toUpperCase() === X.iso;
        else if (f === "tel") ok = pickv.tel === X.tel;
        else if (f === "flag") ok = pickv.flag === X.code;
        else ok = X.apt.some(a => a[0] === pickv.apt);
        box.classList.add("done", ok ? "ok" : "no"); good += ok;
        box.querySelector("i").innerHTML = ok ? "&#10003; correct" : `&#10007; ${f === "flag" ? flagEl(X.code, "bpfs") : esc(f === "cap" ? X.cap : f === "cur" ? X.cur : f === "iso" ? X.iso : f === "tel" ? X.tel : X.apt.map(a => a[0] + " " + a[1]).join(", "))}`;
        if (f === "flag" || f === "apt" || f === "tel") box.querySelectorAll("button").forEach(b => b.classList.toggle("right", f === "flag" ? b.dataset.v === X.code : f === "tel" ? b.dataset.v === X.tel : X.apt.some(a => a[0] === b.dataset.v)));
      }
      if (good) { const pts = 10 * good, au = 2 * good; R.score += pts; R.fixed += good; R.dayStats.fixed += good; const g2 = gEarn("bp", au); R.au += g2; R.dayStats.au += g2; floatTxt(slip, `+${pts} fixed`, "good"); sfx("coin"); bpHud(); }
      else sfx("bad");
      const act = slip.querySelector(".bps-act"); act.innerHTML = `<button class="pxbtn" id="bpContinue">Next traveller &rarr;</button>`;
      await bpWaitNext(); res();
    };
    slip.querySelector("#bpFixGo").onclick = go;
    slip.querySelector("#bpFixSkip").onclick = () => { T.forged.forEach(f => slip.querySelector(`[data-f="${f}"]`)?.classList.add("done")); done = true; slip.remove(); bpReveal(T); bpWaitNext().then(res); };
  });
}
function bpTick() {
  const R = BP.run; if (!R || !$("#bp")) return;
  const T = R.T, bar = $("#bpPat");
  if (T && bar && R.phase === "inspect") {
    const left = clamp(1 - (performance.now() - T.t0) / 1000 / T.pat, 0, 1);
    bar.style.transform = `scaleX(${left})`; bar.className = left < .25 ? "low" : left < .5 ? "mid" : "";
    if (left === 0 && !T.huff) { T.huff = 1; bpSay(pick(["Any day now...", "Is there a problem?", "I have a flight to catch!"])); $("#bpTrav")?.classList.add("tap"); }
  }
  BP.raf = requestAnimationFrame(bpTick);
}
function bpDayEnd() {
  const R = BP.run, st = gStat("bp"), ds = R.dayStats, bonus = gEarn("bp", 5 * R.day);
  R.au += bonus; ds.au += bonus;
  st.bestDay = Math.max(st.bestDay || 0, R.day); st.best = Math.max(st.best || 0, R.score); st.caught = (st.caught || 0) + ds.caught; st.days = (st.days || 0) + 1; gSave(); trophyCheck();
  R.phase = "dayend"; sfx("fanfare");
  const box = document.createElement("div"); box.className = "bp-end"; box.innerHTML = `<div class="bpe-card"><div class="kick">End of day ${R.day}</div><h2 class="pxh">Shift complete</h2>
    <div class="bpe-stats"><div><b>${ds.ok}</b><small>waved through</small></div><div><b>${ds.caught}</b><small>forgeries caught</small></div><div><b>${ds.fixed}</b><small>details fixed</small></div><div><b>${ds.missed + ds.wrong}</b><small>citations</small></div></div>
    <div class="bpe-au">${auTag("+" + ds.au)} <span class="mut">Aurei today${gToday("bp") >= G_CAP ? " (daily cap reached)" : ""}</span></div>
    <p class="mut">${esc(DAY_NEWS[Math.min(R.day + 1, 5)] || "")}</p>
    <button class="pxbtn big" id="bpNextDay">Start day ${R.day + 1} &rarr;</button></div>`;
  $("#bp").appendChild(box); burst(box.querySelector(".bpe-card"), 50);
  box.querySelector("#bpNextDay").onclick = () => { sfx("click"); R.day++; R.strikes = Math.max(0, R.strikes - 1); bpDayStart(); };
}
function bpOver() {
  const R = BP.run, st = gStat("bp"), ds = R.dayStats;
  const newBest = R.score > (st.best || 0);
  st.bestDay = Math.max(st.bestDay || 0, R.day - (R.i < R.cfg.n ? 1 : 0)); st.best = Math.max(st.best || 0, R.score); st.caught = (st.caught || 0) + ds.caught; st.runs = (st.runs || 0) + 1; gSave(); trophyCheck();
  R.phase = "over"; sfx("thud");
  const box = document.createElement("div"); box.className = "bp-end over"; box.innerHTML = `<div class="bpe-card"><div class="kick bad">Three citations</div><h2 class="pxh">Relieved of duty</h2>
    <div class="bpe-stats"><div><b>${R.day}</b><small>day reached</small></div><div><b>${R.score}</b><small>score${newBest ? " · new best!" : ""}</small></div><div><b>${R.caught}</b><small>forgeries caught</small></div><div><b>${R.fixed}</b><small>details fixed</small></div></div>
    <div class="bpe-au">${auTag("+" + R.au)} <span class="mut">Aurei this shift</span></div>
    <div class="bpe-act"><button class="pxbtn big" data-do="bpGo">Next shift</button><button class="tnav" data-do="openGames">Back to games</button></div></div>`;
  $("#bp").appendChild(box); if (newBest) burst(box.querySelector(".bpe-card"), 60);
}
function stopBP() { cancelAnimationFrame(BP.raf); clearInterval(BP.clock); if (BP.key) document.removeEventListener("keydown", BP.key); BP.key = null; }
function bpQuit() { if (BP.run && BP.run.score > 0 && BP.run.phase !== "over") { const st = gStat("bp"); st.best = Math.max(st.best || 0, BP.run.score); st.caught = (st.caught || 0) + (BP.run.dayStats?.caught || 0); gSave(); } BP.run = null; stopBP(); openGames(); }
GAMEKIT.register("bp", {start: bpStart, stop: () => { stopBP(); BP.run = null; }});
GAMEKIT.flagEl = flagEl; GAMEKIT.okAns = okAns; GAMEKIT.bpLoad = bpLoad; GAMEKIT.BP = BP;

/* ---------------------------------------------------------------- wiring */
function gSnd() { SND.on = !SND.on; localStorage.setItem("terra-gsnd", SND.on ? "1" : "0"); document.querySelectorAll(".gsnd").forEach(b => { b.classList.toggle("off", !SND.on); b.innerHTML = SND.on ? "&#9835;" : "&#215;"; }); if (SND.on) sfx("ok"); }
Object.assign(ACT, {openGames, gStudy, gShop, gMenu, gPlay, gPub, gXp, bpGo, bpStamp, bpQuit, gSnd});
// any other full-screen view closes the games first
for (const n of ["hideOverlays", "openHome", "openShop", "openPB", "openLB", "openLib", "openPQ", "openXP", "logoHome", "openPm", "openFl"]) {
  const orig = window[n] || ACT[n]; if (typeof orig !== "function") continue;
  const wrapped = function (...a) { if (GV.open && n !== "hideOverlays") closeGames(); else if (n === "hideOverlays" && GV.open) closeGames(); return orig.apply(this, a); };
  try { if (typeof window[n] === "function") window[n] = wrapped; } catch {}
  if (ACT[n] === orig) ACT[n] = wrapped;
}
window.openGames = openGames; window.closeGames = closeGames; window.GAMES_LIST = GAMES_LIST; window.gGamesToday = () => GAMES_LIST.reduce((t, g) => t + gToday(g.id), 0);
// the view
const v = document.createElement("div"); v.id = "gamesview"; v.hidden = true; v.innerHTML = `<div id="gamesin"></div>`;
const anchor = $("#shopview"); (anchor?.parentNode || document.body).insertBefore(v, anchor?.nextSibling || null);
document.addEventListener("keydown", e => { if (e.key === "Escape" && GV.open && !GV.game) closeGames(); });
navSetup();
setInterval(() => { try { if (!document.hidden) trophyCheck(); } catch {} }, 8000);
if (new URLSearchParams(location.search).get("games") != null) setTimeout(openGames, 600);
})();
