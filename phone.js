/* ==== PHONE + APP (13 Dec) ==== the phone shell (bottom bar, study bar, keyboard handling), the service worker (offline + updates) and Settings > App & offline. Styles: phone.css */
(() => {
  const mq = matchMedia("(max-width:760px), (max-height:500px) and (pointer:coarse)"), B = document.body, root = document.documentElement;
  const ic = p => `<svg viewBox="0 0 24 24">${p}</svg>`;
  const nav = document.createElement("nav"); nav.id = "phnav"; nav.setAttribute("aria-label", "Main");
  nav.innerHTML = [["home", "Home", '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/>'], ["learn", "Learn", '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>'],
    ["pub", "Pub Quiz", '<path d="M6 4h10v11a5 5 0 0 1-5 5 5 5 0 0 1-5-5z"/><path d="M16 7h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-2M6 9h10"/>'], ["games", "Games", '<rect x="2.5" y="7" width="19" height="11" rx="5"/><path d="M7 11v3M5.5 12.5h3M15.5 11.5h.01M18 13.5h.01"/>'],
    ["you", "You", '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4-6.5 8-6.5s7 2 8 6.5"/>']].map(([k, n, p]) => `<button data-ph="${k}">${ic(p)}<span>${n}</span><em hidden></em></button>`).join("");
  $("#app").appendChild(nav);
  const bar = document.createElement("div"); bar.id = "phbar"; $("#app").insertBefore(bar, $("main"));
  const size = document.createElement("button"); size.id = "phsize"; size.setAttribute("aria-label", "Change the map size"); size.innerHTML = ic('<path d="M8 9l4-4 4 4M8 15l4 4 4-4"/>'); $("#mapwrap").appendChild(size);
  const open = s => { const e = $(s); return !!e && !e.hidden; };
  const VIEWS = ["#homeview", "#pqview", "#libview", "#pbview", "#shopview", "#lbview", "#aboutview", "#frview", "#xpview", "#rlview", "#gamesview"];
  let SZ = 1, kbSeen = 0, last = "";
  const busy = () => { try { return !!(study || play); } catch { return false; } };
  function sync() {
    const ph = mq.matches; B.classList.toggle("ph", ph); if (!ph) { if (last) { last = ""; root.style.removeProperty("--vh"); root.style.removeProperty("--mh"); B.classList.remove("phs", "phk", "phdeck"); } return; }
    { const t = $("#phinstall"); if (t) t.style.display = open("#homeview") ? "" : "none"; }
    const run = busy() && !VIEWS.some(open), deck = !VIEWS.some(open);
    B.classList.toggle("phs", run); B.classList.toggle("phdeck", deck);
    const on = $("#gMenu") && !$("#gMenu").hidden ? "you" : open("#homeview") ? "home" : open("#pqview") ? "pub" : open("#gamesview") ? "games" : deck || open("#libview") ? "learn" : "you";
    nav.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.ph === on));
    let mh = 40; if (run) { const pg = study?.pg; mh = pg ? (pg.one ? (pg.blank?.has?.("loc") ? 56 : 30) : 34) : play ? (play.mode === "locate" ? 72 : 44) : 46; if (SZ === 2) mh = 68; if (SZ === 0) mh = 16; }
    root.style.setProperty("--mh", mh + "%");
    if (run) {
      let n = ""; try { if (study) { const c = counts(study.focus), L = study.drill ? [["left", study.drill.q.length + 1, "due"]] : [["new", study.reviewsOnly ? 0 : c.newLeft, "new"], ["learning", study.reviewsOnly ? c.rl : c.lrn, "lrn"], ["review", c.due, "due"]]; n = L.map(([t, v, k]) => `<span><b class="c-${k}">${v}</b><small>${t}</small></span>`).join(""); } } catch {}
      const undo = !!(study && typeof UNDO !== "undefined" && UNDO.length), key = n + undo + !!study;
      if (bar.dataset.k !== key) { bar.dataset.k = key; bar.innerHTML = `<button data-phx="x" aria-label="${study ? "End session" : "Quit"}">${ic('<path d="M6 6l12 12M18 6L6 18"/>')}</button><div class="phn">${n}</div><button data-phx="undo" aria-label="Undo" ${undo ? "" : "disabled"}>${ic('<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>')}</button>`; }
    }
    last = "1";
  }
  nav.onclick = e => { const b = e.target.closest("[data-ph]"); if (!b) return; const k = b.dataset.ph, m = $("#gMenu");
    if (k === "you") { e.stopPropagation(); ACT.gMenu?.(); if (m && m.hidden === false && open("#setv")) closeSet(); return sync(); }
    if (m) m.hidden = true; try { if (open("#setv")) closeSet(); if (open("#gamesview")) ACT.closeGames ? ACT.closeGames() : ACT.gStudy?.(); } catch {}
    if (k === "home") openHome(); else if (k === "learn") { const was = !VIEWS.some(open); hideOverlays(); try { sessionStorage.setItem("terra-in", "1"); } catch {} if (was) { tab = "study"; setTabs(); $("#pane").scrollTop = 0; } render(); } else if (k === "pub") { hideOverlays(); openPQ(); } else ACT.openGames();
    sync(); };
  bar.onclick = e => { const b = e.target.closest("[data-phx]"); if (!b) return; if (b.dataset.phx === "undo") ACT.undoGrade?.(); else if (study) ACT.endStudy(); else ACT.exitPlay(); sync(); };
  size.onclick = e => { e.stopPropagation(); SZ = SZ === 1 ? 2 : SZ === 2 ? 0 : 1; sync(); };
  // keyboard: iPhones slide the page up instead of shrinking it, so fit the app to what's actually visible
  const vv = window.visualViewport;
  function fit() {
    if (!mq.matches || !vv) return; kbSeen = Math.max(kbSeen, innerHeight); const typing = document.activeElement?.matches?.("input:not([type=checkbox]):not([type=range]),textarea"), kb = typing && vv.height < kbSeen * .78;
    root.style.setProperty("--vh", Math.round(vv.height) + "px"); if (B.classList.toggle("phk", !!kb) !== undefined && kb) { window.scrollTo(0, 0); }
    B.style.transform = ""; if (vv.offsetTop > 1 && kb) { window.scrollTo(0, 0); B.style.top = vv.offsetTop + "px"; } else B.style.top = "";
    if (kb) setTimeout(() => { const a = document.activeElement; if (a?.closest?.("#pane,#pqview,#setv,#gamesview,#modal")) a.scrollIntoView({block: "nearest"}); }, 60);
  }
  if (vv) { vv.addEventListener("resize", fit); vv.addEventListener("scroll", fit); }
  addEventListener("orientationchange", () => { kbSeen = 0; setTimeout(fit, 350); }); document.addEventListener("focusout", () => setTimeout(fit, 120));
  document.addEventListener("focusin", e => { const i = e.target; if (!i.matches?.("input,textarea") || i.dataset.phf) return; i.dataset.phf = 1; if (i.type === "text" || i.tagName === "INPUT" && !i.getAttribute("type")) { i.setAttribute("autocapitalize", "off"); i.setAttribute("autocorrect", "off"); i.setAttribute("enterkeyhint", "go"); } setTimeout(fit, 250); });
  // two-finger zoom on the Wayfinder and Quiz Crawl maps (they only knew the mouse wheel)
  let pin = 0, held = false; const PZ = ".wy-svg,#pcSvg,#atlglobe,#tlsvg", gap = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  document.addEventListener("touchstart", e => { if (e.touches.length === 2 && e.target.closest?.(PZ)) { pin = gap(e.touches); held = true; } }, {passive: true});
  document.addEventListener("touchmove", e => { if (!pin || e.touches.length < 2) return; const g = gap(e.touches), t = e.target.closest(PZ), f = g / pin; if (!t || f < 1.18 && f > 1 / 1.18) return; pin = g;
    t.dispatchEvent(new WheelEvent("wheel", {deltaY: f > 1 ? -110 : 110, clientX: (e.touches[0].clientX + e.touches[1].clientX) / 2, clientY: (e.touches[0].clientY + e.touches[1].clientY) / 2, bubbles: true, cancelable: true})); }, {passive: true});
  for (const n of ["touchend", "touchcancel"]) document.addEventListener(n, e => { if (e.touches.length < 2) pin = 0; if (!e.touches.length) setTimeout(() => held = false, 0); }, {passive: true});
  addEventListener("pointermove", e => { if (held) e.stopImmediatePropagation(); }, true);
  // settings tabs scroll sideways: keep the open one in view
  document.addEventListener("click", e => { if (e.target.closest?.('[data-do="setTab"],[data-do="gSettings"],.setside')) setTimeout(() => document.querySelector(".setside .on")?.scrollIntoView({block: "nearest", inline: "center"}), 30); });
  mq.addEventListener("change", sync); setInterval(sync, 400); document.addEventListener("click", () => setTimeout(sync, 0)); window.phSync = sync; sync(); fit();
  // due badges on the bottom bar
  const badge = () => { const set = (k, n) => { const e = nav.querySelector(`[data-ph="${k}"] em`); e.hidden = !n; e.textContent = n > 99 ? "99+" : n; }; try { const c = counts(null); set("learn", c.due + c.rl); } catch {} try { if (typeof PUB !== "undefined" && PUB) set("pub", pubDue()); } catch {} };
  setInterval(badge, 5000); setTimeout(badge, 3500);

  /* ---- the app: service worker, updates, offline download */
  const own = /github\.io$/.test(location.hostname) || /^(localhost|127\.)/.test(location.hostname), standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const APP = window.APPX = {own, standalone, off: null, reg: null, ready: false};
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  APP.post = async m => { try { (await navigator.serviceWorker.ready).active?.postMessage(m); } catch {} };
  if (own && "serviceWorker" in navigator && window.isSecureContext) {
    const had = !!navigator.serviceWorker.controller, t0 = Date.now();
    navigator.serviceWorker.register("sw.js", {updateViaCache: "none"}).then(r => { APP.reg = r; }).catch(() => {});
    navigator.serviceWorker.addEventListener("controllerchange", () => {   // a new version has been downloaded and is ready
      if (!had && !APP.ready) { APP.ready = true; return; } APP.ready = true;
      if (Date.now() - t0 < 12000 && open("#homeview") && !busy()) { location.reload(); return; }   // just opened the app: switch straight away
      window.showNewVer?.();
    });
    navigator.serviceWorker.addEventListener("message", e => { if (e.data?.off) { APP.off = e.data; drawOff(); } });
    // the first visit loaded things before the worker existed: hand it the list so this deck works offline too
    setTimeout(() => APP.post({warm: [location.href.split(/[?#]/)[0], ...performance.getEntriesByType("resource").map(r => r.name.split("?")[0] === r.name || /fonts\.googleapis/.test(r.name) ? r.name : r.name.split("?")[0])]}), 9000);
    navigator.storage?.persist?.().catch(() => {});
  }
  const mb = b => (b / 1048576).toFixed(0) + " MB";
  function drawOff() { const el = $("#offst"); if (!el || !APP.off) return; const o = APP.off, p = Math.floor(100 * o.done / o.all), full = o.done >= o.all;
    el.innerHTML = `<div class="offbar"><i style="width:${p}%"></i></div><div class="mut tiny">${full ? "Everything is on this device. It all works with no signal." : o.busy ? `Downloading... ${mb(o.done)} of ${mb(o.all)}. Keep the app open.` : o.bad ? `${o.bad} files didn't download. Try again with a better signal.` : `${mb(o.done)} of ${mb(o.all)} is on this device.`}</div>${full ? "" : `<div class="btns" style="margin-top:10px"><button class="btn" id="offgo" ${o.busy ? "disabled style='opacity:.5'" : ""}>${o.busy ? "Downloading..." : "Download everything"}</button></div>`}`;
    if ($("#offgo")) $("#offgo").onclick = () => { APP.post({all: 1}); APP.off = {...o, busy: 1, bad: 0}; drawOff(); }; }
  const share = ic('<path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5v10h14V11h-1"/>');
  const how = () => standalone ? `<div class="mut">You're using the app.</div>` : ios ? `<ol style="margin:8px 0 0;padding-left:20px;line-height:1.9"><li>Open this page in <b>Safari</b>.</li><li>Tap the <b>Share</b> button <span class="phsh">${share}</span> (in newer versions it's under the <b>...</b> button).</li><li>Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.</li><li>Open Incognita from your home screen and sign in once.</li></ol>`
    : APP.prompt ? `<div class="btns"><button class="btn" id="appinst">Install Incognita</button></div>` : `<div class="mut">On a phone: open this page in Safari (iPhone) or Chrome (Android) and choose <b>Add to Home Screen</b>. On a laptop: use the install icon in Chrome's address bar, or File > Add to Dock in Safari.</div>`;
  window.appHTML = () => `<div class="kick">App</div><h2 style="font-family:var(--serif);font-size:26px;margin:2px 0 10px">App &amp; offline</h2>
    ${own ? `<div class="card"><b>Put it on your home screen</b>${how()}</div><div class="card"><b>Use it with no signal</b><div class="mut tiny" style="margin-top:4px">Decks you've opened already work offline. To have every deck ready, download it all once, ideally on Wi-Fi. Satellite pictures, music, Jeopardy and playing with friends still need a connection.</div><div id="offst"><div class="mut tiny" style="margin-top:8px">Checking...</div></div></div>
    <div class="card"><b>Your progress</b><div class="mut tiny" style="margin-top:4px">${STORE.mode === "supa" ? (OFFL.pending ? `${OFFL.pending} change${OFFL.pending > 1 ? "s" : ""} waiting to be sent. They're safe on this device and go up when you're back online.` : "Everything is saved to your account. Answers you give offline are kept on this device and sent when you're back online.") : "You're playing without an account, so progress stays on this device."}</div></div>` : `<div class="card"><div class="mut">The app version is at <a href="https://ssohamsud.github.io/terra-incognita/" target="_blank" rel="noopener" style="color:var(--acct)">ssohamsud.github.io/terra-incognita</a>.</div></div>`}`;
  window.appWire = () => { if (!own) return; APP.post({ask: 1}); setTimeout(() => { const e = $("#offst"); if (e && !APP.off) e.innerHTML = `<div class="mut tiny" style="margin-top:8px">Offline use isn't ready yet. Close and reopen the site, then look here again.</div>`; }, 4000); if ($("#appinst")) $("#appinst").onclick = async () => { const p = APP.prompt; APP.prompt = null; await p.prompt(); renderSet(); }; };
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); APP.prompt = e; });
  // one gentle nudge on a phone browser
  const ask = () => { if (!own || standalone || !mq.matches || !open("#homeview") || !$("#modal").hidden) return; try { if (localStorage.getItem("terra-app-tip")) return; } catch {}
    const d = document.createElement("div"); d.id = "phinstall"; d.innerHTML = `<img src="icon-192.png" alt=""><div><b>Get the app</b><br>${ios ? `Tap Share ${share}, then <b>Add to Home Screen</b>.` : `<a href="#" id="phig" style="color:var(--acct)">Put it on your home screen</a>`}</div><button aria-label="Close">&times;</button>`;
    const bye = () => { d.remove(); try { localStorage.setItem("terra-app-tip", "1"); } catch {} }; d.querySelector("button").onclick = bye; document.body.appendChild(d); const g = $("#phig"); if (g) g.onclick = async e => { e.preventDefault(); bye(); if (APP.prompt) { APP.prompt.prompt(); APP.prompt = null; } else openSet("app"); }; clearInterval(askT); };
  const askT = setInterval(ask, 5000);
})();
