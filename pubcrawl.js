/* ================================================================== THE QUIZ CRAWL
   A pub quiz crawl across the Tube: a pub at every Underground station (pubs.json, 270 in 13 areas), each with a theme and three rival
   teams, sharper the further from the West End. Top two opens the pubs next door; a win = 1-3 stars (margin 5+ / 10+ without choices). A night = 6 rounds: General knowledge, Picture round (flags + landmark photos), Geography from YOUR decks,
   Lightning (12 s a question, 1 point each), the pub's Specialist round, Closest Wins (estimates: closest team 3, second 1) and a Final wager.
   Misses on pub-bank questions go to Pub Quiz > Reviews (pqCrawl); 'I was right' flips a verdict and accepts that answer from then on.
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
let PUBS = [], PM = null;   // pubs.json: 270 pubs, one per Underground station, in 13 London areas (jarvis/geo/pubs/build_pubs.py)
const CATS = ["Science", "Film & TV", "Books", "Geography", "History", "Music", "Society & Culture", "Food & Drink", "General", "Sport"];
// every round comes from the shared pub quiz bank (fair for everyone, nothing depends on which decks you study).
// A night: General Knowledge, two topic rounds that change every night, Lightning, the pub's Specialist, Closest Wins, the Final.
let ROUNDS = [];
function nightRounds(P) {
  const two = shuffle(CATS.filter(c => c !== P.theme && c !== "General")).slice(0, 2);
  return [
    {id: "gk", name: "General Knowledge", n: 4, mats: true, blurb: "Anything goes."},
    ...two.map(c => ({id: "cat", cat: c, name: c, n: 4, mats: true, blurb: "Tonight's topic round."})),
    {id: "fast", name: "Lightning Round", n: 6, mats: false, blurb: "12 seconds a question, a point each. No mats."},
    {id: "spec", name: "Specialist", n: 4, mats: true, blurb: P.theme},
    {id: "est", name: "Closest Wins", n: 3, mats: false, blurb: "Estimates. Closest team scores 3, second closest 1."},
    {id: "fin", name: "The Final", n: 1, mats: false, blurb: "One question. Wager what you like."}];
}
const LVL = {1: "Easy", 2: "Medium", 3: "Hard"};
const GEO_DECKS = new Set(["world", "cur", "cap", "flag", "city", "riv", "sea", "mtn", "pop", "iso", "tel", "apt", "lm"]);
const PC = {root: null, N: null, bank: null, flags: null, lm: null, lmimg: null, timer: null};
const ST = () => { const s = gStat("pc"); s.pubs ||= {}; s.seen ||= []; s.p2 ||= {};
  if (PM && !s.mig2) { PUBS.forEach((p, i) => { const o = p.old != null ? s.pubs[p.old] : null; if (o && !s.p2[i]) s.p2[i] = {...o, stars: o.place === 1 ? 1 : 0}; }); s.mig2 = 1; }
  return s; };
const rec = i => ST().p2[i];
const unlocked = i => PM.start.includes(i) || !!rec(i) || PUBS[i].nb.some(j => (rec(j)?.place || 9) <= 2);
const starsOf = i => rec(i)?.stars || 0;

/* ---------------------------------------------------------------- data */
async function loadAll() {
  if (!PC.bank) { const b = await pubBank(); PC.bank = Object.values(b.items).filter(it => !it.list && it.d <= 3 && !it.ctx); }
  if (!PM) { PM = await (await fetch("pubs.json")).json(); PUBS = PM.pubs; }
}
const tierOf = i => { const lv = PUBS[i]?.lv || 1; return lv <= 6 ? 0 : lv <= 13 ? 1 : 2; };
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
  if (r.id === "cat") return Array.from({length: 4}, () => pubQ(N, r.cat, dPick(i)));
  if (r.id === "fast") return Array.from({length: 6}, () => pubQ(N, pick(CATS), Math.random() < .6 ? 1 : 2));
  if (r.id === "spec") return Array.from({length: 4}, () => pubQ(N, P.theme, dPick(i)));
  if (r.id === "est") return [estQ(N), estQ(N), estQ(N)];
  return [pubQ(N, pick(CATS), tierOf(i) === 0 ? 2 : 3)];
}

// CLOSEST WINS: estimation questions nobody knows exactly. [question, answer, unit, year?]. The closest team scores 3, second closest 1.
const EST = [
["How tall is the Eiffel Tower, antennas included?", 330, "metres"], ["How tall is Mount Everest?", 8849, "metres"], ["How tall is the Burj Khalifa?", 828, "metres"],
["How tall is the Shard in London?", 310, "metres"], ["How tall is Ben Nevis?", 1345, "metres"], ["How tall is the Elizabeth Tower (Big Ben's tower)?", 96, "metres"],
["How tall is the Statue of Liberty, ground to torch?", 93, "metres"], ["How high is Angel Falls, the world's tallest waterfall?", 979, "metres"],
["How deep is the deepest point of the Mariana Trench?", 10935, "metres"], ["How deep is Lake Baikal at its deepest?", 1642, "metres"],
["How long is the River Thames?", 346, "km"], ["How long is the Nile?", 6650, "km"], ["How long is the Channel Tunnel?", 50, "km"],
["How far is London from New York, as the crow flies?", 5570, "km"], ["How far is London from Paris, as the crow flies?", 344, "km"],
["How far is London from Edinburgh, as the crow flies?", 534, "km"], ["How far is London from Sydney, as the crow flies?", 16990, "km"],
["How far away is the Moon, on average?", 384400, "km"], ["How far away is the Sun, on average?", 149600000, "km"], ["How far is it around the Earth at the equator?", 40075, "km"],
["What is the diameter of the Earth?", 12742, "km"], ["How fast does light travel?", 299792, "km per second"], ["How fast does sound travel through air at 20°C?", 343, "metres per second"],
["How long is a marathon?", 42195, "metres"], ["How long is the Golden Gate Bridge, end to end?", 2737, "metres"], ["How many steps are there from the ground to the top of the Eiffel Tower?", 1665, "steps"],
["What is the wingspan of a Boeing 747-400?", 64.4, "metres"], ["How long is the pitch at Wembley Stadium?", 105, "metres"],
["How many people live in Iceland?", 390000, "people"], ["How many people lived in London at the 2021 census?", 8800000, "people"], ["How many people live in the UK (2023 estimate)?", 68300000, "people"],
["How many people live in Australia?", 27000000, "people"], ["How many people live in Canada?", 41000000, "people"], ["How many people live in India?", 1450000000, "people"],
["How many people live on Earth?", 8200000000, "people"], ["How many people were aboard the Titanic on its maiden voyage?", 2224, "people"], ["How many people can Wembley Stadium seat?", 90000, "seats"],
["How many seats are there in the House of Commons?", 650, "seats"], ["How many stations are there on the London Underground?", 272, "stations"], ["How long is the London Underground network?", 402, "km"],
["How many bones are in the adult human body?", 206, "bones"], ["How many bones are in one human hand, wrist included?", 27, "bones"], ["How many neurons are in the human brain?", 86e9, "neurons"],
["How many cells are in the human body?", 37e12, "cells"], ["How many hairs are on the average human head?", 100000, "hairs"], ["How many times does the human heart beat in a day?", 100000, "beats"],
["How many litres of blood are in an adult's body?", 5, "litres"], ["How many minutes are there in a non-leap year?", 525600, "minutes"], ["How many seconds are there in a day?", 86400, "seconds"],
["How many keys does a standard piano have?", 88, "keys"], ["How many islands make up Indonesia?", 17000, "islands"], ["How many lakes are there in Finland?", 188000, "lakes"],
["How many species of bird are there?", 11000, "species"], ["How many elements are on the periodic table?", 118, "elements"], ["How big is Greenland?", 2166086, "square km"],
["How big is Wales?", 20779, "square km"], ["How old is the universe?", 13.8, "billion years"], ["How hot is the surface of the Sun?", 5500, "°C"],
["How much does a £1 coin weigh?", 8.75, "grams"], ["How many national parks are there in the USA?", 63, "parks"], ["How many time zones does Russia span?", 11, "time zones"],
["Roughly how many artworks did Van Gogh make?", 2100, "artworks"],
["In what year did the Great Fire of London happen?", 1666, "", 1], ["In what year was the Battle of Hastings?", 1066, "", 1], ["In what year was Magna Carta sealed?", 1215, "", 1],
["In what year did Columbus first reach the Americas?", 1492, "", 1], ["In what year was Shakespeare born?", 1564, "", 1], ["In what year did Newton publish the Principia?", 1687, "", 1],
["In what year was the Battle of Waterloo?", 1815, "", 1], ["In what year did Darwin publish On the Origin of Species?", 1859, "", 1], ["In what year did the Eiffel Tower open?", 1889, "", 1],
["In what year did the Wright brothers first fly?", 1903, "", 1], ["In what year did the Titanic sink?", 1912, "", 1], ["In what year was the first FIFA World Cup?", 1930, "", 1],
["In what year did people first walk on the Moon?", 1969, "", 1], ["In what year did the Berlin Wall fall?", 1989, "", 1], ["In what year did the first iPhone come out?", 2007, "", 1],
["In what year did the London Underground open?", 1863, "", 1], ["In what year was the Taj Mahal complex finished?", 1653, "", 1], ["In what year did the Black Death reach England?", 1348, "", 1],
["In what year did the Romans invade Britain under Claudius (AD)?", 43, "", 1], ["In what year did Queen Victoria come to the throne?", 1837, "", 1], ["In what year was the NHS founded?", 1948, "", 1],
["In what year did Tim Berners-Lee propose the World Wide Web?", 1989, "", 1]];
const estFmt = (v, y) => y ? String(Math.round(v)) : v >= 1e12 ? +(v / 1e12).toPrecision(3) + " trillion" : v >= 1e9 ? +(v / 1e9).toPrecision(3) + " billion" : v >= 1e6 ? +(v / 1e6).toPrecision(3) + " million" : (Math.round(v * 100) / 100).toLocaleString("en-GB");
const estParse = raw => { const s = (typeof pqNums === "function" ? pqNums(raw) : String(raw)).replace(/,/g, ""), m = s.match(/\d+(\.\d+)?/); return m ? parseFloat(m[0]) : null; };
const estErr = (q, g) => g == null ? Infinity : q.year ? Math.abs(g - q.val) : Math.abs(Math.log(Math.max(g, 1e-9) / q.val));
const estOff = (q, g) => { if (g == null) return "no guess"; if (q.year) { const d = Math.round(Math.abs(g - q.val)); return d === 0 ? "spot on" : `${d} year${d === 1 ? "" : "s"} off`; }
  const r = g / q.val; return Math.abs(r - 1) < .005 ? "spot on" : r > 1 ? `${r < 2 ? Math.round((r - 1) * 100) + "% over" : (Math.round(r * 10) / 10) + "x too high"}` : `${r > .5 ? Math.round((1 - r) * 100) + "% under" : (Math.round(10 / r) / 10) + "x too low"}`; };
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
function estQ(N) {
  const seen = new Set(ST().est || []); let pool = EST.map((e, k) => k).filter(k => !N.used.has("e" + k) && !seen.has(k)); if (!pool.length) pool = EST.map((e, k) => k).filter(k => !N.used.has("e" + k));
  const k = pick(pool), e = EST[k]; N.used.add("e" + k);
  return {kind: "est", k, cat: "Closest wins", d: 2, val: e[1], unit: e[2], year: !!e[3], answer: (e[3] ? "" : "") + estFmt(e[1], e[3]) + (e[2] ? " " + e[2] : ""), check: () => false,
    html: `<div class="pc-qt">${esc(e[0])}</div><div class="mut tiny">${e[3] ? "Give a year." : `Answer in ${esc(e[2])}. Words like "8.8 million" or "2k" are fine.`} Nobody knows it exactly: closest team takes 3, second closest 1.</div>`};
}
function estRival(R, q) {   // a rival's guess: sharper teams land closer
  if (q.year) return Math.max(1, Math.min(2026, Math.round(q.val + gauss() * (25 + 170 * (1 - R.acc)))));
  const g = q.val * Math.pow(10, gauss() * (.5 - .38 * R.acc)); return +g.toPrecision(g >= 100 ? 2 : 3);
}

/* ---------------------------------------------------------------- rivals */
function makeRivals(i) {
  const P = PUBS[i], base = .30 + .48 * (P.lv - 1) / 19;   // level 1 (the West End) ~ casual teams, level 20 (end of the lines) ~ sharp ones
  return P.rivals.map((name, k) => ({name, eq: randEq(), score: 0, round: 0, acc: clamp(base + (k - 1) * .06 + (P.lv >= 18 && k === 2 ? .05 : 0), .26, .9),
    str: shuffle(CATS).slice(0, 2).concat(k === 0 ? [P.theme] : []), joker: [0, 1, 2, 4, 4, 5][rnd(6)]}));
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
const STAR = n => [1, 2, 3].map(k => `<i class="pc-st ${k <= n ? "on" : ""}"></i>`).join("");
const pubState = i => { const r = rec(i); return r?.place === 1 ? "gold s" + (r.stars || 1) : r?.place === 2 ? "silver" : unlocked(i) ? "open" : "lock"; };
function hub() {
  stopTimer(); const st = ST();
  const won = PUBS.filter((p, i) => rec(i)?.place === 1).length, stars = PUBS.reduce((t, p, i) => t + starsOf(i), 0);
  const open = PUBS.map((p, i) => i).filter(i => unlocked(i) && (rec(i)?.place || 9) > 1).sort((a, b) => PUBS[a].lv - PUBS[b].lv);
  if (PC.sel == null || !PUBS[PC.sel]) PC.sel = open[0] ?? PM.start[0];
  const nodes = PUBS.map((p, i) => `<g class="pc-node ${pubState(i)}" data-i="${i}" style="transform:translate(${p.x}px,${p.y}px) scale(var(--k))"><circle class="hit" r="7"/><circle class="ring" r="3.6"/><circle class="in" r="1.9"/>${starsOf(i) ? `<g class="pst">${[0, 1, 2].map(k => `<circle cx="${(k - 1) * 2.6}" cy="5.8" r="1" class="${k < starsOf(i) ? "on" : ""}"/>`).join("")}</g>` : ""}<text y="-5.5">${esc(p.st.replace(/ \(.*\)/, "").replace(" International", ""))}</text></g>`).join("");
  const areaLbl = PM.areas.map((a, k) => `<text class="pc-alab" x="${a.x}" y="${a.y}" style="fill:${a.col}">${esc(a.name)}</text>`).join("");
  PC.root.innerHTML = `<div class="pc-hub wide"><button class="gback" data-do="openGames">&larr; Games</button>
    <div class="pc-hh"><div><div class="kick">The Quiz Crawl</div><h2 class="pxh">Conquer London, one pub at a time</h2>
      <p class="mut">A pub at every Underground station. Finish in the top two to open the pubs next door; win to conquer it, and win big for more stars.</p></div>
      <div class="pc-tots"><div class="pc-tot"><b>${won}</b><small>of ${PUBS.length} conquered</small></div><div class="pc-tot st"><b>${stars}</b><small>of ${PUBS.length * 3} stars</small></div></div></div>
    <div class="pc-mapwrap"><div class="pc-map big" id="pcMap"><svg id="pcSvg" viewBox="0 0 990 645" preserveAspectRatio="xMidYMid meet"><image href="pubmap.svg" x="0" y="0" width="990.34" height="644.61" class="pc-tube"/><rect class="pc-veil" x="-50" y="-50" width="1100" height="750"/><g class="pc-areas">${areaLbl}</g>${nodes}</svg>
        <div class="pc-zoom"><button data-z="1.4">+</button><button data-z="0.7">&minus;</button><button data-z="0">&#8962;</button></div>
        <div class="pc-key"><span><i class="k open"></i>Open</span><span><i class="k silver"></i>Through</span><span><i class="k gold"></i>Conquered</span><span><i class="k lock"></i>Locked</span></div></div>
      <div class="pc-side"><div id="pcSel"></div>
        <div class="pc-areal"><div class="kick">Areas</div>${PM.areas.map((a, k) => { const mem = PUBS.map((p, i) => i).filter(i => PUBS[i].area === k), w = mem.filter(i => rec(i)?.place === 1).length, sts = mem.reduce((t, i) => t + starsOf(i), 0), op = mem.some(i => unlocked(i));
          return `<button class="pc-area ${op ? "" : "lock"}" data-a="${k}"><i style="background:${a.col}"></i><div><b>${esc(a.name)}</b><span class="pc-abar"><em style="width:${(100 * sts / (3 * mem.length)).toFixed(1)}%;background:${a.col}"></em></span></div><small>${w}/${mem.length}<br><span class="mut">${sts}/${3 * mem.length} &#9733;</span></small></button>`; }).join("")}</div></div></div>
    <div class="pc-how"><b>Stars.</b> Win the night for 1 star, win by 5+ points for 2, and by 10+ without showing the choices for 3. Rivals get sharper the further you go from the West End.
      <b>Betting.</b> In four-question rounds you hold beer mats 1 to 4 and must use each one once, placed <i>before</i> the question appears. Pick a <b>Joker</b> round to double it. The Final is the only free bet.</div>
  </div>`;
  const svg = $("#pcSvg"), pts = PUBS.map(p => [p.x, p.y]);
  const fit = ids => { const xs = ids.map(i => PUBS[i].x), ys = ids.map(i => PUBS[i].y); let x0 = Math.min(...xs) - 30, y0 = Math.min(...ys) - 30, w = Math.max(...xs) - x0 + 30, h = Math.max(...ys) - y0 + 30;
    const r = 990 / 645; if (w / h < r) { const nw = h * r; x0 -= (nw - w) / 2; w = nw; } else { const nh = w / r; y0 -= (nh - h) / 2; h = nh; } return [x0, y0, w, h]; };
  PC.vb ||= fit(PUBS.map((p, i) => i).filter(i => PUBS[i].lv <= 2 || unlocked(i)));
  const setVB = () => { const [x, y, w, h] = PC.vb; svg.setAttribute("viewBox", `${x} ${y} ${w} ${h}`); svg.style.setProperty("--k", Math.max(.32, Math.min(1.25, w / 700)).toFixed(3)); svg.classList.toggle("near", w < 330); svg.classList.toggle("far", w > 560); };
  const zoom = (f, cx, cy) => { const [x, y, w, h] = PC.vb, nw = clamp(w / f, 90, 1100), nh = nw * h / w; cx ??= x + w / 2; cy ??= y + h / 2; PC.vb = [cx - (cx - x) * nw / w, cy - (cy - y) * nh / h, nw, nh]; setVB(); };
  setVB();
  const toSvg = e => { const r = svg.getBoundingClientRect(), [x, y, w, h] = PC.vb, s = Math.max(w / r.width, h / r.height), ox = (r.width - w / s) / 2, oy = (r.height - h / s) / 2; return [x + (e.clientX - r.left - ox) * s, y + (e.clientY - r.top - oy) * s, s]; };
  svg.addEventListener("wheel", e => { e.preventDefault(); const [cx, cy] = toSvg(e); zoom(e.deltaY < 0 ? 1.18 : 1 / 1.18, cx, cy); }, {passive: false});
  let drag = null;
  svg.addEventListener("pointerdown", e => { drag = {x: e.clientX, y: e.clientY, vb: [...PC.vb], s: toSvg(e)[2], moved: 0}; });
  window.addEventListener("pointermove", PC.pm = e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = 1; if (!drag.moved) return; PC.vb = [drag.vb[0] - dx * drag.s, drag.vb[1] - dy * drag.s, drag.vb[2], drag.vb[3]]; setVB(); });
  window.addEventListener("pointerup", PC.pu = e => { if (drag && !drag.moved) { const n = e.target.closest?.(".pc-node"); if (n) selPub(+n.dataset.i); } drag = null; }, {once: false});
  svg.addEventListener("dblclick", e => { const n = e.target.closest(".pc-node"); if (n && unlocked(+n.dataset.i)) pcPub(+n.dataset.i); });
  PC.root.querySelectorAll(".pc-zoom button").forEach(b => b.onclick = () => { const z = +b.dataset.z; if (z) zoom(z); else { PC.vb = fit(PUBS.map((p, i) => i)); setVB(); } });
  // an area opens a dropdown of its pubs (open / through / conquered / locked); clicking a pub selects it and flies there
  const areaList = k => { const mem = PUBS.map((p, i) => i).filter(i => PUBS[i].area === k).sort((a, b) => (unlocked(b) - unlocked(a)) || PUBS[a].lv - PUBS[b].lv);
    const nOpen = mem.filter(unlocked).length;
    return `<div class="pc-alist"><div class="pc-alh mut tiny">${nOpen} of ${mem.length} open${nOpen < mem.length ? " · finish top two next door to open the rest" : ""}</div>${mem.map(i => { const st = pubState(i).split(" ")[0], r = rec(i);
      return `<button class="pc-ali ${st} ${PC.sel === i ? "sel" : ""}" data-i="${i}"><i class="k ${st}"></i><span><b>${esc(PUBS[i].st.replace(/ \(.*\)/, ""))}</b><small>${esc(PUBS[i].name)}</small></span><em>${st === "lock" ? "Locked" : st === "open" ? "Open" : st === "silver" ? "Through" : STAR(r?.stars || 1)}</em></button>`; }).join("")}</div>`; };
  const bindArea = () => PC.root.querySelectorAll(".pc-area").forEach(b => b.onclick = () => { const k = +b.dataset.a; PC.vb = fit(PUBS.map((p, i) => i).filter(i => PUBS[i].area === k)); setVB(); sfx("click");
    const was = PC.openArea === k; PC.root.querySelectorAll(".pc-alist").forEach(x => x.remove()); PC.root.querySelectorAll(".pc-area.open").forEach(x => x.classList.remove("open"));
    PC.openArea = was ? null : k; if (was) return;
    b.classList.add("open"); b.insertAdjacentHTML("afterend", areaList(k));
    b.nextElementSibling.querySelectorAll(".pc-ali").forEach(x => x.onclick = () => { const i = +x.dataset.i, p = PUBS[i], [, , w, h] = PC.vb, nw = Math.min(w, 260), nh = nw * h / w;
      PC.vb = [p.x - nw / 2, p.y - nh / 2, nw, nh]; setVB(); selPub(i); b.nextElementSibling?.querySelectorAll(".pc-ali").forEach(y => y.classList.toggle("sel", y === x)); }); });
  bindArea();
  if (PC.openArea != null) { const b = PC.root.querySelector(`.pc-area[data-a="${PC.openArea}"]`); PC.openArea = null; b?.onclick(); }
  selPub(PC.sel, true);
}
function selPub(i, quiet) {
  PC.sel = i; const p = PUBS[i], r = rec(i), u = unlocked(i), a = PM.areas[p.area];
  PC.root.querySelectorAll(".pc-node.sel").forEach(n => n.classList.remove("sel")); PC.root.querySelector(`.pc-node[data-i="${i}"]`)?.classList.add("sel");
  if (!quiet) sfx("click");
  const nbOpen = p.nb.filter(j => !unlocked(j)).length;
  $("#pcSel").innerHTML = `<div class="pc-card2 ${u ? "" : "lock"}"><div class="pc-c2h"><small style="color:${a.col}">${esc(a.name)} · level ${p.lv}</small><b>${esc(p.name)}</b><span>${esc(p.st)}</span>
      <div class="pc-lines">${p.cols.map(c => `<i style="background:${c}"></i>`).join("")}</div></div>
    <div class="pc-c2r"><div><small>Theme</small><b>${esc(p.theme)}</b></div><div><small>Stars</small><b class="pc-stars">${STAR(r?.stars || 0)}</b></div><div><small>Best</small><b>${r ? `${ord(r.place)} · ${r.best}` : "-"}</b></div></div>
    <div class="pc-c2t"><small>Tonight's rivals</small>${p.rivals.map(n => `<span>${esc(n)}</span>`).join("")}</div>
    ${u ? `<button class="pxbtn big" data-do="pcPub" data-arg="${i}">${r?.place === 1 ? (r.stars < 3 ? "Go back for more stars" : "Play here again") : r ? "Try again" : "Quiz night here"} &rarr;</button>${nbOpen && !(r?.place <= 2) ? `<p class="mut tiny">Finish top two to open ${nbOpen} pub${nbOpen > 1 ? "s" : ""} next door.</p>` : ""}`
      : `<p class="mut tiny">Locked. Finish top two at a pub next door: ${p.nb.filter(j => unlocked(j)).map(j => esc(PUBS[j].st)).join(", ") || "work your way out from the West End"}.</p>`}</div>`;
}
const ord = n => n + (n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th");
function pcPub(i) {
  i = +i; sfx("click"); unbind(); const P = PUBS[i], R = makeRivals(i); ROUNDS = nightRounds(P);
  PC.N = {i, r: -1, joker: 4, rivals: R, me: 0, used: new Set(), log: [], eq: null, rounds: ROUNDS};
  PC.root.innerHTML = `<div class="pc-door"><button class="gback" data-do="pcHub">&larr; Map</button>
    <div class="pc-sign"><small>${esc(P.st)}</small><b>${esc(P.name)}</b><span>Quiz night · theme: ${esc(P.theme)}</span></div>
    <div class="pc-rivs">${R.map(r => `<div class="pc-riv">${figure(r.eq)}<b>${esc(r.name)}</b><small>Strong on ${esc(r.str.slice(0, 2).join(" & "))}</small></div>`).join("")}</div>
    <div class="pc-joker"><div class="kick">Play your Joker</div><p class="mut tiny">Pick the round you'll score double in.</p>
      <div class="pc-jk">${ROUNDS.slice(0, -1).map((r, k) => `<button class="${k === 4 ? "sel" : ""}" data-k="${k}"><b>${k + 1}. ${esc(r.name)}</b><small>${esc(r.blurb)}</small></button>`).join("")}</div></div>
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
  if (r.id !== "est") rivalsPlay(N, r, N.qs); else N.rivals.forEach(R => R.pend = 0);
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
    ${force ? "" : `<div class="pc-in"><input id="pcAns" autocomplete="off" spellcheck="false" ${q.kind === "est" ? `inputmode="decimal" placeholder="${q.year ? "Your year..." : "Your best guess..."}"` : `placeholder="Write it on the answer sheet..."`}><button class="pxbtn" id="pcGo">${q.kind === "est" ? "Lock in the guess" : "Hand it in"}</button></div>`}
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
  const N = PC.N, r = ROUNDS[N.r], q = N.qs[N.q]; if (!q || q.done) return;
  if (q.kind === "est") return estAnswer(raw);
  q.done = 1; stopTimer();
  const how = !raw ? "" : picked && String(raw) === String(q.answer) ? "exact" : q.it && typeof pqJudge === "function" ? pqJudge(q.it, raw) : q.check(raw) ? "exact" : "";
  const ok = !!how; q.raw = raw; q.picked = picked;
  if (q.it && typeof pqCrawl === "function") pqCrawl(q.it, ok);   // misses go to Pub Quiz > Reviews
  let pts = 0;
  if (r.id === "fin") { pts = ok ? N.wager : -N.wager; N.finPts = pts; }
  else if (ok) { pts = r.mats ? q.mat : 1; if (q.half && !q.mco && r.mats) pts = Math.floor(pts / 2); if (q.half && !q.mco) N.half = 1; if (q.half && r.id === "fast") pts = 0; }
  if (r.id !== "fin" && N.r === N.joker) pts *= 2;
  N.me = Math.max(0, N.me + pts); N.myRound += Math.max(0, pts); if (ok) N.right++;
  N.log.push({q: q.it?.q || q.answer, a: q.answer, ok});
  if (q.it) { const st = ST(); st.seen.push(q.it.k); if (st.seen.length > 2500) st.seen.splice(0, st.seen.length - 2500); }
  const box = $("#pcRes");
  $("#pcPlay").querySelectorAll(".pc-chs button").forEach(b => { b.disabled = true; b.classList.toggle("right", b.dataset.v === String(q.answer)); b.classList.toggle("wrong", b.dataset.v === String(raw) && !ok); });
  if ($("#pcAns")) $("#pcAns").disabled = true;
  $("#pcPlay .pc-act")?.remove(); $("#pcGo")?.remove();
  q.pts = pts;
  box.innerHTML = `<div class="${ok ? "ok" : "no"}">${ok ? (how === "close" ? "Close enough, we'll accept that!" : "Correct!") : raw ? "Not quite." : "Passed."} <span>The answer: <b>${esc(q.answer)}</b></span>${(q.it?.alts || []).length ? `<small>Also accepted: ${q.it.alts.slice(0, 4).map(esc).join(" · ")}</small>` : ""}${q.fact ? `<small>${esc(q.fact)}</small>` : ""}${!ok && raw ? `<small>You wrote: ${esc(raw)}${q.it ? " · saved to your Pub Quiz reviews" : ""}</small>` : !ok && q.it ? `<small>Saved to your Pub Quiz reviews.</small>` : ""}${!ok && raw && !picked ? `<button class="tnav pc-iwr" id="pcIWR">I was right</button>` : ""}</div>
    <div class="pc-pts ${pts > 0 ? "up" : pts < 0 ? "down" : ""}">${pts > 0 ? "+" + pts : pts < 0 ? pts : "0"}</div><button class="pxbtn" id="pcNext">${N.q + 1 >= N.qs.length ? (r.id === "fin" ? "Final scores" : "Scores on the doors") : "Next question"} &rarr;</button>`;
  sfx(ok ? "ok" : "bad"); if (ok && pts > 0) floatTxt(box, "+" + pts, "good"); else if (!ok) shake($("#pcPlay .pc-card"));
  tables();
  const go = () => { document.removeEventListener("keydown", kn); N.q++; askNext(); };
  const kn = e => { if (e.key === "Enter" && !e.target.closest?.("input")) { e.preventDefault(); go(); } };
  setTimeout(() => document.addEventListener("keydown", kn), 250);
  $("#pcNext").onclick = go; $("#pcNext").focus();
  $("#pcIWR") && ($("#pcIWR").onclick = () => iWasRight(q));
}
function iWasRight(q) {   // flip a wrong verdict: score it as right, take it back out of reviews, accept that answer from now on
  const N = PC.N, r = ROUNDS[N.r]; if (!q || q.ok2) return; q.ok2 = 1;
  let pts = r.id === "fin" ? N.wager : r.mats ? q.mat : 1; if (q.half && !q.mco && r.mats) pts = Math.floor(pts / 2); if (q.half && r.id === "fast") pts = 0;
  if (r.id !== "fin" && N.r === N.joker) pts *= 2;
  const was = q.pts || 0; N.me = Math.max(0, N.me - was + pts); N.myRound += Math.max(0, pts) - Math.max(0, was); N.right++; if (r.id === "fin") N.finPts = pts;
  const lg = N.log[N.log.length - 1]; if (lg) lg.ok = true;
  if (q.it && typeof pqCrawlUndo === "function") pqCrawlUndo(q.it, q.raw);
  q.pts = pts; sfx("ok");
  const box = $("#pcRes"); box.querySelector("div").className = "ok"; box.querySelector("div").innerHTML = `Fair enough, that counts! <span>The answer: <b>${esc(q.answer)}</b></span><small>We'll accept "${esc(q.raw)}" for this question from now on.</small>`;
  const pe = box.querySelector(".pc-pts"); if (pe) { pe.className = "pc-pts up"; pe.textContent = "+" + pts; }
  tables();
}
function estAnswer(raw) {   // reveal everyone's guesses on a number line; closest 3, second 1 (ties share), spot on +1
  const N = PC.N, r = ROUNDS[N.r], q = N.qs[N.q]; q.done = 1; stopTimer();
  const mine = raw ? estParse(raw) : null;
  const teams = [{name: "You", you: 1, g: mine}, ...N.rivals.map(R => ({name: R.name, R, g: estRival(R, q)}))];
  teams.forEach(t => t.e = estErr(q, t.g));
  const errs = [...new Set(teams.map(t => t.e).filter(e => e < Infinity))].sort((a, b) => a - b);
  teams.forEach(t => { t.pts = t.e === errs[0] ? 3 : t.e === errs[1] ? 1 : 0; if (t.pts && (q.year ? t.e === 0 : t.e < .01)) t.pts++; });
  const dbl = N.r === N.joker ? 2 : 1;
  teams.forEach(t => { if (t.R) t.R.pend = (t.R.pend || 0) + t.pts * (t.R.joker === N.r ? 2 : 1); });
  const me = teams[0], pts = me.pts * dbl; N.me += pts; N.myRound += pts; if (me.pts >= 3) N.right++;
  N.log.push({q: EST[q.k][0], a: q.answer, ok: me.pts >= 3});
  const st = ST(); (st.est ||= []).push(q.k); if (st.est.length > 60) st.est.splice(0, st.est.length - 60);
  // number line: log scale (or years), the true answer marked
  const xs = teams.filter(t => t.g != null).map(t => t.g).concat([q.val]), tf = v => q.year ? v : Math.log10(Math.max(v, 1e-9));
  let lo = Math.min(...xs.map(tf)), hi = Math.max(...xs.map(tf)); const pad = (hi - lo) * .12 || (q.year ? 10 : .3); lo -= pad; hi += pad;
  const X = v => (100 * (tf(v) - lo) / (hi - lo)).toFixed(2);
  const sorted = [...teams].sort((a, b) => a.e - b.e);
  const box = $("#pcRes");
  $("#pcAns") && ($("#pcAns").disabled = true); $("#pcPlay .pc-act")?.remove(); $("#pcGo")?.remove();
  box.innerHTML = `<div class="${me.pts >= 3 ? "ok" : me.pts ? "ok" : "no"}">${me.g == null ? "No guess." : me.pts >= 3 ? (me.pts === 4 ? "Spot on! Closest by a mile." : "Closest team!") : me.pts ? "Second closest." : "Not the closest this time."} <span>The answer: <b>${esc(q.answer)}</b></span></div>
    <div class="pc-pts ${pts > 0 ? "up" : ""}">${pts > 0 ? "+" + pts : "0"}</div>
    <div class="pc-est"><div class="pc-eline"><i class="truth" style="left:${X(q.val)}%"><b>${esc(estFmt(q.val, q.year))}</b></i>${sorted.filter(t => t.g != null).map(t => `<i class="g ${t.you ? "you" : ""}" style="left:${X(t.g)}%" title="${esc(t.name)}"></i>`).join("")}</div>
      ${sorted.map((t, k) => `<div class="pc-erow ${t.you ? "you" : ""}"><span>${t.e === Infinity ? "–" : k + 1}</span><b>${esc(t.name)}</b><em>${t.g == null ? "–" : esc(estFmt(t.g, q.year))}</em><small>${esc(estOff(q, t.g))}</small><strong>${t.pts ? "+" + t.pts * (t.you ? dbl : (t.R?.joker === N.r ? 2 : 1)) : ""}</strong></div>`).join("")}</div>
    <button class="pxbtn" id="pcNext">${N.q + 1 >= N.qs.length ? "Scores on the doors" : "Next question"} &rarr;</button>`;
  sfx(me.pts >= 3 ? "ok" : me.pts ? "coin" : "bad"); if (pts > 0) floatTxt(box, "+" + pts, "good");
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
  const place = all.findIndex(t => t.you) + 1, prev = st.p2[N.i], margin = place === 1 ? N.me - all[1].score : 0;
  const stars = place === 1 ? 1 + (margin >= 5 ? 1 : 0) + (margin >= 10 && !N.half ? 1 : 0) : 0, before = prev?.stars || 0, wasOpen = new Set(PUBS.map((p, i) => i).filter(unlocked));
  st.p2[N.i] = {best: Math.max(prev?.best || 0, N.me), place: Math.min(prev?.place || 9, place), n: (prev?.n || 0) + 1, stars: Math.max(before, stars)};
  const opened = PUBS.map((p, i) => i).filter(i => unlocked(i) && !wasOpen.has(i));
  st.nights = (st.nights || 0) + 1; if (place === 1) st.wins = (st.wins || 0) + 1;
  const au = gEarn("pc", Math.round([0, 30, 15, 6, 3][place] * (1 + P.lv / 20)) + Math.floor(N.me / 4) + 10 * Math.max(0, stars - before)); gSave();
  tables(true); board(place === 1 ? "Champions!" : place === 2 ? "Runners-up" : "Better luck next time", P.name); sfx(place <= 2 ? "fanfare" : "thud");
  const nxt = (opened.length ? opened : P.nb.filter(j => unlocked(j) && (rec(j)?.place || 9) > 1)).slice(0, 3);
  $("#pcPlay").innerHTML = `<div class="pc-end ${place === 1 ? "win" : ""}"><div class="kick">${place === 1 ? "You won the night" : `You finished ${ord(place)}`}</div>
    <h2 class="pxh">${place === 1 ? `${esc(P.name)} is yours` : place === 2 ? "Through: the pubs next door are open" : "The Tube can wait"}</h2>
    ${place === 1 ? `<div class="pc-bigstars">${STAR(stars)}</div><p class="mut tiny">${stars === 3 ? "Three stars!" : stars === 2 ? `Won by ${margin}. Win by 10+ without the choices for 3 stars.` : `Won by ${margin}. Win by 5+ for 2 stars, 10+ without the choices for 3.`}${stars > before && before ? " New best!" : ""}</p>` : ""}
    <div class="pc-podium">${all.map((t, k) => `<div class="${t.you ? "you" : ""}"><span>${ord(k + 1)}</span><b>${esc(t.name)}</b><em>${t.score}</em>${t.round != null && !t.you ? `<small>final ${t.round >= 0 ? "+" : ""}${t.round}</small>` : ""}</div>`).join("")}</div>
    <div class="pc-earn">${auTag("+" + au)} <span class="mut">Aurei tonight</span></div>
    ${opened.length ? `<p class="pc-opened">${opened.length} new pub${opened.length > 1 ? "s" : ""} open: ${opened.map(j => esc(PUBS[j].st)).join(", ")}</p>` : ""}
    <div class="pc-acts">${nxt.map((j, k) => `<button class="${k ? "tnav" : "pxbtn big"}" data-do="pcPub" data-arg="${j}" title="${esc(PUBS[j].name)}">${k ? "" : "Next: "}${esc(PUBS[j].st.replace(/ \(.*\)/, "").replace(" International", ""))} &rarr;</button>`).join("")}${place > 1 || stars < 3 ? `<button class="tnav" data-do="pcPub" data-arg="${N.i}">Another night here</button>` : ""}<button class="tnav" data-do="pcHub">Crawl map</button></div></div>`;
  if (place === 1) burst($("#pcPlay .pc-end"), 70);
}
function unbind() { if (PC.pm) window.removeEventListener("pointermove", PC.pm); if (PC.pu) window.removeEventListener("pointerup", PC.pu); PC.pm = PC.pu = null; }
function pcQuit() { stopTimer(); PC.N = null; unbind(); hub(); }
function pcHub() { stopTimer(); PC.N = null; unbind(); hub(); }
async function start(root) {
  PC.root = root; root.innerHTML = `<div class="gload"><i></i><span>Finding a table...</span></div>`;
  try { await loadAll(); } catch { root.innerHTML = `<div class="gload"><span>Couldn't load the questions.</span><button class="tnav" data-do="openGames">Back</button></div>`; return; }
  hub();
}
Object.assign(ACT, {pcPub, pcStart, pcQuit, pcHub, pcSel: i => selPub(+i), pcDebug: () => PC});
K.register("pc", {start, stop: () => { stopTimer(); PC.N = null; unbind(); }});
})();
