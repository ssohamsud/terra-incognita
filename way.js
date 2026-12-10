/* ================================================================== WAYFINDER
   Get from A to B in the fewest steps, naming neighbours. Three maps: Countries (land borders), World subdivisions
   (inside one country or across a world region) and the Tube (stations next to each other on any line).
   Every guess is coloured by how far it strays from a shortest route (green = on one, yellow = 1 step off, orange = 2, red = far),
   and lights up on the map. When your guesses join A to B, your explorer walks the route.
   Graphs: game/way.json from jarvis/geo/games/build_way.py. "Studied only" picks routes whose shortest path runs entirely
   through places you've seen in the decks (Flags/Capitals/Currencies/Populations for countries, the World deck, the Tube deck).
   Stats in SH.gm.way {done, perfect, daily:{<mode>: date}}; Aurei via GAMEKIT.gEarn("way"). */
(function () {
"use strict";
const K = window.GAMEKIT, {sfx, gEarn, gStat, gSave, rnd, pick, shuffle, wait, auTag, burst, floatTxt, shake, okAns, today} = K;
const W = {mode: localStorage.getItem("terra-way-mode") || "countries", studied: localStorage.getItem("terra-way-studied") === "1", scope: localStorage.getItem("terra-way-scope2") || "any", len: localStorage.getItem("terra-way-len") || "any",
  data: null, svg: {}, json: {}, P: null, root: null, vb: null};
const MODES = {countries: {name: "Countries", svg: "flights.svg", min: 3, len: {short: [3, 5], medium: [6, 9], long: [10, 15], any: [3, 15]}},
  world: {name: "Subdivisions", svg: "world.svg", min: 4, len: {short: [4, 7], medium: [8, 12], long: [13, 20], any: [4, 20]}},
  tube: {name: "Tube", svg: "tube.svg", min: 4, len: {short: [4, 8], medium: [9, 14], long: [15, 22], any: [4, 22]}}};
const LENS = [["any", "Any length"], ["short", "Short"], ["medium", "Medium"], ["long", "Long"]];
const BD_BONUS = 5, AU_TXT = "Aurei bonus";
const QUAL = ["On a shortest route", "One step off", "Two steps off", "Way off"];

/* ---------------------------------------------------------------- seeded rng (daily routes) */
function seeded(str) { let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
  return () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; }

/* ---------------------------------------------------------------- data */
async function getJSON(f) { if (!W.json[f]) W.json[f] = await (await fetch(f + "?v=" + (window.GAMES_V || 1))).json(); return W.json[f]; }
async function getSVG(f) { if (!W.svg[f]) W.svg[f] = (await (await fetch(f)).text()).replace(/^[\s\S]*?(<svg)/, "$1").replace(/\sid="[^"]*"/, ""); return W.svg[f]; }
function seenIds(g) { let c = {}; try { c = deckCards(g); } catch {} return new Set(Object.keys(c)); }
async function graph(mode) {
  const way = await getJSON("way.json");
  if (mode === "countries") {
    const C = way.countries, gr = {mode, n: C.nodes.length, name: i => C.nodes[i].n, ti: i => C.nodes[i].ti, adj: i => C.adj[i], xy: i => C.nodes[i].xy, box: i => C.nodes[i].b};
    // studied = seen in any country deck
    const bp = await getJSON("bp.json").catch(() => ({countries: []}));
    const ids = new Set([...seenIds("flag"), ...seenIds("cap"), ...seenIds("cur"), ...seenIds("pop")]);
    const codes = new Set(bp.countries.filter(r => r.ids.some(id => ids.has(id))).map(r => r.code));
    for (const id of ids) if (id.startsWith("f-")) codes.add(id.slice(2));
    gr.seen = new Set(C.nodes.map((n, i) => codes.has(n.code) ? i : -1).filter(i => i >= 0));
    gr.code = i => C.nodes[i].code;
    return gr;
  }
  if (mode === "world") {
    const G2 = (typeof G !== "undefined" && G && typeof GAME !== "undefined" && GAME === "world") ? G : await getJSON("game.json");
    const A = G2.answers, adj = way.world.adj, xy = way.world.xy;
    const ids = seenIds("world");
    return {mode, n: A.length, G: G2, name: i => A[i].n, ti: i => A[i].ti, adj: i => adj[i] || [], xy: i => xy[i] || [(A[i].b[0] + A[i].b[2]) / 2, (A[i].b[1] + A[i].b[3]) / 2], box: i => A[i].b,
      country: i => A[i].c, seen: new Set(A.map((a, i) => ids.has(a.id) ? i : -1).filter(i => i >= 0))};
  }
  const T = await getJSON("tube.json"), A = T.answers, adj = way.tube.adj, ids = seenIds("tube");
  return {mode, n: A.length, T, name: i => A[i].n, ti: i => A[i].ti, adj: i => Object.keys(adj[i] || {}).map(Number), lines: (i, j) => (adj[i] || {})[j] || [],
    xy: i => [(A[i].b[0] + A[i].b[2]) / 2, (A[i].b[1] + A[i].b[3]) / 2], box: i => A[i].b, seen: new Set(A.map((a, i) => ids.has(a.id) ? i : -1).filter(i => i >= 0))};
}
function bfs(gr, src, allowed) {
  const d = new Map([[src, 0]]), par = new Map(), q = [src];
  for (let h = 0; h < q.length; h++) { const u = q[h]; for (const v of gr.adj(u)) if (!d.has(v) && (!allowed || allowed.has(v))) { d.set(v, d.get(u) + 1); par.set(v, u); q.push(v); } }
  return {d, par};
}
const pathTo = (par, s, t) => { const p = [t]; while (p[0] !== s) { const u = par.get(p[0]); if (u == null) return null; p.unshift(u); } return p; };

/* ---------------------------------------------------------------- scopes (subdivisions: one country, or a world region) */
function scopes(gr) {
  if (gr.mode !== "world") return null;
  const G2 = gr.G, out = [];
  G2.countries.forEach((c, i) => { if (c.a.length >= 8) out.push({k: "c" + i, name: c.name, a: c.a, view: c.view}); });
  (G2.regs || []).forEach((r, i) => out.push({k: "r" + i, name: r.name + " (cross-border)", a: r.a, view: r.view, reg: true}));
  return out;
}
function genPuzzle(gr, rng = Math.random) {
  const M = MODES[gr.mode], rp = a => a[Math.floor(rng() * a.length)];
  for (let attempt = 0; attempt < 60; attempt++) {
    let S, view = null, scope = null;
    if (gr.mode === "world") {
      const sc = scopes(gr), want = W.scope !== "rand" && W.scope !== "any" && sc.find(s => s.k === W.scope);
      if (W.scope === "any" || (!want && W.scope !== "rand")) { S = new Set([...Array(gr.n).keys()].filter(i => gr.adj(i).length)); }
      else {
      let cand = want ? [want] : sc.filter(s => !s.reg);
      if (W.studied && !want) cand = cand.filter(s => s.a.filter(i => gr.seen.has(i)).length >= 6);
      if (!cand.length) return {err: W.studied ? "You need at least 6 studied subdivisions in one country for a route. Study a few more in the World deck, or switch off 'Studied only'." : "No routes here."};
      scope = rp(cand); S = new Set(scope.a); view = scope.view; }
    } else S = new Set([...Array(gr.n).keys()].filter(i => gr.adj(i).length));
    const S2 = W.studied ? new Set([...S].filter(i => gr.seen.has(i))) : S;
    if (S2.size < 5) { if (gr.mode !== "world" || (W.scope !== "rand" && W.scope !== "any")) return {err: `Not enough studied ${gr.mode === "tube" ? "stations" : "places"} yet (${S2.size}). Study some in the deck, or switch off 'Studied only'.`}; continue; }
    const s = rp([...S2].filter(i => gr.adj(i).some(j => S2.has(j))));
    if (s == null) continue;
    const inS2 = bfs(gr, s, S2), full = bfs(gr, s, S);
    // every reachable target at least M.min away (whole path inside the studied set when that's on); across borders, start and end in different countries
    const cross = gr.mode === "world" && !scope;
    const ts = [...inS2.d.keys()].filter(t => { const k = full.d.get(t); return k >= M.min && inS2.d.get(t) === k && (!cross || gr.country(t) !== gr.country(s)); });
    if (!ts.length) continue;
    // pick the LENGTH first (evenly over the chosen range), then a target at that length, so long routes are as likely as short ones
    const [lo, hi] = M.len[W.len] || M.len.any, byD = new Map();
    for (const t of ts) { const k = full.d.get(t); if (!byD.has(k)) byD.set(k, []); byD.get(k).push(t); }
    let ks = [...byD.keys()].filter(k => k >= lo && k <= hi);
    if (!ks.length) { if (attempt < 40) continue; ks = [[...byD.keys()].sort((a, b) => Math.abs(a - lo) - Math.abs(b - lo))[0]]; }
    const t = rp(byD.get(rp(ks))), d = full.d.get(t), back = bfs(gr, t, S);
    return {gr, s, t, d, S, scope, view, dS: full.d, dT: back.d, par: d - 1, budget: d - 1 + Math.max(3, Math.ceil((d - 1) * .8)), guesses: [], hints: 0, done: false, opt: pathTo(full.par, s, t), borders: gr.mode === "tube"};
  }
  return {err: "Couldn't find a route this time. Try again."};
}

/* ---------------------------------------------------------------- screen */
function wyStart(root) { W.root = root; render0(); }
async function render0() {
  W.root.innerHTML = `<div class="wy"><aside class="wy-side" id="wySide"></aside><div class="wy-map" id="wyMap"><div class="gload"><i></i><span>Unrolling the map...</span></div></div></div>`;
  try { await newRoute(); } catch (e) { $("#wyMap").innerHTML = `<div class="gload"><span>Couldn't load the map (${esc(e.message || e)}).</span><button class="tnav" data-do="openGames">Back</button></div>`; }
}
async function newRoute(daily) {
  const gr = await graph(W.mode), svgT = await getSVG(MODES[W.mode].svg);
  const P = daily ? genPuzzle(gr, seeded(`way:${W.mode}:${today()}`)) : genPuzzle(gr);
  if (daily && !P.err) P.daily = true;
  W.P = P; W.gr = gr;
  side();
  if (P.err) { $("#wyMap").innerHTML = `<div class="gload"><span>${esc(P.err)}</span></div>`; return; }
  $("#wyMap").innerHTML = svgT + `<div class="wy-legend">${QUAL.map((q, i) => `<span><i class="q${i}"></i>${q}</span>`).join("")}</div><div class="wy-zoom"><button data-do="wyZoom" data-arg="1.4">+</button><button data-do="wyZoom" data-arg="0.7">&minus;</button><button data-do="wyZoom" data-arg="0">&#8982;</button></div>`;
  const svg = $("#wyMap > svg"); svg.id = "wysvg"; svg.setAttribute("class", "wy-svg wy-" + W.mode); svg.removeAttribute("width"); svg.removeAttribute("height");
  W.full = svg.getAttribute("viewBox").split(/[\s,]+/).map(Number);
  const ns = "http://www.w3.org/2000/svg", lay = document.createElementNS(ns, "g"); lay.id = "wyLay"; svg.appendChild(lay);
  if (P.scope) svg.classList.add("scoped");
  svg.classList.toggle("nobd", !P.borders);   // BORDERLESS by default (Soham, 10 Dec): outlines appear only as places light up, or via the Show borders hint
  for (const i of (P.scope ? P.S : [])) els(i).forEach(e => e.classList.add("wy-in"));
  paintAll(); fitView(true); panZoom(svg);
  $("#wyIn")?.focus();
}
function els(i) {
  const svg = $("#wysvg"); if (!svg) return [];
  if (W.mode === "countries") return [...svg.querySelectorAll(`[data-iso="${W.gr.code(i)}"]`)];
  if (W.mode === "tube") return [...svg.querySelectorAll(`[data-a="${i}"],text.lbl[data-l="${i}"]`)];
  return [...svg.querySelectorAll(`[data-a="${i}"]`)];
}
function qual(P, v) { const a = P.dS.get(v), b = P.dT.get(v); if (a == null || b == null) return 3; return Math.min(3, a + b - P.d); }
function paintAll() {
  const P = W.P; if (!P || P.err) return;
  const set = (i, c) => els(i).forEach(e => e.classList.add(c));
  set(P.s, "wy-s"); set(P.t, "wy-t");
  for (const g of P.guesses) set(g.i, "wy-g" + g.q);
  labels();
}
function labels() {
  const P = W.P, lay = $("#wyLay"); if (!lay) return;
  const ns = "http://www.w3.org/2000/svg", k = viewK();
  const show = [[P.s, "s"], [P.t, "t"], ...P.guesses.map(g => [g.i, "g" + g.q]), ...(P.reveal || []).filter(i => i !== P.s && i !== P.t && !P.guesses.some(g => g.i === i)).map(i => [i, "r"])];
  if (W.mode === "tube") { $("#wysvg").querySelectorAll("text.lbl.on").forEach(e => e.classList.remove("on")); for (const [i] of show) $("#wysvg").querySelector(`text.lbl[data-l="${i}"]`)?.classList.add("on"); }
  let h = "";
  if (W.mode !== "tube") for (const [i, c] of show) { const [x, y] = W.gr.xy(i); h += `<g class="wy-lab ${c}" transform="translate(${x} ${(y + 13 * k).toFixed(2)})"><text font-size="${(11 * k).toFixed(2)}" stroke-width="${(3 * k).toFixed(2)}">${esc(W.gr.name(i))}</text></g>`; }
  else for (const [i, c] of [[P.s, "s"], [P.t, "t"]]) { const [x, y] = W.gr.xy(i); h += `<circle class="wy-pin ${c}" cx="${x}" cy="${y}" r="${(9 * k).toFixed(2)}"/>`; }
  // the route line (once found / revealed) and the explorer
  if (P.route) h += `<polyline class="wy-line" points="${P.route.map(i => W.gr.xy(i).join(",")).join(" ")}" stroke-width="${(4 * k).toFixed(2)}" style="--len:${P.route.length * 400}"/>`;
  h += `<g id="wyMe"></g>`;
  lay.innerHTML = h; me();
}
function viewK() { const vb = W.vb || W.full; return vb[2] / 900; }
function me(at) {
  const P = W.P, g = $("#wyMe"); if (!g || !P) return;
  const reach = bfs(W.gr, P.s, new Set([P.s, P.t, ...P.guesses.map(x => x.i)]));
  let best = P.s; for (const v of reach.d.keys()) if ((P.dT.get(v) ?? 99) < (P.dT.get(best) ?? 99)) best = v;
  const [x, y] = at || W.gr.xy(best), k = viewK(), w = 22 * k, h = 33 * k;
  let eq; try { eq = buddyEq(); } catch { eq = DEF_EQ; }
  g.innerHTML = avatarSVG(eq, false, "avs").replace("<svg ", `<svg x="${(x - w / 2).toFixed(2)}" y="${(y - h * .92).toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" `);
  g.setAttribute("class", "wy-me");
}
function bboxOf(list) { let b = [1e9, 1e9, -1e9, -1e9]; for (const i of list) { const q = W.gr.box(i); b = [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[2]), Math.max(b[3], q[3])]; } return b; }
function keepInView(i) {   // keep the zoom; only slide the map if the place you just named is off screen
  const vb = W.vb, P = W.P; if (i == null || !vb || !P) return; const b = W.gr.box(i), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, m = .08;
  if (cx >= vb[0] + vb[2] * m && cx <= vb[0] + vb[2] * (1 - m) && cy >= vb[1] + vb[3] * m && cy <= vb[1] + vb[3] * (1 - m)) return;
  setVB([cx - vb[2] / 2, cy - vb[3] / 2, vb[2], vb[3]], 350);
}
function fitView(first) {
  const P = W.P; if (!P || P.err) return;
  let vb;
  if (P.view) vb = [...P.view];
  else { const b = bboxOf([...(P.opt || [P.s, P.t]), ...P.guesses.map(g => g.i)]), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, mw = W.mode === "tube" ? 160 : 60;
    let w = Math.max(mw, (b[2] - b[0]) * 1.5), h = Math.max(mw * .66, (b[3] - b[1]) * 1.5); const ar = 1.45; if (w / h < ar) w = h * ar; else h = w / ar; vb = [cx - w / 2, cy - h / 2, w, h]; }
  setVB(vb, first ? 0 : 500);
}
function setVB(vb, ms = 0) {
  const svg = $("#wysvg"); if (!svg) return; const from = W.vb || vb, t0 = performance.now();
  cancelAnimationFrame(W.vbRaf);
  const step = now => { const p = ms ? Math.min(1, (now - t0) / ms) : 1, e = 1 - (1 - p) ** 3, cur = from.map((v, i) => v + (vb[i] - v) * e);
    svg.setAttribute("viewBox", cur.map(v => v.toFixed(2)).join(" ")); W.vb = cur; if (p < 1) W.vbRaf = requestAnimationFrame(step); else labels(); };
  W.vbRaf = requestAnimationFrame(step);
}
function wyZoom(f) { f = +f; if (!f) return fitView(); const vb = W.vb; if (!vb) return; const cx = vb[0] + vb[2] / 2, cy = vb[1] + vb[3] / 2, w = vb[2] / f, h = vb[3] / f; setVB([cx - w / 2, cy - h / 2, w, h], 250); }
function panZoom(svg) {
  let drag = null;
  svg.addEventListener("wheel", e => { e.preventDefault(); const vb = W.vb, r = svg.getBoundingClientRect(), f = e.deltaY < 0 ? 1 / 1.18 : 1.18;
    const mx = vb[0] + (e.clientX - r.left) / r.width * vb[2], my = vb[1] + (e.clientY - r.top) / r.height * vb[3];
    const nv = [mx - (mx - vb[0]) * f, my - (my - vb[1]) * f, vb[2] * f, vb[3] * f]; svg.setAttribute("viewBox", nv.join(" ")); W.vb = nv; clearTimeout(W.lt); W.lt = setTimeout(labels, 120); }, {passive: false});
  svg.addEventListener("pointerdown", e => { drag = {x: e.clientX, y: e.clientY, vb: [...W.vb]}; svg.setPointerCapture(e.pointerId); svg.classList.add("drag"); });
  svg.addEventListener("pointermove", e => { if (!drag) return; const r = svg.getBoundingClientRect(), dx = (e.clientX - drag.x) / r.width * drag.vb[2], dy = (e.clientY - drag.y) / r.height * drag.vb[3];
    const nv = [drag.vb[0] - dx, drag.vb[1] - dy, drag.vb[2], drag.vb[3]]; svg.setAttribute("viewBox", nv.join(" ")); W.vb = nv; });
  svg.addEventListener("pointerup", () => { drag = null; svg.classList.remove("drag"); });
}

/* ---------------------------------------------------------------- side panel */
function side() {
  const P = W.P, st = gStat("way"), M = MODES[W.mode], dailyDone = (st.daily || {})[W.mode] === today();
  const sc = W.gr && W.mode === "world" ? scopes(W.gr) : null;
  const ok = P && !P.err;
  $("#wySide").innerHTML = `<button class="gback" data-do="openGames">&larr; Games</button>
    <div class="wy-title"><div class="kick">Wayfinder</div><h2 class="pxh">Find the way</h2></div>
    <div class="wy-modes">${Object.entries(MODES).map(([k, m]) => `<button class="${k === W.mode ? "on" : ""}" data-do="wyMode" data-arg="${k}">${m.name}</button>`).join("")}</div>
    ${sc ? `<select class="wy-scope" id="wyScope"><option value="any" ${W.scope === "any" ? "selected" : ""}>Anywhere (across countries)</option><option value="rand" ${W.scope === "rand" ? "selected" : ""}>A random country</option><optgroup label="Across borders">${sc.filter(s => s.reg).map(s => `<option value="${s.k}" ${W.scope === s.k ? "selected" : ""}>${esc(s.name.replace(" (cross-border)", ""))}</option>`).join("")}</optgroup><optgroup label="One country">${sc.filter(s => !s.reg).sort((a, b) => a.name.localeCompare(b.name)).map(s => `<option value="${s.k}" ${W.scope === s.k ? "selected" : ""}>${esc(s.name)} (${s.a.length})</option>`).join("")}</optgroup></select>` : ""}
    <div class="wy-modes wy-lens">${LENS.map(([k, n]) => `<button class="${k === W.len ? "on" : ""}" data-do="wyLen" data-arg="${k}" title="${M.len[k][0]}-${M.len[k][1]} steps">${n}</button>`).join("")}</div>
    <label class="wy-tog"><input type="checkbox" id="wyStud" ${W.studied ? "checked" : ""}><span>Studied only <small>(${W.gr ? W.gr.seen.size : 0} ${W.mode === "tube" ? "stations" : W.mode === "world" ? "subdivisions" : "countries"} seen)</small></span></label>
    ${ok ? `<div class="wy-route">${P.daily ? `<div class="wy-daily">Today's route</div>` : ""}
      <div class="wy-ends"><div class="wy-end s"><small>From</small><b>${esc(W.gr.name(P.s))}</b></div><i class="wy-arrow"></i><div class="wy-end t"><small>To</small><b>${esc(W.gr.name(P.t))}</b></div></div>
      ${P.scope ? `<div class="mut tiny">${esc(P.scope.name)}</div>` : W.mode === "world" && P.opt ? `<div class="mut tiny">Anywhere &middot; the shortest route crosses ${new Set(P.opt.map(i => W.gr.country(i))).size} countries</div>` : ""}
      ${W.mode !== "tube" ? `<div class="wy-bdtag ${P.borders ? "off" : ""}">${P.borders ? "Borders shown" : `Borderless &middot; +${BD_BONUS} ${AU_TXT}`}</div>` : ""}
      <div class="wy-par"><span>Par <b>${P.par}</b></span><span>Guesses <b id="wyUsed">${P.guesses.length}</b> / ${P.budget}</span></div>
      <div class="wy-bar"><i style="width:${Math.min(100, P.guesses.length / P.budget * 100)}%"></i></div></div>
      <form class="wy-form" id="wyForm" autocomplete="off"><input id="wyIn" placeholder="${W.mode === "tube" ? "Name a station on the way..." : W.mode === "world" ? "Name a subdivision on the way..." : "Name a country on the way..."}" spellcheck="false" ${P.done ? "disabled" : ""}><button class="pxbtn" ${P.done ? "disabled" : ""}>Go</button></form>
      <div class="wy-guesses" id="wyGuesses">${P.guesses.slice().reverse().map(g => `<div class="wy-gs q${g.q}"><i></i><b>${esc(W.gr.name(g.i))}</b><small>${QUAL[g.q]}</small></div>`).join("") || `<div class="mut tiny">Name any ${W.mode === "tube" ? "station" : "place"} you think lies between them. Joined-up guesses make the route.</div>`}</div>
      <div class="wy-acts">${P.done ? `<button class="pxbtn" data-do="wyNew">New route &rarr;</button>` : `${P.borders ? "" : `<button class="tnav wy-bdbtn" data-do="wyBorders" title="Lose the borderless bonus">Show borders <small>-${BD_BONUS}</small></button>`}<button class="tnav" data-do="wyHint" title="Costs a guess">Hint</button><button class="tnav" data-do="wyGiveUp">Show route</button><button class="tnav" data-do="wyNew">Skip</button>`}
        ${!dailyDone && !P.daily ? `<button class="tnav wy-dbtn" data-do="wyDaily">Today's route &middot; bonus</button>` : ""}</div>` : ""}
    <div class="wy-stats mut tiny">${st.done || 0} route${st.done === 1 ? "" : "s"} · ${st.perfect || 0} perfect · ${auTag(K.gToday("way"))} today</div>`;
  $("#wyStud").onchange = e => { W.studied = e.target.checked; localStorage.setItem("terra-way-studied", W.studied ? "1" : "0"); newRoute(); };
  $("#wyScope") && ($("#wyScope").onchange = e => { W.scope = e.target.value; localStorage.setItem("terra-way-scope2", W.scope); newRoute(); });
  $("#wyForm") && ($("#wyForm").onsubmit = e => { e.preventDefault(); guess($("#wyIn").value); });
}
function findNode(raw) {
  const P = W.P, gr = W.gr, pool = P.scope ? [...P.S] : [...Array(gr.n).keys()];
  const exact = pool.filter(i => okAns(gr.name(i), gr.ti(i), raw));
  if (!exact.length) return null;
  // prefer something on or near the route when a name is shared (several "Central" provinces)
  return exact.sort((a, b) => qual(P, a) - qual(P, b))[0];
}
function guess(raw) {
  const P = W.P, inp = $("#wyIn"); if (!P || P.done || !raw.trim()) return;
  const i = findNode(raw);
  if (i == null) { shake(inp); floatTxt(inp, W.mode === "tube" ? "Not a station" : "Not on this map", "warn"); sfx("bad"); return; }
  if (i === P.s || i === P.t || P.guesses.some(g => g.i === i)) { shake(inp); floatTxt(inp, "Already on the map", "warn"); inp.select(); return; }
  const q = qual(P, i); P.guesses.push({i, q}); inp.value = "";
  sfx(q === 0 ? "ok" : q === 3 ? "bad" : "tick");
  els(i).forEach(e => { e.classList.add("wy-g" + q, "wy-pop"); setTimeout(() => e.classList.remove("wy-pop"), 700); });
  // joined?
  const allowed = new Set([P.s, P.t, ...P.guesses.map(g => g.i)]), r = bfs(W.gr, P.s, allowed);
  if (r.d.has(P.t)) return win(pathTo(r.par, P.s, P.t));
  side(); labels(); keepInView(P.guesses[P.guesses.length - 1]?.i); $("#wyIn")?.focus();   // Soham: never zoom back out on a guess
  if (P.guesses.length >= P.budget) lose();
}
async function walk(route) {
  const step = W.mode === "tube" ? 240 : 380;
  for (let k = 0; k < route.length - 1; k++) {
    const [x0, y0] = W.gr.xy(route[k]), [x1, y1] = W.gr.xy(route[k + 1]), t0 = performance.now();
    await new Promise(res => { const f = now => { const p = Math.min(1, (now - t0) / step), e = p < .5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2; me([x0 + (x1 - x0) * e, y0 + (y1 - y0) * e - Math.sin(p * Math.PI) * 6 * viewK()]); if (p < 1) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
    els(route[k + 1]).forEach(e => e.classList.add("wy-route")); sfx("tick");
  }
}
async function win(route) {
  const P = W.P; P.done = true; P.route = route; side(); labels();
  els(P.s).forEach(e => e.classList.add("wy-route"));
  await walk(route);
  const used = P.guesses.length + P.hints, over = Math.max(0, used - P.par), st = gStat("way");
  st.done = (st.done || 0) + 1; if (!over) st.perfect = (st.perfect || 0) + 1;
  let au = 6 + Math.max(0, 6 - 2 * over) + (over ? 0 : 4) + (W.mode === "world" ? 2 : 0);
  const bdl = W.mode !== "tube" && !P.borders; if (bdl) { au += BD_BONUS; st.borderless = (st.borderless || 0) + 1; }
  if (P.daily) { st.daily = {...(st.daily || {}), [W.mode]: today()}; au += 10; }
  const got = gEarn("way", au); gSave(); K.trophyCheck(); side();
  sfx(over ? "ok" : "fanfare");
  // spell out where the extra count comes from: a longer route, names that didn't end up on it, and hints
  const onRoute = new Set(route), longer = Math.max(0, route.length - 2 - P.par), off = P.guesses.filter(g => !onRoute.has(g.i)), pl = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const why = [longer ? `your route was ${pl(longer, "step")} longer than the shortest` : "your route was as short as it gets",
    off.length ? `${pl(off.length, "name")} didn't end up on it (${off.map(g => esc(W.gr.name(g.i))).join(", ")})` : "", P.hints ? `${pl(P.hints, "hint")}` : ""].filter(Boolean);
  const sum = over ? `${pl(over, "guess", )} over the minimum: ${why.join(", ")}.`.replace("guesss", "guesses") : "Fewest possible guesses.";
  const rate = over === 0 ? ["Perfect route", sum] : over === 1 ? ["Great route", sum] : over <= 3 ? ["Route found", sum] : ["You made it", sum + " The scenic route."];
  card(`<div class="kick">${P.daily ? "Today's route" : "Arrived"}</div><h2 class="pxh">${rate[0]}</h2><p class="mut">${rate[1]}${W.mode !== "tube" ? (bdl ? ` <b class="wy-bdok">Borderless +${BD_BONUS}</b>` : " <span class=\"mut\">(borders shown)</span>") : ""}</p>${pathHTML(route)}${P.opt && over ? `<div class="wy-opt"><small>A shortest route</small>${pathHTML(P.opt)}</div>` : ""}<div class="wy-au">${auTag("+" + got)}</div><div class="bpe-act"><button class="pxbtn big" data-do="wyNew">Next route &rarr;</button></div>`, !over);
}
async function lose(give) {
  const P = W.P; P.done = true; $("#wysvg")?.classList.remove("nobd"); P.route = P.opt; P.reveal = P.opt; side(); labels(); fitView();
  await wait(400); await walk(P.opt);
  sfx("thud");
  card(`<div class="kick bad">${give ? "Route shown" : "Out of guesses"}</div><h2 class="pxh">The way was...</h2>${pathHTML(P.opt)}<p class="mut tiny">Every place on it is now labelled on the map. Have a look before the next one.</p><div class="bpe-act"><button class="pxbtn big" data-do="wyNew">Next route &rarr;</button></div>`);
}
const pathHTML = r => `<div class="wy-path">${r.map((i, k) => `<span class="${k === 0 ? "s" : k === r.length - 1 ? "t" : ""}">${esc(W.gr.name(i))}</span>`).join("<i>&rsaquo;</i>")}</div>`;
function card(html, party) {
  const c = document.createElement("div"); c.className = "wy-card"; c.innerHTML = `<div class="wy-cin">${html}<button class="wy-x" title="Close">&times;</button></div>`;
  $("#wyMap").appendChild(c); c.querySelector(".wy-x").onclick = () => c.remove();
  if (party) burst(c.querySelector(".wy-cin"), 50);
}
function wyHint() {
  const P = W.P; if (!P || P.done) return;
  const have = new Set([P.s, ...P.guesses.map(g => g.i)]);
  const reach = bfs(W.gr, P.s, new Set([...have, P.t]));
  // the next node on a shortest route, from the closest point of your chain
  let from = P.s; for (const v of reach.d.keys()) if ((P.dT.get(v) ?? 99) < (P.dT.get(from) ?? 99)) from = v;
  const nxt = W.gr.adj(from).filter(v => P.S.has(v) && !have.has(v) && P.dT.get(v) === P.dT.get(from) - 1)[0];
  if (nxt == null) return;
  P.hints++; P.budget = Math.max(P.budget, P.guesses.length + 1);
  els(nxt).forEach(e => e.classList.add("wy-hint"));
  const nm = W.gr.name(nxt); floatTxt($("#wyIn"), `Starts with "${nm[0]}" · ${nm.length} letters`, "warn");
  sfx("click"); side(); $("#wyIn")?.focus();
}
function wyBorders() {
  const P = W.P; if (!P || P.done || P.borders) return;
  P.borders = true; $("#wysvg")?.classList.remove("nobd"); sfx("paper"); side(); $("#wyIn")?.focus();
}
const wyGiveUp = () => { if (W.P && !W.P.done) lose(true); };
const wyNew = () => { sfx("click"); newRoute(); };
const wyDaily = () => { sfx("click"); newRoute(true); };
const wyMode = m => { if (!MODES[m] || m === W.mode) return; W.mode = m; localStorage.setItem("terra-way-mode", m); sfx("click"); W.vb = null; render0(); };
const wyLen = k => { if (!LENS.some(l => l[0] === k) || k === W.len) return; W.len = k; localStorage.setItem("terra-way-len", k); sfx("click"); W.vb = null; newRoute(); };
Object.assign(ACT, {wyZoom, wyHint, wyGiveUp, wyNew, wyDaily, wyMode, wyLen, wyBorders});
K.WY = W;
K.register("way", {start: wyStart, stop: () => { cancelAnimationFrame(W.vbRaf); W.P = null; }});
})();
