/* ================================================================== THE QUIZ CRAWL
   A pub quiz crawl across the Tube: 10 pubs at real stations, each with its own theme and three rival teams that get sharper
   down the line. A night = 6 rounds: General knowledge, Picture round (flags + landmark photos), Geography from YOUR decks,
   Lightning (12 s a question, 1 point each), the pub's Specialist round, and a Final wager.
   BETTING THAT STAYS FUN: in the 4-question rounds you hold beer mats 1-4 and must use each mat once. You place a mat
   BEFORE the question appears, seeing only its category + difficulty, so you bet on what you know about a topic, not on a
   question you've already read. Before the night you pick a JOKER round (double points). The Final is the one free bet:
   wager any part of your score on one category, with the rivals' scores in front of you.
   Finish 1st = the pub is conquered (gold pint), 2nd = through to the next pub (silver), else try again on a new night.
   Questions: pub bank (pubquiz.json via pubBank/pqMatch in the page), flags (flags.json + flagimg), landmarks (landmarks.json +
   lmimg.json), and your own deck cards (GAMEKIT.qp). Stats in SH.gm.pc {pubs:{i:{best, place, n}}, nights, wins, seen:[...]}. */
(function () {
"use strict";
const K = window.GAMEKIT, {sfx, gEarn, gStat, gSave, rnd, pick, shuffle, wait, auTag, burst, floatTxt, shake, randEq, figure, clamp} = K, QPK = K.qp;
const PUBS = [
  {name: "The Final Whistle", st: "Wembley Park", x: 307.6, y: 130.1, theme: "Sport", via: ["Metropolitan", "#9a0057"], rivals: ["The Offside Rule", "Extra Time Lords", "The Half-Time Oranges"]},
  {name: "The Deerstalker", st: "Baker Street", x: 413.2, y: 236.5, theme: "Books", via: ["Circle", "#ffd200"], rivals: ["Elementary, My Dear", "The Baker Street Irregulars", "Novel Approach"]},
  {name: "The Lost Platform", st: "King's Cross St Pancras", x: 531.0, y: 224.5, theme: "Society & Culture", via: ["Northern", "#9aa3ad"], rivals: ["The Departure Lounge", "Platform Shoes", "Mind the Gap Year"]},
  {name: "The Amp & Anchor", st: "Camden Town", x: 455.1, y: 199.2, theme: "Music", via: ["Northern", "#9aa3ad"], rivals: ["Mic Drop", "The Amp-ersands", "Camden Lock-Ins"]},
  {name: "The Silver Screen", st: "Leicester Square", x: 449.9, y: 314.1, theme: "Film & TV", via: ["Piccadilly", "#3b5bd6"], rivals: ["Popcorn Pundits", "Reel Talk", "Box Office Poison"]},
  {name: "The Fossil & Flask", st: "South Kensington", x: 350.9, y: 371.7, theme: "Science", via: ["District", "#00a04a"], rivals: ["E = MC Hammered", "The Lab Rats", "Dino Might"]},
  {name: "The Division Bell", st: "Westminster", x: 422.1, y: 357.1, theme: "History", via: ["Jubilee", "#a1a5a7"], rivals: ["The Back Benchers", "Order! Order!", "Magna Carta-graphers"]},
  {name: "The Hungry Barrow", st: "London Bridge", x: 575.8, y: 359.9, theme: "Food & Drink", via: ["Northern", "#9aa3ad"], rivals: ["The Pie Hards", "Gin & Platonic", "Borough Grubs"]},
  {name: "The Ledger & Lantern", st: "Bank", x: 566.8, y: 304.9, theme: "General", via: ["DLR", "#00a6aa"], rivals: ["The Bankers' Draft", "Bull & Bear", "Small Change"]},
  {name: "The Meridian Arms", st: "Cutty Sark (Greenwich)", x: 741.3, y: 456.4, theme: "Geography", via: null, rivals: ["Greenwich Mean Team", "The Know-It-Alls", "The Quizzard Kings"]},
];
const CATS = ["Science", "Film & TV", "Books", "Geography", "History", "Music", "Society & Culture", "Food & Drink", "General", "Sport"];
const ROUNDS = [
  {id: "gk", name: "General Knowledge", n: 4, mats: true, blurb: "Anything goes."},
  {id: "pic", name: "Picture Round", n: 4, mats: true, blurb: "Flags and famous landmarks."},
  {id: "geo", name: "Geography", n: 4, mats: true, blurb: "Straight from the decks you're learning."},
  {id: "fast", name: "Lightning Round", n: 6, mats: false, blurb: "12 seconds a question, a point each. No mats."},
  {id: "spec", name: "Specialist", n: 4, mats: true, blurb: "Tonight's theme."},
  {id: "fin", name: "The Final", n: 1, mats: false, blurb: "One question. Wager what you like."},
];
const LVL = {1: "Easy", 2: "Medium", 3: "Hard"};
const GEO_DECKS = new Set(["world", "cur", "cap", "flag", "city", "riv", "sea", "mtn", "pop", "iso", "tel", "apt", "lm"]);
const PC = {root: null, N: null, bank: null, flags: null, lm: null, lmimg: null, timer: null};
const ST = () => { const s = gStat("pc"); s.pubs ||= {}; s.seen ||= []; return s; };
const unlocked = i => i === 0 || (ST().pubs[i - 1]?.place || 9) <= 2;

/* ---------------------------------------------------------------- data */
async function loadAll() {
  if (!PC.bank) { const b = await pubBank(); PC.bank = Object.values(b.items).filter(it => !it.list && it.d <= 3 && !it.ctx); }
  if (!PC.flags) { try { await K.bpLoad(); PC.flags = (await (await fetch("flags.json")).json()).answers.filter(a => K.BP.flags?.[a.code]); const fame = Object.fromEntries((K.BP.data || []).map(r => [r.code, r.fame])); PC.flags.forEach(a => a.fame = fame[a.code] ?? 20); } catch { PC.flags = []; } }
  if (!PC.lm) { fetch("landmarks.json").then(r => r.json()).then(d => { PC.lm = d.answers; }).catch(() => {}); fetch("lmimg.json").then(r => r.json()).then(d => { PC.lmimg = d; }).catch(() => {}); PC.lm = PC.lm || null; }
}
const tierOf = i => i < 3 ? 0 : i < 6 ? 1 : 2;
const dPick = i => { const t = tierOf(i), r = Math.random(); return t === 0 ? (r < .45 ? 1 : 2) : t === 1 ? (r < .15 ? 1 : r < .7 ? 2 : 3) : (r < .45 ? 2 : 3); };
function pubQ(N, cat, d) {
  const seen = new Set(ST().seen), used = N.used;
  const ok = it => !used.has(it.k) && (!cat || it.cat === cat);
  let pool = PC.bank.filter(it => ok(it) && it.d === d && !seen.has(it.k));
  if (!pool.length) pool = PC.bank.filter(it => ok(it) && !seen.has(it.k));
  if (!pool.length) pool = PC.bank.filter(ok);
  if (!pool.length) pool = PC.bank.filter(it => !used.has(it.k));
  const it = pick(pool); used.add(it.k);
  return {kind: "pub", cat: it.cat, d: it.d, it, answer: it.a, mco: !!it.mco, mc: it.mc, check: raw => pqMatch(it, raw), html: `${it.ctx ? `<div class="pc-ctx">${esc(it.ctx)}</div>` : ""}<div class="pc-qt">${esc(it.q)}</div>`};
}
function flagQ(N, d) {
  const lo = [0, 55, 30, 0][d], hi = [100, 101, 60, 35][d];
  let pool = PC.flags.filter(a => !N.used.has(a.id) && a.fame >= lo && a.fame < hi); if (!pool.length) pool = PC.flags.filter(a => !N.used.has(a.id));
  const a = pick(pool); N.used.add(a.id);
  const near = shuffle(PC.flags.filter(b => b.c === a.c && b.id !== a.id)).slice(0, 3).map(b => b.n);
  return {kind: "flag", cat: "Flags", d, answer: a.n, mc: shuffle([a.n, ...near.concat(shuffle(PC.flags).map(b => b.n)).filter(n => n !== a.n).filter((v, i, l) => l.indexOf(v) === i).slice(0, 3)]), check: raw => K.okAns(a.n, a.ti, raw),
    html: `<div class="pc-pic">${K.flagEl(a.code, "pc-flag")}</div><div class="pc-qt">Whose flag is this?</div>`};
}
function lmQ(N, d) {
  const pool = (PC.lm || []).filter(a => PC.lmimg?.[a.code] && !N.used.has(a.id)); if (!pool.length) return flagQ(N, d);
  const a = pick(pool); N.used.add(a.id);
  return {kind: "lm", cat: "Landmarks", d, answer: a.n, fact: a.t, mc: shuffle([a.n, ...shuffle(pool.filter(b => b.id !== a.id && b.cont === a.cont)).slice(0, 3).map(b => b.n)]), check: raw => K.okAns(a.n, a.ti, raw),
    html: `<div class="pc-pic"><img class="pc-lm" alt="A landmark" src="${PC.lmimg[a.code]}"></div><div class="pc-qt">Name this landmark <small>(${esc(a.cont)})</small></div>`};
}
async function deckQs(N, n) {
  let pool = []; try { pool = (await QPK.build()).filter(q => GEO_DECKS.has(q.g) && !N.used.has(q.g + q.a.id)); } catch {}
  const out = [];
  for (const q of shuffle(pool.slice(0, 80)).slice(0, n)) {
    N.used.add(q.g + q.a.id);
    out.push({kind: "deck", cat: QPK.name[q.g] || "Your decks", d: q.r?.[4] >= 2 ? 3 : q.r?.[1] >= 21 ? 1 : 2, q, answer: q.a.n, mc: QPK.choices(q), check: raw => QPK.check(q, raw), htmlP: () => QPK.promptHTML(q, "pc-qp")});
  }
  while (out.length < n) out.push(pubQ(N, "Geography", dPick(N.i)));
  return out;
}
async function roundQs(N, r) {
  const i = N.i, P = PUBS[i];
  if (r.id === "gk") return Array.from({length: 4}, () => pubQ(N, pick(CATS.filter(c => c !== P.theme)), dPick(i)));
  if (r.id === "pic") { const d = () => Math.min(3, dPick(i)); return shuffle([flagQ(N, d()), flagQ(N, d()), lmQ(N, d()), lmQ(N, d())]); }
  if (r.id === "geo") return deckQs(N, 4);
  if (r.id === "fast") return Array.from({length: 6}, () => pubQ(N, pick(CATS), Math.random() < .6 ? 1 : 2));
  if (r.id === "spec") return Array.from({length: 4}, () => pubQ(N, P.theme, dPick(i)));
  return [pubQ(N, pick(CATS), tierOf(i) === 0 ? 2 : 3)];
}

/* ---------------------------------------------------------------- rivals */
function makeRivals(i) {
  const P = PUBS[i], base = .32 + .05 * i;   // pub 1 ~ a casual team, the Meridian ~ a strong one
  return P.rivals.map((name, k) => ({name, eq: randEq(), score: 0, round: 0, acc: clamp(base + (k - 1) * .06 + (i === 9 && k === 2 ? .08 : 0), .3, .9),
    str: shuffle(CATS).slice(0, 2).concat(k === 0 ? [P.theme] : []), joker: 1 + rnd(5) === 3 ? 4 : [0, 1, 2, 4][rnd(4)]}));
}
const rivalP = (R, q) => clamp(R.acc + (R.str.includes(q.cat) ? .18 : 0) + ({1: .18, 2: 0, 3: -.17}[q.d] || 0), .05, .97);
function rivalsPlay(N, r, qs) {
  for (const R of N.rivals) {
    let pts = 0;
    if (r.mats) { const ps = qs.map(q => rivalP(R, q)), order = ps.map((p, j) => [p, j]).sort((a, b) => b[0] - a[0]); order.forEach(([p, j], k) => { if (Math.random() < p) pts += 4 - k; }); }
    else if (r.id === "fast") qs.forEach(q => { if (Math.random() < rivalP(R, q) - .05) pts++; });
    if (R.joker === N.r) pts *= 2;
    R.pend = pts;
  }
}

/* ---------------------------------------------------------------- screens */
function hub() {
  stopTimer(); const st = ST();
  const xs = PUBS.map(p => p.x), ys = PUBS.map(p => p.y), x0 = Math.min(...xs) - 60, y0 = Math.min(...ys) - 40, w = Math.max(...xs) - x0 + 60, h = Math.max(...ys) - y0 + 50;
  const legs = PUBS.slice(0, -1).map((p, i) => { const q = PUBS[i + 1], on = unlocked(i + 1); return `<path class="pc-leg ${on ? "on" : ""}" d="M${p.x} ${p.y} L${q.x} ${p.y + (q.y - p.y) * .02} L${q.x} ${q.y}" stroke="${p.via[1]}" style="--i:${i}"/>`; }).join("");
  const nodes = PUBS.map((p, i) => { const s = st.pubs[i], u = unlocked(i), cls = s?.place === 1 ? "gold" : s?.place === 2 ? "silver" : u ? "open" : "lock";
    return `<g class="pc-node ${cls}" data-i="${i}" transform="translate(${p.x} ${p.y})"><circle r="9"/><circle class="in" r="4.5"/><text y="-15">${esc(p.st.replace(/ \(.*\)/, ""))}</text></g>`; }).join("");
  const next = PUBS.findIndex((p, i) => unlocked(i) && (st.pubs[i]?.place || 9) > 1);
  PC.root.innerHTML = `<div class="pc-hub"><button class="gback" data-do="openGames">&larr; Games</button>
    <div class="pc-hh"><div><div class="kick">The Quiz Crawl</div><h2 class="pxh">A pub quiz crawl across the Tube</h2>
      <p class="mut">Ten pubs, ten themes, thirty rival teams. Finish in the top two to take the Tube to the next pub; win to conquer it.</p></div>
      <div class="pc-tot"><b>${Object.values(st.pubs).filter(p => p.place === 1).length}</b><small>of 10 conquered</small></div></div>
    <div class="pc-map"><svg viewBox="${x0} ${y0} ${w} ${h}" preserveAspectRatio="xMidYMid meet"><g class="pc-thames"><path d="M${x0} ${y0 + h * .78} C ${x0 + w * .3} ${y0 + h * .55}, ${x0 + w * .45} ${y0 + h * .95}, ${x0 + w * .62} ${y0 + h * .7} S ${x0 + w * .85} ${y0 + h * .62}, ${x0 + w} ${y0 + h * .9}"/></g>${legs}${nodes}</svg></div>
    <div class="pc-pubs">${PUBS.map((p, i) => { const s = st.pubs[i], u = unlocked(i); return `<button class="pc-pub ${i === next ? "next" : ""} ${u ? "" : "lock"}" ${u ? `data-do="pcPub" data-arg="${i}"` : "disabled"}>
      <span class="pc-pn">${i + 1}</span><div><b>${esc(p.name)}</b><small>${esc(p.st)} · ${esc(p.theme)}</small></div>
      <em>${s?.place === 1 ? `<i class="pint gold"></i>Conquered` : s?.place === 2 ? `<i class="pint silver"></i>Through` : u ? (s ? `Best: ${ord(s.place)}` : "Open") : "Locked"}</em></button>`; }).join("")}</div>
    <div class="pc-how"><b>How betting works.</b> In four-question rounds you hold beer mats 1 to 4 and must use each one once. You place a mat <i>before</i> the question appears, seeing only its category and difficulty. Pick a <b>Joker</b> round before the night to double it. The Final is the only free bet: stake any part of your score, with the rivals' scores in front of you.</div>
  </div>`;
  PC.root.querySelectorAll(".pc-node").forEach(n => n.onclick = () => { const i = +n.dataset.i; if (unlocked(i)) pcPub(i); });
}
const ord = n => n + (n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th");
function pcPub(i) {
  i = +i; sfx("click"); const P = PUBS[i], R = makeRivals(i);
  PC.N = {i, r: -1, joker: 4, rivals: R, me: 0, used: new Set(), log: [], eq: null};
  PC.root.innerHTML = `<div class="pc-door"><button class="gback" data-do="pcHub">&larr; Map</button>
    <div class="pc-sign"><small>${esc(P.st)}</small><b>${esc(P.name)}</b><span>Quiz night · theme: ${esc(P.theme)}</span></div>
    <div class="pc-rivs">${R.map(r => `<div class="pc-riv">${figure(r.eq)}<b>${esc(r.name)}</b><small>Strong on ${esc(r.str.slice(0, 2).join(" & "))}</small></div>`).join("")}</div>
    <div class="pc-joker"><div class="kick">Play your Joker</div><p class="mut tiny">Pick the round you'll score double in.</p>
      <div class="pc-jk">${ROUNDS.slice(0, 5).map((r, k) => `<button class="${k === 4 ? "sel" : ""}" data-k="${k}"><b>${k + 1}. ${esc(r.name)}</b><small>${esc(k === 4 ? P.theme : r.blurb)}</small></button>`).join("")}</div></div>
    <button class="pxbtn big" data-do="pcStart">Take your seat</button></div>`;
  PC.root.querySelectorAll(".pc-jk button").forEach(b => b.onclick = () => { PC.N.joker = +b.dataset.k; PC.root.querySelectorAll(".pc-jk button").forEach(x => x.classList.toggle("sel", x === b)); sfx("click"); });
}
function frame() {
  const N = PC.N, P = PUBS[N.i];
  PC.root.innerHTML = `<div class="pc-night" id="pcNight">
    <div class="pc-top"><button class="gback sm" data-do="pcQuit">&larr;</button><div class="pc-where"><b>${esc(P.name)}</b><small>${esc(P.st)}</small></div><div class="pc-rnds" id="pcRnds"></div><div class="pc-au">${auTag(K.gToday("pc"))}</div></div>
    <div class="pc-room"><div class="pc-board" id="pcBoard"></div><div class="pc-qm">${figure(N.qm ||= randEq(), "big")}<i class="pc-mic"></i></div>
      <div class="pc-tables" id="pcTables"></div></div>
    <div class="pc-play" id="pcPlay"></div></div>`;
  tables();
}
function tables(reveal) {
  const N = PC.N, me = {name: (typeof STORE !== "undefined" && STORE.username) || "Your team", score: N.me, round: N.myRound || 0, you: 1};
  const all = [me, ...N.rivals], sorted = [...all].sort((a, b) => b.score - a.score);
  $("#pcTables").innerHTML = all.map(t => `<div class="pc-tab ${t.you ? "you" : ""} ${sorted[0] === t && t.score > 0 ? "lead" : ""}">${t.you ? buddy("idle", "pcme", "", "pub") : figure(t.eq)}<div class="pc-tn">${esc(t.name)}</div><div class="pc-ts"><b>${t.score}</b>${reveal && t.round ? `<i class="${t.round < 0 ? "neg" : ""}">${t.round > 0 ? "+" : ""}${t.round}</i>` : ""}</div>${!t.you && t.joker === N.r && reveal ? `<span class="pc-jt">J</span>` : ""}</div>`).join("");
  $("#pcRnds").innerHTML = ROUNDS.map((r, k) => `<i class="${k < N.r ? "d" : k === N.r ? "c" : ""} ${k === N.joker ? "j" : ""}" title="${esc(r.name)}${k === N.joker ? " (Joker)" : ""}">${k === N.joker ? "J" : k + 1}</i>`).join("");
}
function board(title, sub) { $("#pcBoard").innerHTML = `<div class="pc-chalk"><small>${esc(sub || "")}</small><b>${esc(title)}</b></div>`; }
async function pcStart() {
  sfx("click"); const N = PC.N; frame(); N.r = -1; await nextRound();
}
async function nextRound() {
  const N = PC.N; if (!N) return; N.r++; N.myRound = 0;
  if (N.r >= ROUNDS.length) return endNight();
  const r = ROUNDS[N.r], P = PUBS[N.i]; tables();
  board(`Round ${N.r + 1}: ${r.name}`, N.r === N.joker ? "Your Joker round · double points" : r.id === "spec" ? P.theme : r.blurb);
  $("#pcPlay").innerHTML = `<div class="pc-loading">The quizmaster shuffles the cards...</div>`; sfx("paper");
  try { N.qs = await roundQs(N, r); } catch (e) { $("#pcPlay").innerHTML = `<div class="pc-loading">The quizmaster dropped the cards (${esc(String(e && e.message || e))}). <button class="tnav" data-do="pcHub">Back to the map</button></div>`; console.error(e); return; }
  N.q = 0; N.mats = [1, 2, 3, 4]; N.right = 0;
  await wait(500);
  if (r.id === "fin") return finalBet();
  rivalsPlay(N, r, N.qs);
  askNext();
}
function askNext() {
  const N = PC.N, r = ROUNDS[N.r];
  if (N.q >= N.qs.length) return r.id === "fin" ? endNight() : roundEnd();
  const q = N.qs[N.q];
  if (r.mats) {
    if (N.mats.length === 1) { q.mat = N.mats[0]; N.mats = []; return showQ(); }
    $("#pcPlay").innerHTML = `<div class="pc-bet"><div class="pc-qn">Question ${N.q + 1} of ${N.qs.length}</div>
      <div class="pc-next"><small>Coming up</small><b style="--cc:${PQ_COL[q.cat] || "#9aa8bc"}">${esc(q.cat)}</b><span class="pc-d d${q.d}">${LVL[q.d] || ""}</span></div>
      <p class="mut tiny">Place a beer mat on it before you see the question. You must use each mat once this round.</p>
      <div class="pc-mats">${[1, 2, 3, 4].map(m => `<button class="pc-mat m${m}" ${N.mats.includes(m) ? `data-m="${m}"` : "disabled"}><b>${m}</b><small>${m === 1 ? "pt" : "pts"}</small></button>`).join("")}</div>
      <div class="pc-left mut tiny">Still to come: ${N.qs.slice(N.q + 1).map(x => `${esc(x.cat)} (${LVL[x.d] || "?"})`).join(" · ")}</div></div>`;
    $("#pcPlay").querySelectorAll(".pc-mat[data-m]").forEach(b => b.onclick = () => { q.mat = +b.dataset.m; N.mats = N.mats.filter(m => m !== q.mat); sfx("coin"); showQ(); });
  } else showQ();
}
async function showQ() {
  const N = PC.N, r = ROUNDS[N.r], q = N.qs[N.q], fast = r.id === "fast";
  const body = q.htmlP ? await q.htmlP() : q.html, force = q.mco;
  $("#pcPlay").innerHTML = `<div class="pc-card in">
    <div class="pc-qh"><span>${r.id === "fin" ? "The Final" : `Q${N.q + 1}`} · <b style="color:${PQ_COL[q.cat] || "#9aa8bc"}">${esc(q.cat)}</b></span>${q.mat ? `<span class="pc-mat sm m${q.mat}"><b>${q.mat}</b></span>` : r.id === "fin" ? `<span class="pc-wag">${N.wager} on it</span>` : ""}</div>
    ${fast ? `<div class="pc-timer"><i id="pcT"></i></div>` : ""}
    <div class="pc-body">${body}</div>
    ${force ? "" : `<div class="pc-in"><input id="pcAns" autocomplete="off" spellcheck="false" placeholder="Write it on the answer sheet..."><button class="pxbtn" id="pcGo">Hand it in</button></div>`}
    <div class="pc-ch" id="pcCh">${force ? choicesHTML(q) : ""}</div>
    <div class="pc-act">${force || !q.mc ? "" : `<button class="tnav" id="pcShow">${fast ? "Choices" : "Show choices (half points)"}</button>`}<button class="tnav" id="pcPass">Pass</button></div>
    <div class="pc-res" id="pcRes"></div></div>`;
  if (q.kind === "deck") QPK.light($("#pcPlay"), q.q);
  const inp = $("#pcAns"); inp?.focus();
  inp?.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); answer(inp.value); } });
  $("#pcGo") && ($("#pcGo").onclick = () => answer(inp.value));
  $("#pcPass").onclick = () => answer("");
  $("#pcShow") && ($("#pcShow").onclick = () => { q.half = 1; $("#pcCh").innerHTML = choicesHTML(q); $("#pcShow").remove(); bindCh(); });
  bindCh();
  if (fast) { const t0 = performance.now(), T = 12000; stopTimer(); PC.timer = setInterval(() => { const left = 1 - (performance.now() - t0) / T, bar = $("#pcT"); if (bar) bar.style.transform = `scaleX(${Math.max(0, left)})`; if (left <= 0) { stopTimer(); answer($("#pcAns")?.value || ""); } }, 60); }
}
const choicesHTML = q => `<div class="pc-chs">${(q.mc || []).map(o => `<button data-v="${esc(o)}">${esc(o)}</button>`).join("")}</div>`;
function bindCh() { $("#pcPlay").querySelectorAll(".pc-chs button").forEach(b => b.onclick = () => answer(b.dataset.v, true)); }
function stopTimer() { clearInterval(PC.timer); PC.timer = null; }
async function answer(raw, picked) {
  const N = PC.N, r = ROUNDS[N.r], q = N.qs[N.q]; if (!q || q.done) return; q.done = 1; stopTimer();
  const ok = !!raw && (picked ? String(raw) === String(q.answer) || q.check(raw) : q.check(raw));
  let pts = 0;
  if (r.id === "fin") { pts = ok ? N.wager : -N.wager; N.finPts = pts; }
  else if (ok) { pts = r.mats ? q.mat : 1; if (q.half && !q.mco && r.mats) pts = Math.floor(pts / 2); if (q.half && r.id === "fast") pts = 0; }
  if (r.id !== "fin" && N.r === N.joker) pts *= 2;
  N.me = Math.max(0, N.me + pts); N.myRound += Math.max(0, pts); if (ok) N.right++;
  N.log.push({q: q.it?.q || q.answer, a: q.answer, ok});
  if (q.it) { const st = ST(); st.seen.push(q.it.k); if (st.seen.length > 2500) st.seen.splice(0, st.seen.length - 2500); }
  const box = $("#pcRes");
  $("#pcPlay").querySelectorAll(".pc-chs button").forEach(b => { b.disabled = true; b.classList.toggle("right", b.dataset.v === String(q.answer)); b.classList.toggle("wrong", b.dataset.v === String(raw) && !ok); });
  if ($("#pcAns")) $("#pcAns").disabled = true;
  $("#pcPlay .pc-act")?.remove(); $("#pcGo")?.remove();
  box.innerHTML = `<div class="${ok ? "ok" : "no"}">${ok ? "Correct!" : raw ? "Not quite." : "Passed."} <span>The answer: <b>${esc(q.answer)}</b></span>${q.fact ? `<small>${esc(q.fact)}</small>` : ""}</div>
    <div class="pc-pts ${pts > 0 ? "up" : pts < 0 ? "down" : ""}">${pts > 0 ? "+" + pts : pts < 0 ? pts : "0"}</div><button class="pxbtn" id="pcNext">${N.q + 1 >= N.qs.length ? (r.id === "fin" ? "Final scores" : "Scores on the doors") : "Next question"} &rarr;</button>`;
  sfx(ok ? "ok" : "bad"); if (ok && pts > 0) floatTxt(box, "+" + pts, "good"); else if (!ok) shake($("#pcPlay .pc-card"));
  tables();
  const go = () => { document.removeEventListener("keydown", kn); N.q++; askNext(); };
  const kn = e => { if (e.key === "Enter" && !e.target.closest?.("input")) { e.preventDefault(); go(); } };
  setTimeout(() => document.addEventListener("keydown", kn), 250);
  $("#pcNext").onclick = go; $("#pcNext").focus();
}
function roundEnd() {
  const N = PC.N, r = ROUNDS[N.r]; sfx("fanfare");
  for (const R of N.rivals) { R.round = R.pend || 0; R.score += R.round; R.pend = 0; }
  tables(true);
  const all = [{name: "You", score: N.me, round: N.myRound}, ...N.rivals].sort((a, b) => b.score - a.score);
  $("#pcPlay").innerHTML = `<div class="pc-doors"><div class="kick">Scores on the doors · after ${esc(r.name)}</div>
    ${all.map((t, k) => `<div class="pc-sd ${t.name === "You" ? "you" : ""}" style="--i:${k}"><span>${k + 1}</span><b>${esc(t.name)}</b><i style="--w:${all[0].score ? (100 * t.score / all[0].score).toFixed(0) : 0}%"></i><em>${t.score}${t.round ? ` <small class="${t.round < 0 ? "neg" : ""}">${t.round > 0 ? "+" : ""}${t.round}</small>` : ""}</em></div>`).join("")}
    <p class="mut tiny">You got ${N.right} of ${N.qs.length}${N.r === N.joker ? " · Joker doubled it" : ""}.</p>
    <button class="pxbtn big" id="pcNR">${N.r + 1 >= ROUNDS.length - 1 ? "To the Final" : `Round ${N.r + 2}: ${esc(ROUNDS[N.r + 1].name)}`} &rarr;</button></div>`;
  $("#pcNR").onclick = () => { sfx("click"); nextRound(); }; $("#pcNR").focus();
}
function finalBet() {
  const N = PC.N, q = N.qs[0], all = [{name: "You", score: N.me}, ...N.rivals].sort((a, b) => b.score - a.score), lead = all[0], second = all[1];
  $("#pcPlay").innerHTML = `<div class="pc-bet fin"><div class="pc-qn">The Final</div>
    <div class="pc-next"><small>Category</small><b style="--cc:${PQ_COL[q.cat] || "#9aa8bc"}">${esc(q.cat)}</b><span class="pc-d d${q.d}">${LVL[q.d]}</span></div>
    <div class="pc-stand">${all.map(t => `<span class="${t.name === "You" ? "you" : ""}">${esc(t.name)} <b>${t.score}</b></span>`).join("")}</div>
    <p class="mut tiny">${lead.name === "You" ? `You lead by ${lead.score - second.score}. If ${esc(second.name)} doubles up they'd have ${second.score * 2}.` : `${esc(lead.name)} leads with ${lead.score}. You need ${lead.score - N.me + 1} more to pass them.`} Right adds your wager, wrong takes it away.</p>
    <div class="pc-wager"><input type="range" id="pcW" min="0" max="${N.me}" value="${Math.round(N.me / 2)}"><b id="pcWv">${Math.round(N.me / 2)}</b></div>
    <button class="pxbtn big" id="pcLock">Lock it in</button></div>`;
  const s = $("#pcW"); s.oninput = () => $("#pcWv").textContent = s.value;
  $("#pcLock").onclick = () => { N.wager = +s.value; sfx("coin"); rivalFinal(); showQ(); };
}
function rivalFinal() {
  const N = PC.N, q = N.qs[0], scores = [N.me, ...N.rivals.map(r => r.score)];
  for (const R of N.rivals) {
    const others = scores.filter(s => s !== R.score), top = Math.max(...others), p = rivalP(R, q);
    R.wager = R.score > top ? clamp(2 * Math.max(...others.filter(s => s < R.score), 0) - R.score + 1, 0, R.score) : p > .55 ? R.score : Math.round(R.score * .5);
    R.fin = Math.random() < p; R.pend = R.fin ? R.wager : -R.wager;
  }
}
function endNight() {
  const N0 = PC.N; for (const R of N0.rivals) { R.round = R.pend || 0; R.score = Math.max(0, R.score + R.round); R.pend = 0; } N0.myRound = N0.finPts || 0;
  const N = PC.N, P = PUBS[N.i], st = ST(), all = [{name: "You", score: N.me, you: 1}, ...N.rivals].sort((a, b) => b.score - a.score || (a.you ? -1 : 1));
  const place = all.findIndex(t => t.you) + 1, prev = st.pubs[N.i];
  st.pubs[N.i] = {best: Math.max(prev?.best || 0, N.me), place: Math.min(prev?.place || 9, place), n: (prev?.n || 0) + 1};
  st.nights = (st.nights || 0) + 1; if (place === 1) st.wins = (st.wins || 0) + 1;
  const au = gEarn("pc", [0, 30, 15, 6, 3][place] + Math.floor(N.me / 4)); gSave();
  tables(true); board(place === 1 ? "Champions!" : place === 2 ? "Runners-up" : "Better luck next time", P.name); sfx(place <= 2 ? "fanfare" : "thud");
  const nextOpen = N.i < 9 && place <= 2;
  $("#pcPlay").innerHTML = `<div class="pc-end ${place === 1 ? "win" : ""}"><div class="kick">${place === 1 ? "You won the night" : `You finished ${ord(place)}`}</div>
    <h2 class="pxh">${place === 1 ? `${esc(P.name)} is yours` : place === 2 ? "Through to the next pub" : "The Tube can wait"}</h2>
    <div class="pc-podium">${all.map((t, k) => `<div class="${t.you ? "you" : ""}"><span>${ord(k + 1)}</span><b>${esc(t.name)}</b><em>${t.score}</em>${t.round != null && !t.you ? `<small>final ${t.round >= 0 ? "+" : ""}${t.round}</small>` : ""}</div>`).join("")}</div>
    <div class="pc-earn">${auTag("+" + au)} <span class="mut">Aurei tonight</span></div>
    <div class="pc-acts">${nextOpen ? `<button class="pxbtn big" data-do="pcPub" data-arg="${N.i + 1}">Take the ${esc(P.via[0])} line to ${esc(PUBS[N.i + 1].st)} &rarr;</button>` : place > 2 ? `<button class="pxbtn big" data-do="pcPub" data-arg="${N.i}">Another night here</button>` : ""}<button class="tnav" data-do="pcHub">Crawl map</button></div></div>`;
  if (place === 1) burst($("#pcPlay .pc-end"), 70);
}
function pcQuit() { stopTimer(); PC.N = null; hub(); }
function pcHub() { stopTimer(); PC.N = null; hub(); }
async function start(root) {
  PC.root = root; root.innerHTML = `<div class="gload"><i></i><span>Finding a table...</span></div>`;
  try { await loadAll(); } catch { root.innerHTML = `<div class="gload"><span>Couldn't load the questions.</span><button class="tnav" data-do="openGames">Back</button></div>`; return; }
  hub();
}
Object.assign(ACT, {pcPub, pcStart, pcQuit, pcHub});
K.register("pc", {start, stop: () => { stopTimer(); PC.N = null; }});
})();
