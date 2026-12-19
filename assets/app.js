(() => {
  "use strict";
  const C = window.RH;
  const PR = (window.RH_PROGRAMS && window.RH_PROGRAMS.positions) || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const smooth = () => (reduced() ? "auto" : "smooth");

  /* ── Datoer ───────────────────────────────────────── */
  const pd = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const WD = ["søndag", "mandag", "tirsdag", "onsdag", "torsdag", "fredag", "lørdag"];
  const MO = ["januar", "februar", "marts", "april", "maj", "juni", "juli", "august", "september", "oktober", "november", "december"];
  const MO_S = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
  const longDate = (d) => `${WD[d.getDay()]} ${d.getDate()}. ${MO[d.getMonth()]}`;
  const cap = (s) => s.replace(/^./, (c) => c.toUpperCase());
  const shortDate = (k) => { const d = pd(k); return `${d.getDate()}/${d.getMonth() + 1}`; };
  const subTitle = (t) => t.replace(/^[^–-]+[–-]\s*/, "");

  const START = pd(C.program.start);
  const END = pd(C.program.end);
  const DAYS = [];
  for (let d = START; d <= END; d = addDays(d, 1)) DAYS.push(d);
  const KEYS = DAYS.map(iso);
  const N = DAYS.length;

  const TODAY = (() => {
    const q = new URLSearchParams(location.search).get("dato");
    if (q && /^\d{4}-\d{2}-\d{2}$/.test(q)) return pd(q);
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  })();
  const TODAY_ISO = iso(TODAY);
  const todayIdx = KEYS.indexOf(TODAY_ISO);

  /* ── Lager ────────────────────────────────────────── */
  const KEY = "rh-juletraening-2026-v2";
  const defaults = () => ({ position: null, rest: { start: C.rest.start, len: C.rest.len }, log: {}, sound: true, hrmax: "" });
  let state;
  try { state = Object.assign(defaults(), JSON.parse(localStorage.getItem(KEY) || "{}")); }
  catch { state = defaults(); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* privat tilstand */ } };

  /* ── Program og plan ──────────────────────────────── */
  const CAT = Object.fromEntries(C.sessions.map((s) => [s.id, s]));
  const prog = () => PR[state.position] || null;
  const anyProg = () => prog() || PR.keeper || Object.values(PR)[0] || null;
  const blockById = (id) => (prog() ? prog().blocks.find((b) => b.id === id) : null);

  // Rasmus' plan: én sammenhængende fri-blok + rækkefølgen af de øvrige dage
  const BASE = (() => {
    const p = anyProg();
    if (!p) return { seq: [] };
    const byDate = Object.fromEntries(p.plan.map((x) => [x.date, x]));
    const entries = KEYS.map((k) => byDate[k] || { date: k, label: "", rest: false, block: null });
    let s = entries.findIndex((e) => e.rest), len = 0;
    while (s >= 0 && s + len < N && entries[s + len].rest) len++;
    return { seq: entries.filter((_, i) => i < s || i >= s + len) };
  })();

  const restStartIdx = () => {
    const i = KEYS.indexOf(state.rest.start);
    return Math.max(0, Math.min(i < 0 ? 0 : i, N - state.rest.len));
  };
  const inRestBlock = (i) => { const s = restStartIdx(); return i >= s && i < s + state.rest.len; };

  // Hvad sker der på dag i — med spillerens egne fridage
  function dayInfo(i) {
    if (inRestBlock(i)) return { type: "rest", n: i - restStartIdx() + 1 };
    let slot = 0;
    for (let j = 0; j < i; j++) if (!inRestBlock(j)) slot++;
    const e = BASE.seq[slot];
    if (!e || e.rest || !e.block) return { type: "free" };
    return { type: "train", blockId: e.block, label: e.label, cat: e.block.replace(/\d+$/, "") };
  }
  const trainIdx = () => DAYS.map((_, i) => i).filter((i) => dayInfo(i).type === "train");
  const datesOfBlock = (id) => DAYS.map((_, i) => i).filter((i) => dayInfo(i).blockId === id).map((i) => KEYS[i]);

  /* ── Log ──────────────────────────────────────────── */
  const entry = (k) => state.log[k] || { done: false, ex: {}, note: "" };
  const putEntry = (k, e) => {
    const empty = !e.done && !e.note && !Object.values(e.ex || {}).some((x) => x.s || x.kg);
    if (empty) delete state.log[k]; else state.log[k] = e;
    save();
  };
  const isDone = (k) => !!(state.log[k] && state.log[k].done);

  /* ── Øvelsestekst ─────────────────────────────────── */
  const tidy = (s) => (s && s === s.toUpperCase() && /[A-ZÆØÅ]{3}/.test(s) ? cap(s.toLowerCase()) : s);
  const setCount = (v) => { const m = String(v || "").match(/(\d+)(?:\s*-\s*(\d+))?/); return m ? Number(m[2] || m[1]) : 0; };
  const pauseSec = (v) => {
    const m = String(v || "").match(/(\d+)(?:\s*-\s*\d+)?\s*(min|sek|s\b)/i);
    if (!m) return 0;
    return Number(m[1]) * (m[2].toLowerCase() === "min" ? 60 : 1);
  };
  function intervalOf(it) {
    const r = String(it.reps || "");
    let m = r.match(/(\d+)\s*×\s*\(\s*(\d+)\s*sek[^/]*\/\s*(\d+)\s*sek/i);
    if (m) return { rounds: +m[1], work: +m[2], rest: +m[3], label: `${m[1]} × ${m[2]}/${m[3]} sek` };
    m = r.match(/(\d+)\s*min\s*pr\.?\s*interval/i);
    const n = setCount(it.sets);
    if (m && n) return { rounds: n, work: +m[1] * 60, rest: pauseSec(it.pause), label: `${n} × ${m[1]} min` };
    return null;
  }
  const hrText = (s) => {
    const hr = Number(state.hrmax);
    const m = String(s || "").match(/(\d+)\s*-\s*(\d+)\s*%\s*HRmax/i);
    if (!m || !hr || hr < 120 || hr > 230) return "";
    return `≈ ${Math.round((hr * m[1]) / 100)}–${Math.round((hr * m[2]) / 100)} slag/min`;
  };

  /* ── Toast ────────────────────────────────────────── */
  let toastT;
  const toast = (msg) => {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove("show"), 2200);
  };

  /* ── Håndboldbane (SVG) ───────────────────────────── */
  const SPOTS = { gk: [50, 6], lw: [6, 9], rw: [94, 9], pv: [50, 35], lb: [21, 50], cb: [50, 55], rb: [79, 50] };
  const courtSvg = (on) => `
    <svg class="pos-court" viewBox="0 0 100 62" aria-hidden="true">
      <rect class="court-floor" x="0.5" y="0.5" width="99" height="61" rx="3"/>
      <path class="court-nine" d="M0 14.8 A45 45 0 0 0 42.5 45 L57.5 45 A45 45 0 0 0 100 14.8"/>
      <path class="court-six" d="M12.5 0 A30 30 0 0 0 42.5 30 L57.5 30 A30 30 0 0 0 87.5 0 Z"/>
      <rect class="court-lines" x="0.5" y="0.5" width="99" height="61" rx="3"/>
      <line class="court-goal" x1="42.5" y1="0.8" x2="57.5" y2="0.8"/>
      ${Object.entries(SPOTS).map(([k, [x, y]]) => `
        ${on.includes(k) ? `<circle class="spot-pulse" cx="${x}" cy="${y}" r="3"/>` : ""}
        <circle class="spot${on.includes(k) ? " on" : ""}" cx="${x}" cy="${y}" r="${on.includes(k) ? 3.2 : 2.2}"/>`).join("")}
    </svg>`;

  /* ── Positioner ───────────────────────────────────── */
  function renderPositions() {
    $("#positions").innerHTML = C.positions.map((p) => `
      <button class="pos" role="radio" type="button" aria-checked="${state.position === p.id}" data-id="${p.id}">
        <span class="pos-check"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg></span>
        ${courtSvg(p.spots)}
        <span class="pos-name">${esc(p.name)}</span>
      </button>`).join("");
  }
  function choosePosition(id, scroll = true) {
    const was = state.position;
    state.position = id;
    save();
    renderEverything();
    if (scroll && was !== id) setTimeout(() => $("#myProgram").scrollIntoView({ behavior: smooth(), block: "start" }), 60);
  }
  $("#positions").addEventListener("click", (e) => {
    const b = e.target.closest(".pos");
    if (b) choosePosition(b.dataset.id);
  });

  /* ── Mit program ──────────────────────────────────── */
  function renderMyProgram() {
    const box = $("#myProgram");
    const pos = C.positions.find((x) => x.id === state.position);
    const p = prog();
    if (!pos || !p) { box.hidden = true; return; }
    box.hidden = false;
    const strip = DAYS.map((d, i) => {
      const inf = dayInfo(i);
      const k = KEYS[i];
      const c = inf.type === "train" ? CAT[inf.cat] : null;
      const cls = ["strip-day", inf.type, isDone(k) && inf.type === "train" ? "done" : "", i === todayIdx ? "today" : ""].filter(Boolean).join(" ");
      return `<button type="button" class="${cls}" data-day="${k}" style="${c ? `--c:${c.color}` : ""}">
        <span class="sd-wd">${WD[d.getDay()].slice(0, 3)}</span>
        <span class="sd-num">${d.getDate()}</span>
        <span class="sd-tag">${c ? esc(c.code) : inf.type === "rest" ? "❄ Fri" : "Fri"}</span>
      </button>`;
    }).join("");

    const cards = p.blocks.map((b) => {
      const c = CAT[b.cat] || {};
      const ds = datesOfBlock(b.id);
      const n = b.items.filter((x) => !x.warmup).length;
      const vids = b.items.filter((x) => x.video && x.video.yt).length;
      return `<button type="button" class="wcard" data-block="${b.id}" style="--c:${c.color || "var(--ice)"}">
        <span class="wcard-code">${esc(c.code || "")}${/\d$/.test(b.id) ? " · reduceret" : ""}</span>
        <span class="wcard-title">${esc(subTitle(b.title))}</span>
        <span class="wcard-meta">${n} øvelser${vids ? ` · ${vids} videoer` : ""}</span>
        <span class="wcard-dates">${ds.map((k) => `<i class="${isDone(k) ? "done" : ""}">${isDone(k) ? "✓ " : ""}${shortDate(k)}</i>`).join("")}</span>
      </button>`;
    }).join("");

    box.innerHTML = `
      <div class="mp-head">
        <div>
          <p class="kicker">Dit program</p>
          <h3>${esc(C.club ? C.club + " · " : "")}${esc(pos.name)}</h3>
          <p class="muted">Tryk på en dag eller et pas for at se øvelserne, videoerne og logge dine sæt.</p>
        </div>
        ${pos.url ? `<a class="btn btn-ghost btn-small" href="${esc(pos.url)}" target="_blank" rel="noopener">Originalt regneark ↗</a>` : ""}
      </div>
      <div class="strip" role="list">${strip}</div>
      <p class="label" style="margin-top:22px">Dine ${p.blocks.length} pas</p>
      <div class="wgrid">${cards}</div>`;
    const t = $(".strip-day.today", box);
    if (t) { const s = $(".strip", box); s.scrollLeft = Math.max(0, t.offsetLeft - s.clientWidth / 2 + t.clientWidth / 2); }
  }
  $("#myProgram").addEventListener("click", (e) => {
    const d = e.target.closest("[data-day]");
    if (d) return openDay(d.dataset.day);
    const b = e.target.closest("[data-block]");
    if (b) openBlock(b.dataset.block);
  });

  /* ── I dag ────────────────────────────────────────── */
  function renderToday() {
    const card = $("#todayCard");
    const tIdx = trainIdx();
    const doneCount = tIdx.filter((i) => isDone(KEYS[i])).length;
    const pos = C.positions.find((x) => x.id === state.position);
    const hol = C.holidays[TODAY_ISO];
    let badge, big, text, color, actions = "";

    if (todayIdx < 0 && TODAY < START) {
      const diff = Math.round((START - TODAY) / 864e5);
      badge = "Snart"; color = "var(--gold)";
      big = `Om ${diff} ${diff === 1 ? "dag" : "dage"}`;
      text = `Juletræningen løber fra ${START.getDate()}. ${MO[START.getMonth()]} til og med ${END.getDate()}. ${MO[END.getMonth()]}.`;
      actions = `<a class="btn btn-primary btn-small" href="#mit-program">Find mit program</a>`;
    } else if (todayIdx < 0) {
      badge = "Slut"; color = "var(--green)";
      big = "Godt gået!";
      text = `Juletræningen er slut. Du gennemførte ${doneCount} af ${tIdx.length} pas.`;
      actions = `<a class="btn btn-ghost btn-small" href="#kalender">Se mit forløb</a>`;
    } else {
      const inf = dayInfo(todayIdx);
      if (inf.type === "rest") {
        badge = "❄ Fridag"; color = "var(--ice)";
        big = `Fridag ${inf.n} af ${state.rest.len}`;
        text = "Ingen træning i dag. Restituér fysisk og mentalt — det er en del af programmet.";
        const next = tIdx.find((i) => i > todayIdx);
        if (next !== undefined) text += ` Første pas: ${CAT[dayInfo(next).cat].code}, ${longDate(DAYS[next])}.`;
        actions = `<a class="btn btn-primary btn-small" href="#mit-program">${pos ? "Se mit program" : "Vælg position"}</a><a class="btn btn-ghost btn-small" href="#restitution">Restitution</a>`;
      } else if (inf.type === "free") {
        badge = "Hviledag"; color = "var(--ice)";
        big = "Fri i dag";
        text = "Planlagt hviledag i programmet. Lad kroppen bygge videre på de sidste dages arbejde.";
        actions = `<a class="btn btn-ghost btn-small" href="#kalender">Se kalenderen</a>`;
      } else {
        const c = CAT[inf.cat];
        const n = tIdx.indexOf(todayIdx) + 1;
        const done = isDone(TODAY_ISO);
        const b = blockById(inf.blockId);
        badge = done ? "✓ Gennemført" : `Dag ${n} af ${tIdx.length}`; color = done ? "var(--green)" : c.color;
        big = c.code;
        text = b ? `${esc(subTitle(b.title))} · ${b.items.filter((x) => !x.warmup).length} øvelser` : esc(c.name);
        actions = pos
          ? `<button class="btn btn-primary btn-small" type="button" data-open-day="${TODAY_ISO}">${done ? "Se dagens pas" : "Start dagens pas"} →</button>`
          : `<a class="btn btn-primary btn-small" href="#mit-program">Vælg position for at se øvelserne</a>`;
      }
    }

    const dots = DAYS.map((d, i) => {
      const inf = dayInfo(i);
      const cls = [inf.type !== "train" ? "rest" : "", inf.type === "train" && isDone(KEYS[i]) ? "done" : "", i === todayIdx ? "now" : ""].join(" ").trim();
      return `<i class="${cls}" title="${d.getDate()}. ${MO_S[d.getMonth()]}"></i>`;
    }).join("");

    card.style.setProperty("--tc", color);
    card.innerHTML = `
      <div class="today-top">
        <span class="today-date">I dag · ${cap(longDate(TODAY))}${hol ? ` · <span class="holiday">${esc(hol)}</span>` : ""}</span>
        <span class="badge" style="color:${color}">${badge}</span>
      </div>
      <div class="today-big">${big}</div>
      <p class="today-text">${text}</p>
      <div class="today-dots" aria-hidden="true">${dots}</div>
      <div class="today-actions">${actions}</div>`;
    $("#statRest").textContent = state.rest.len;
    $("#statTrain").textContent = tIdx.length;
  }
  $("#todayCard").addEventListener("click", (e) => {
    const b = e.target.closest("[data-open-day]");
    if (b) openDay(b.dataset.openDay);
  });

  /* ── Kalender ─────────────────────────────────────── */
  let editing = false;
  function renderCalendar() {
    const grid = $("#calGrid");
    const head = ["Man", "Tir", "Ons", "Tor", "Fre", "Lør", "Søn"].map((w) => `<div class="cal-wd">${w}</div>`).join("");
    const lead = (START.getDay() + 6) % 7;
    const blanks = Array.from({ length: lead }, () => `<div class="day day-empty"></div>`).join("");
    const cells = DAYS.map((d, i) => {
      const k = KEYS[i];
      const inf = dayInfo(i);
      const c = inf.type === "train" ? CAT[inf.cat] : null;
      const done = inf.type === "train" && isDone(k);
      const cls = ["day", inf.type === "rest" ? "rest" : "", inf.type === "free" ? "free" : "", c ? "train" : "", done ? "done" : "", i === todayIdx ? "today" : "", d < TODAY ? "past" : ""].filter(Boolean).join(" ");
      const hol = C.holidays[k];
      const label = `${longDate(d)}${hol ? `, ${hol}` : ""}: ${c ? `${c.code}${done ? ", gennemført" : ""}` : "fri"}`;
      return `<button class="${cls}" type="button" data-k="${k}" data-i="${i}" aria-label="${esc(label)}" style="${c ? `--c:${c.color}` : ""}">
        <span><span class="day-num">${d.getDate()}</span> <span class="day-mon">${MO_S[d.getMonth()]}</span></span>
        ${hol ? `<span class="day-hol">${esc(hol)}</span>` : ""}
        ${c ? `<span class="day-tag"><span class="t-long">${esc(c.code)}</span><span class="t-short">${esc(c.code.split(" ").map((w) => w[0]).join(""))}</span></span>`
            : inf.type === "free" ? `<span class="day-free">Fri</span>` : `<span class="day-icons"></span>`}
      </button>`;
    }).join("");
    grid.innerHTML = head + blanks + cells;
    grid.classList.toggle("editing", editing);
    renderProgress();
  }

  $("#calGrid").addEventListener("click", (e) => {
    const b = e.target.closest(".day[data-k]");
    if (!b) return;
    if (editing) {
      const i = Math.min(Number(b.dataset.i), N - state.rest.len);
      state.rest.start = KEYS[i];
      save(); renderEverything();
      return;
    }
    openDay(b.dataset.k);
  });

  function renderRestLen() {
    const opts = [];
    for (let n = C.rest.min; n <= C.rest.max; n++) opts.push(n);
    $("#restLen").innerHTML = opts.map((n) => `<button type="button" role="radio" aria-checked="${state.rest.len === n}" data-n="${n}">${n} dage</button>`).join("");
  }
  $("#restLen").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-n]");
    if (!b) return;
    state.rest.len = Number(b.dataset.n);
    save(); renderRestLen(); renderEverything();
  });
  $("#editRestBtn").addEventListener("click", () => setEditing(!editing));
  $("#restDone").addEventListener("click", () => { setEditing(false); toast("Dine fridage er gemt"); });
  $("#restReset").addEventListener("click", () => {
    state.rest = { start: C.rest.start, len: C.rest.len };
    save(); renderRestLen(); renderEverything(); toast("Rasmus' plan er gendannet");
  });
  function setEditing(on) {
    editing = on;
    $("#restEditor").hidden = !on;
    $("#editRestBtn").classList.toggle("btn-primary", on);
    $("#editRestBtn").classList.toggle("btn-ghost", !on);
    renderRestLen();
    renderCalendar();
  }

  function renderProgress() {
    const tIdx = trainIdx();
    const done = tIdx.filter((i) => isDone(KEYS[i])).length;
    $("#progDone").textContent = done;
    $("#progTotal").textContent = `af ${tIdx.length} pas`;
    const circ = 2 * Math.PI * 52;
    $("#progRing").style.strokeDasharray = circ;
    $("#progRing").style.strokeDashoffset = circ * (1 - (tIdx.length ? done / tIdx.length : 0));
    const planned = {}, got = {};
    tIdx.forEach((i) => { const c = dayInfo(i).cat; planned[c] = (planned[c] || 0) + 1; if (isDone(KEYS[i])) got[c] = (got[c] || 0) + 1; });
    $("#typeBars").innerHTML = C.sessions.filter((s) => planned[s.id]).map((s) => `
      <li><span>${esc(s.code)}</span><span>${got[s.id] || 0}/${planned[s.id]}</span>
        <span class="bar"><i style="width:${((got[s.id] || 0) / planned[s.id]) * 100}%;background:${s.color}"></i></span></li>`).join("");
  }

  /* ── Ark ──────────────────────────────────────────── */
  let lastFocus = null;
  let sheetCleanup = null;
  function openSheet(html, accent, wide = false) {
    const sh = $("#sheet"), bd = $("#sheetBackdrop");
    if (sheetCleanup) { sheetCleanup(); sheetCleanup = null; }
    if (sh.hidden) lastFocus = document.activeElement;
    $("#sheetContent").innerHTML = html;
    sh.style.setProperty("--c", accent || "var(--ice)");
    sh.classList.toggle("wide", wide);
    sh.hidden = false; bd.hidden = false;
    sh.scrollTop = 0;
    requestAnimationFrame(() => { sh.classList.add("open"); bd.classList.add("open"); });
    document.body.style.overflow = "hidden";
    setTimeout(() => $("#sheetClose").focus({ preventScroll: true }), 50);
  }
  function closeSheet() {
    const sh = $("#sheet"), bd = $("#sheetBackdrop");
    if (sheetCleanup) { sheetCleanup(); sheetCleanup = null; }
    sh.classList.remove("open"); bd.classList.remove("open");
    document.body.style.overflow = "";
    setTimeout(() => { if (!sh.classList.contains("open")) { sh.hidden = true; bd.hidden = true; $("#sheetContent").innerHTML = ""; } }, 300);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    lastFocus = null;
  }
  $("#sheetClose").addEventListener("click", closeSheet);
  $("#sheetBackdrop").addEventListener("click", closeSheet);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#sheet").hidden) closeSheet(); });

  function openDay(k) {
    const i = KEYS.indexOf(k);
    if (i < 0) return;
    const d = DAYS[i];
    const hol = C.holidays[k];
    const inf = dayInfo(i);
    if (inf.type !== "train") {
      openSheet(`
        <p class="kicker">${hol ? esc(hol) : inf.type === "rest" ? "Fridag" : "Hviledag"}</p>
        <h3>${longDate(d)}</h3>
        <div class="rest-msg">
          <div class="big">❄</div>
          <p>${inf.type === "rest" ? `Fridag ${inf.n} af ${state.rest.len}. Hold helt fri fra træning, og få restitueret både fysisk og mentalt.` : "Planlagt hviledag i programmet. Ingen træning i dag."}</p>
          ${inf.type === "rest" ? `<button class="btn btn-ghost" type="button" data-act="move-rest">Flyt mine fridage</button>` : ""}
        </div>`);
      return;
    }
    if (!prog()) {
      openSheet(`
        <p class="kicker">${esc(CAT[inf.cat].code)}</p>
        <h3>${longDate(d)}</h3>
        <p class="about" style="margin:10px 0 16px">Vælg din position, så viser vi præcis dine øvelser, sæt og videoer.</p>
        <div class="pick-grid">${C.positions.map((p) => `<button class="pick" type="button" data-pos="${p.id}"><i></i>${esc(p.name)}</button>`).join("")}</div>`);
      return;
    }
    openWorkout(inf.blockId, k);
  }

  function openBlock(id) {
    const ds = datesOfBlock(id);
    const k = ds.find((x) => x === TODAY_ISO) || ds.find((x) => x > TODAY_ISO && !isDone(x)) || ds.find((x) => !isDone(x)) || ds[ds.length - 1];
    openWorkout(id, k || null);
  }

  /* ── Træningspas ──────────────────────────────────── */
  function openWorkout(blockId, k) {
    const b = blockById(blockId);
    if (!b) return;
    const c = CAT[b.cat] || {};
    const isCond = b.cat === "ka" || b.cat === "kb";
    const isStrength = ["sa", "sb", "sc"].includes(b.cat);
    const ds = datesOfBlock(blockId);
    const i = k ? KEYS.indexOf(k) : -1;
    const tIdx = trainIdx();

    // Supersæt: C1, C2 → én gruppe
    const groups = [];
    b.items.forEach((it, idx) => {
      const letter = it.code && /\d/.test(it.code) ? it.code[0] : null;
      const last = groups[groups.length - 1];
      if (letter && last && last.letter === letter) last.items.push([it, idx]);
      else groups.push({ letter, items: [[it, idx]] });
    });

    const chips = (it) => {
      const out = [];
      if (it.sets) out.push(["Sæt", it.sets]);
      if (it.reps) out.push([isCond ? "Reps / tid" : "Reps", it.reps]);
      if (it.tempo) out.push(["Tempo", it.tempo]);
      if (it.intensity) out.push(["Intensitet", it.intensity.replace(/\s*\(af din makspuls\)/i, "")]);
      if (it.pause) out.push(["Pause", it.pause]);
      if (it.load) out.push(["Belastning", it.load]);
      return out.map(([l, v]) => `<span class="xchip"><b>${esc(l)}</b>${esc(v)}</span>`).join("");
    };

    const itemHtml = (it, idx) => {
      const n = it.warmup ? 1 : setCount(it.sets);
      const iv = isCond ? intervalOf(it) : null;
      const ps = pauseSec(it.pause);
      const v = it.video && it.video.url ? it.video : null;
      const alt = it.alt && it.alt.url ? it.alt : null;
      const vLabel = v && v.label && !it.name.toLowerCase().startsWith(v.label.toLowerCase()) ? v.label : "";
      const hr = hrText(it.intensity);
      return `
      <article class="ex${it.warmup ? " warm" : ""}" data-idx="${idx}">
        <div class="ex-head">
          <span class="ex-code">${it.warmup ? "🔥" : esc(it.code || "•")}</span>
          <div class="ex-title">
            <h4>${it.warmup ? "Opvarmning" : esc(tidy(it.name))}</h4>
            ${it.warmup ? `<p class="ex-note">${esc(it.name)} · ${esc(it.reps || "")}${it.intensity ? ` · ${esc(it.intensity)}` : ""}</p>` : ""}
            ${it.note ? `<p class="ex-note">${esc(cap(tidy(it.note)))}</p>` : ""}
          </div>
        </div>
        ${it.warmup ? "" : `<div class="xchips">${chips(it)}${hr ? `<span class="xchip hr"><b>Din puls</b>${esc(hr)}</span>` : ""}</div>`}
        ${v || alt || iv || (ps && !it.warmup) ? `<div class="ex-actions">
          ${v ? `<button class="btn btn-small btn-video" type="button" data-video="${esc(v.yt || "")}" data-url="${esc(v.url)}">▶ Video${vLabel ? `: ${esc(vLabel)}` : ""}</button>` : ""}
          ${alt && alt.url !== (v && v.url) ? `<button class="btn btn-small btn-ghost" type="button" data-video="${esc(alt.yt || "")}" data-url="${esc(alt.url)}">▶ ${esc(alt.label || "Alternativ video")}</button>` : ""}
          ${iv ? `<button class="btn btn-small btn-ghost" type="button" data-interval="${esc(JSON.stringify(iv))}">⏱ Intervaltimer ${esc(iv.label)}</button>` : ps && !it.warmup ? `<button class="btn btn-small btn-ghost" type="button" data-rest="${ps}">⏱ Pause ${esc(it.pause)}</button>` : ""}
        </div>` : ""}
        <div class="ex-video" hidden></div>
        ${k && n ? `
        <div class="ex-log">
          <div class="sets" role="group" aria-label="Sæt">${Array.from({ length: n }, (_, s) => `<button type="button" class="set" data-set="${s + 1}" aria-label="${it.warmup ? "Opvarmning klaret" : `Sæt ${s + 1}`}">${it.warmup ? "✓" : s + 1}</button>`).join("")}</div>
          ${isStrength && !it.warmup ? `<label class="kg"><input type="text" inputmode="decimal" maxlength="7" placeholder="–" data-kg aria-label="Vægt i kg"><span>kg</span></label>` : ""}
          <span class="last" data-last></span>
        </div>` : ""}
      </article>`;
    };

    const body = groups.map((g) => g.items.length > 1
      ? `<div class="superset">
          <p class="ss-head"><b>Supersæt ${g.items.map(([it]) => esc(it.code)).join(" + ")}</b> · skift mellem øvelserne</p>
          ${g.items.map(([it, idx]) => itemHtml(it, idx)).join("")}
        </div>`
      : itemHtml(...g.items[0])).join("");

    openSheet(`
      <p class="kicker" style="color:${c.color}">${esc(c.code || "")}${k ? ` · ${cap(longDate(pd(k)))}` : ""}${i >= 0 && tIdx.includes(i) ? ` · dag ${tIdx.indexOf(i) + 1} af ${tIdx.length}` : ""}</p>
      <h3>${esc(subTitle(b.title))}</h3>
      ${ds.length > 1 ? `<div class="date-switch">${ds.map((x) => `<button type="button" class="chip" aria-pressed="${x === k}" data-switch="${x}">${isDone(x) ? "✓ " : ""}${cap(longDate(pd(x)))}</button>`).join("")}</div>` : ""}
      ${k ? `<div class="wprog"><div class="wprog-bar"><i id="wBar"></i></div><span id="wCount"></span></div>` : ""}
      ${b.notes.map((n) => `<p class="info">${esc(n)}</p>`).join("")}
      ${isCond ? `<label class="hrmax"><span>Din makspuls</span><input type="text" inputmode="numeric" maxlength="3" placeholder="fx 200" id="hrInput" value="${esc(state.hrmax)}"><em>slag/min — så regner siden dine pulszoner ud</em></label>` : ""}
      ${isStrength ? `<p class="info subtle">Fokus på <b>kvalitet og tempo</b>. Tryk på et sæt, når det er taget — så starter pausen af sig selv.</p>` : ""}
      <div class="exlist">${body}</div>
      ${k ? `
      <div class="sheet-section">
        <p class="label">Noter til dagen</p>
        <textarea id="dayNote" placeholder="Hvordan gik det? Følelse, RIR, justeringer …"></textarea>
      </div>
      <div class="sheet-section">
        <button class="done-toggle" id="doneToggle" type="button"></button>
      </div>` : ""}`, c.color, true);

    const root = $("#sheetContent");
    if (!k) return;

    const lastKg = (name) => {
      const key = name.toLowerCase();
      for (let j = KEYS.indexOf(k) - 1; j >= 0; j--) {
        const e = state.log[KEYS[j]];
        const inf = dayInfo(j);
        if (!e || !e.ex || inf.type !== "train") continue;
        const bb = blockById(inf.blockId);
        if (!bb) continue;
        const ix = bb.items.findIndex((x) => x.name.toLowerCase() === key);
        if (ix >= 0 && e.ex[ix] && e.ex[ix].kg) return `Sidst ${e.ex[ix].kg} kg · ${shortDate(KEYS[j])}`;
      }
      return "";
    };

    const paint = () => {
      const e = entry(k);
      let total = 0, got = 0;
      $$(".ex", root).forEach((el) => {
        const idx = Number(el.dataset.idx);
        const x = (e.ex && e.ex[idx]) || {};
        const sets = $$(".set", el);
        total += sets.length;
        got += Math.min(x.s || 0, sets.length);
        sets.forEach((s, j) => s.setAttribute("aria-pressed", j < (x.s || 0)));
        el.classList.toggle("complete", sets.length > 0 && (x.s || 0) >= sets.length);
        const kg = $("[data-kg]", el);
        if (kg && document.activeElement !== kg) kg.value = x.kg || "";
        const last = $("[data-last]", el);
        if (last) last.textContent = lastKg(b.items[idx].name);
      });
      $("#wBar").style.width = `${total ? (got / total) * 100 : 0}%`;
      $("#wCount").textContent = `${got}/${total} sæt`;
      const dt = $("#doneToggle");
      dt.setAttribute("aria-pressed", e.done);
      dt.textContent = e.done ? "✓ Pas gennemført" : "Markér pas som gennemført";
      return { total, got };
    };
    $("#dayNote").value = entry(k).note || "";
    paint();

    const onClick = (ev) => {
      const sw = ev.target.closest("[data-switch]");
      if (sw) { openWorkout(blockId, sw.dataset.switch); return; }
      const set = ev.target.closest(".set");
      if (set) {
        const idx = Number(set.closest(".ex").dataset.idx);
        const e = entry(k); e.ex = e.ex || {};
        const x = e.ex[idx] || {};
        const n = Number(set.dataset.set);
        const wasOn = (x.s || 0) >= n;
        x.s = (x.s || 0) === n ? n - 1 : n;
        e.ex[idx] = x;
        putEntry(k, e);
        const { total, got } = paint();
        if (!e.done && total && got === total) {
          const e2 = entry(k); e2.done = true; putEntry(k, e2); paint();
          toast("Alle sæt klaret — pas gennemført 💪");
        }
        refresh();
        const it = b.items[idx];
        const ps = pauseSec(it.pause);
        if (!wasOn && ps && !it.warmup && !isCond && n < setCount(it.sets)) startRest(ps, tidy(it.name));
        return;
      }
      const vb = ev.target.closest("[data-video]");
      if (vb) {
        const box = $(".ex-video", vb.closest(".ex"));
        const id = vb.dataset.video;
        const key = id || vb.dataset.url;
        if (!box.hidden && box.dataset.id === key) { box.hidden = true; box.innerHTML = ""; return; }
        box.dataset.id = key;
        box.hidden = false;
        box.innerHTML = id
          ? `<div class="yt"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0&playsinline=1" title="Video til øvelsen" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>
             <a class="yt-link" href="${esc(vb.dataset.url)}" target="_blank" rel="noopener">Åbn på YouTube ↗</a>`
          : `<a class="yt-link" href="${esc(vb.dataset.url)}" target="_blank" rel="noopener">Åbn videoen ↗</a>`;
        return;
      }
      const rb = ev.target.closest("[data-rest]");
      if (rb) { startRest(Number(rb.dataset.rest), rb.closest(".ex").querySelector("h4").textContent); return; }
      const ib = ev.target.closest("[data-interval]");
      if (ib) {
        const iv = JSON.parse(ib.dataset.interval);
        closeSheet();
        $("#ivWork").value = iv.work; $("#ivRest").value = iv.rest; $("#ivRounds").value = iv.rounds;
        setMode("interval");
        setTimeout(() => $("#timer").scrollIntoView({ behavior: smooth() }), 320);
        toast("Timeren er klar — tryk Start");
        return;
      }
      if (ev.target.closest("#doneToggle")) {
        const e = entry(k); e.done = !e.done; putEntry(k, e); paint(); refresh();
        if (e.done) toast("Godt arbejde 💪");
      }
    };
    const onInput = (ev) => {
      if (ev.target.matches("[data-kg]")) {
        const idx = Number(ev.target.closest(".ex").dataset.idx);
        const e = entry(k); e.ex = e.ex || {};
        const x = e.ex[idx] || {};
        x.kg = ev.target.value.replace(/[^0-9.,]/g, "").slice(0, 7);
        e.ex[idx] = x; putEntry(k, e);
      } else if (ev.target.id === "dayNote") {
        const e = entry(k); e.note = ev.target.value.slice(0, 2000); putEntry(k, e);
      } else if (ev.target.id === "hrInput") {
        state.hrmax = ev.target.value.replace(/\D/g, "").slice(0, 3); save();
        $$(".ex", root).forEach((el) => {
          const it = b.items[Number(el.dataset.idx)];
          const hr = hrText(it.intensity);
          let chip = $(".xchip.hr", el);
          const xc = $(".xchips", el);
          if (!hr || !xc) { if (chip) chip.remove(); return; }
          if (!chip) { chip = document.createElement("span"); chip.className = "xchip hr"; xc.appendChild(chip); }
          chip.innerHTML = `<b>Din puls</b>${esc(hr)}`;
        });
      }
    };
    root.addEventListener("click", onClick);
    root.addEventListener("input", onInput);
    sheetCleanup = () => { root.removeEventListener("click", onClick); root.removeEventListener("input", onInput); };
  }

  $("#sheetContent").addEventListener("click", (e) => {
    const b = e.target.closest("[data-act], [data-pos]");
    if (!b) return;
    if (b.dataset.pos) { closeSheet(); choosePosition(b.dataset.pos); return; }
    if (b.dataset.act === "move-rest") {
      closeSheet();
      setEditing(true);
      $("#kalender").scrollIntoView({ behavior: smooth() });
    }
    if (b.dataset.act === "open-cat") {
      const p = prog();
      const bl = p && p.blocks.find((x) => x.cat === b.dataset.cat);
      if (bl) openBlock(bl.id);
      else { closeSheet(); $("#mit-program").scrollIntoView({ behavior: smooth() }); }
    }
  });
  const refresh = () => { renderCalendar(); renderToday(); renderMyProgram(); };

  /* ── Programmerne (forklaring) ────────────────────── */
  function renderSessions() {
    $("#sessions").innerHTML = C.sessions.map((s, i) => `
      <button class="session reveal" type="button" style="--c:${s.color};transition-delay:${i * 60}ms" data-s="${s.id}">
        <div class="session-top">
          <span class="session-code">${esc(s.code)}</span>
          <span class="session-letter" aria-hidden="true">${esc(s.code.includes(" ") ? s.code.split(" ").pop() : s.code[0])}</span>
        </div>
        <h3>${esc(s.name)}</h3>
        <p>${esc(s.about)}</p>
        <div class="tags">${s.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>
        <span class="more">Læs mere →</span>
      </button>`).join("");
  }
  $("#sessions").addEventListener("click", (e) => {
    const b = e.target.closest(".session");
    if (!b) return;
    const s = CAT[b.dataset.s];
    const ds = DAYS.map((_, i) => i).filter((i) => dayInfo(i).cat === s.id).map((i) => cap(longDate(DAYS[i])));
    openSheet(`
      <p class="kicker" style="color:${s.color}">${esc(s.code)}</p>
      <h3>${esc(s.name)}</h3>
      <div class="tags" style="margin:6px 0 16px">${s.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>
      <p class="about">${esc(s.about)}</p>
      <div class="sheet-section">
        <p class="label">Det skal du være skarp på</p>
        <ul class="tips">${s.tips.map((t, i) => `<li><b>${i + 1}</b><span>${esc(t)}</span></li>`).join("")}</ul>
      </div>
      ${ds.length ? `<p class="muted small" style="margin-top:16px">I din plan: ${ds.join(" · ")}</p>` : ""}
      <div class="sheet-section"><button class="btn btn-primary" type="button" data-act="open-cat" data-cat="${s.id}">${prog() ? "Se øvelserne i dit program →" : "Vælg position for at se øvelserne"}</button></div>`, s.color);
  });

  /* ── RIR ──────────────────────────────────────────── */
  const RIR_TEXT = [
    "Til grænsen — du kunne ikke have taget én gentagelse mere.",
    "Én tilbage i tanken. Meget hårdt, men teknikken holder.",
    "To tilbage. Hårdt og kontrolleret — det, der står ved de fleste øvelser i programmet (RIR 2-3).",
    "Tre tilbage. Solidt arbejde med plads til perfekt tempo.",
    "Fire tilbage. Som ved frivenderne (RIR 4+), hvor farten er det vigtigste.",
    "Fem eller flere tilbage. Let — opvarmningsniveau.",
  ];
  function renderRir() {
    const v = Number($("#rirInput").value);
    const total = 10;
    $("#rirReps").innerHTML = Array.from({ length: total }, (_, i) => `<i class="${i >= total - v ? "left" : ""}"></i>`).join("");
    $("#rirValue").textContent = `RIR ${v}${v === 5 ? "+" : ""}`;
    $("#rirText").textContent = RIR_TEXT[v];
  }
  $("#rirInput").addEventListener("input", renderRir);

  /* ── Tempo ────────────────────────────────────────── */
  const tempoInputs = $$("#tempoInputs input");
  const PHASES = ["Ned — bremsefasen", "Pause i bunden", "Op — løftet", "Pause i toppen"];
  tempoInputs.forEach((inp) => {
    inp.addEventListener("input", () => {
      inp.value = inp.value.toUpperCase().replace(/[^0-9X]/g, "").slice(0, 1);
      if (inp.value) { const nx = tempoInputs[tempoInputs.indexOf(inp) + 1]; if (nx) nx.focus(); }
    });
    inp.addEventListener("focus", () => inp.select());
  });
  let tempoRaf = 0;
  function playTempo() {
    cancelAnimationFrame(tempoRaf);
    const secs = tempoInputs.map((i) => (i.value === "X" ? 0.45 : Number(i.value || 0)));
    const seq = [];
    for (let r = 0; r < 3; r++) secs.forEach((s, p) => { if (s > 0) seq.push({ p, s, r }); });
    if (!seq.length) return;
    const bar = $("#tempoBar"), track = bar.parentElement;
    const top = 12, bottom = () => track.clientHeight - 12 - bar.offsetHeight;
    const btn = $("#tempoPlay");
    btn.disabled = true;
    let k = 0, t0 = performance.now();
    const step = (now) => {
      const cur = seq[k];
      const el = (now - t0) / 1000;
      const f = Math.min(1, el / cur.s);
      const ease = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;
      let pos;
      if (cur.p === 0) pos = ease; else if (cur.p === 1) pos = 1; else if (cur.p === 2) pos = 1 - ease; else pos = 0;
      bar.style.transform = `translateY(${pos * (bottom() - top)}px)`;
      tempoInputs.forEach((inp, j) => inp.classList.toggle("active", j === cur.p));
      $("#tempoPhase").textContent = `${PHASES[cur.p]} · gentagelse ${cur.r + 1}/3`;
      $("#tempoCount").textContent = tempoInputs[cur.p].value === "X" ? "X" : Math.min(cur.s, Math.floor(el) + 1);
      if (f >= 1) { k++; t0 = now; }
      if (k < seq.length) tempoRaf = requestAnimationFrame(step);
      else {
        btn.disabled = false;
        tempoInputs.forEach((inp) => inp.classList.remove("active"));
        $("#tempoPhase").textContent = "Færdig — sådan skal det føles";
        $("#tempoCount").textContent = "✓";
        bar.style.transform = "translateY(0)";
      }
    };
    tempoRaf = requestAnimationFrame(step);
  }
  $("#tempoPlay").addEventListener("click", playTempo);

  /* ── Lyd og skærmlås ──────────────────────────────── */
  let audio = null;
  function beep(freq = 880, dur = 0.12, vol = 0.25) {
    if (!state.sound) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === "suspended") audio.resume();
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = "sine"; o.frequency.value = freq || 440;
      g.gain.setValueAtTime(vol, audio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
      o.connect(g).connect(audio.destination);
      o.start(); o.stop(audio.currentTime + dur + 0.02);
    } catch { /* ingen lyd */ }
  }
  const buzz = (p) => { if (state.sound && navigator.vibrate) navigator.vibrate(p); };
  let wake = null;
  const wakeUsers = new Set();
  async function wakeOn(who) { wakeUsers.add(who); try { if ("wakeLock" in navigator && !wake) { wake = await navigator.wakeLock.request("screen"); wake.addEventListener("release", () => { wake = null; }); } } catch { /* ok */ } }
  function wakeOff(who) { wakeUsers.delete(who); if (!wakeUsers.size) { try { wake && wake.release(); } catch { /* ok */ } wake = null; } }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && wakeUsers.size && !wake) wakeOn([...wakeUsers][0]); });
  const fmt = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

  /* ── Flydende pauseur (fra øvelserne) ─────────────── */
  const RT = { endAt: 0, total: 0, raf: 0, active: false, lastBeep: -1, hideT: 0 };
  function startRest(sec, label) {
    stopRest(true);
    clearTimeout(RT.hideT);
    beep(0, 0.001, 0.0001);
    RT.total = sec * 1000; RT.endAt = Date.now() + RT.total; RT.active = true; RT.lastBeep = -1;
    const pill = $("#restPill");
    $("#rpLabel").textContent = label ? `Pause · ${label}` : "Pause";
    pill.hidden = false; pill.classList.remove("finished");
    requestAnimationFrame(() => pill.classList.add("show"));
    wakeOn("rest");
    const tick = () => {
      if (!RT.active) return;
      const left = RT.endAt - Date.now();
      const s = Math.ceil(left / 1000);
      if (left > 0 && s <= 3 && s !== RT.lastBeep) { RT.lastBeep = s; beep(660, 0.1); }
      $("#rpTime").textContent = fmt(left);
      $("#rpBar").style.width = `${Math.max(0, Math.min(100, (left / RT.total) * 100))}%`;
      if (left <= 0) {
        RT.active = false; wakeOff("rest");
        beep(1046, 0.5, 0.35); buzz([300, 120, 300]);
        pill.classList.add("finished");
        $("#rpLabel").textContent = "Næste sæt!";
        $("#rpTime").textContent = "0:00";
        RT.hideT = setTimeout(() => { if (!RT.active) hideRest(); }, 4000);
        return;
      }
      RT.raf = requestAnimationFrame(tick);
    };
    tick();
  }
  function hideRest() { const p = $("#restPill"); p.classList.remove("show"); setTimeout(() => { if (!RT.active && !p.classList.contains("show")) p.hidden = true; }, 300); }
  function stopRest(silent) { if (RT.active) { RT.active = false; cancelAnimationFrame(RT.raf); wakeOff("rest"); } if (!silent) hideRest(); }
  $("#rpStop").addEventListener("click", () => stopRest());
  $("#rpPlus").addEventListener("click", () => { if (RT.active) { RT.endAt += 15000; RT.total += 15000; } });

  /* ── Timer-sektionen ──────────────────────────────── */
  const PRESETS = [60, 90, 120, 180];
  const DIAL = 2 * Math.PI * 96;
  const T = { mode: "pause", pauseLen: 120, running: false, paused: false, phases: [], idx: 0, endAt: 0, left: 120000, raf: 0, lastBeep: -1 };
  const clampInt = (v, lo, hi, d) => { const x = parseInt(v, 10); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };
  const ivVals = () => [clampInt($("#ivWork").value, 5, 900, 30), clampInt($("#ivRest").value, 0, 900, 30), clampInt($("#ivRounds").value, 1, 50, 8)];
  function buildPhases() {
    if (T.mode === "pause") return [{ type: "pause", ms: T.pauseLen * 1000, label: "Pause" }];
    const [w, r, n] = ivVals();
    const ph = [{ type: "prep", ms: 10000, label: "Gør klar", round: 0, n }];
    for (let i = 1; i <= n; i++) {
      ph.push({ type: "work", ms: w * 1000, label: "Arbejde", round: i, n });
      if (r > 0 && i < n) ph.push({ type: "rest", ms: r * 1000, label: "Pause", round: i, n });
    }
    return ph;
  }
  function paintTimer(ph, leftMs) {
    const card = $(".timer-card");
    card.dataset.phase = T.running || leftMs === 0 ? ph.type : "";
    $("#dialPhase").textContent = ph.label;
    $("#dialTime").textContent = fmt(leftMs);
    $("#dialSub").innerHTML = ph.round ? `Runde ${ph.round} af ${ph.n}` : ph.type === "prep" ? `${ph.n} runder` : "&nbsp;";
    $("#dialRing").style.strokeDasharray = DIAL;
    $("#dialRing").style.strokeDashoffset = DIAL * (1 - leftMs / ph.ms);
    card.classList.toggle("ending", T.running && leftMs <= 3000);
    card.classList.toggle("running", T.running);
  }
  function tick() {
    const now = Date.now();
    let ph = T.phases[T.idx];
    let left = T.endAt - now;
    const sec = Math.ceil(left / 1000);
    if (left > 0 && sec <= 3 && sec !== T.lastBeep) { T.lastBeep = sec; beep(660, 0.1); }
    if (left <= 0) {
      T.idx++;
      T.lastBeep = -1;
      if (T.idx >= T.phases.length) {
        T.running = false;
        beep(1046, 0.5, 0.35); buzz([300, 120, 300]);
        const card = $(".timer-card");
        card.dataset.phase = "done";
        $("#dialPhase").textContent = "Færdig";
        $("#dialTime").textContent = "0:00";
        $("#dialSub").textContent = T.mode === "pause" ? "Næste sæt!" : "Godt kæmpet";
        $("#dialRing").style.strokeDashoffset = DIAL;
        card.classList.remove("running", "ending");
        $("#timerStart").textContent = "Start igen";
        T.idx = 0; T.left = T.phases[0].ms; T.paused = false;
        wakeOff("timer");
        return;
      }
      ph = T.phases[T.idx];
      T.endAt = now + ph.ms + left;
      left = T.endAt - now;
      beep(ph.type === "work" ? 988 : 523, 0.3, 0.3); buzz(ph.type === "work" ? [200, 80, 200] : 250);
    }
    paintTimer(ph, left);
    T.raf = requestAnimationFrame(tick);
  }
  function startStop() {
    if (T.running) {
      T.running = false; cancelAnimationFrame(T.raf);
      T.left = T.endAt - Date.now();
      T.paused = true;
      $("#timerStart").textContent = "Fortsæt";
      paintTimer(T.phases[T.idx], T.left);
      wakeOff("timer");
      return;
    }
    if (!T.paused) { T.phases = buildPhases(); T.idx = 0; T.left = T.phases[0].ms; }
    beep(0, 0.001, 0.0001);
    T.running = true; T.paused = false; T.lastBeep = -1;
    T.endAt = Date.now() + T.left;
    $("#timerStart").textContent = "Pause";
    wakeOn("timer");
    T.raf = requestAnimationFrame(tick);
  }
  function resetTimer() {
    wakeOff("timer");
    T.running = false; T.paused = false; cancelAnimationFrame(T.raf);
    T.phases = buildPhases(); T.idx = 0; T.left = T.phases[0].ms;
    $("#timerStart").textContent = "Start";
    paintTimer(T.phases[0], T.left);
    $(".timer-card").dataset.phase = "";
    updateIvSummary();
  }
  function setMode(m) {
    T.mode = m;
    $$(".tab").forEach((t) => { const on = t.dataset.mode === m; t.classList.toggle("active", on); t.setAttribute("aria-selected", on); });
    $("#pauseSettings").hidden = m !== "pause";
    $("#intervalSettings").hidden = m !== "interval";
    resetTimer();
  }
  function renderPresets() {
    $("#pausePresets").innerHTML = PRESETS.map((s) => `<button type="button" class="chip" aria-pressed="${T.pauseLen === s}" data-s="${s}">${fmt(s * 1000)}</button>`).join("");
  }
  function updateIvSummary() {
    const [w, r, n] = ivVals();
    $("#ivSummary").textContent = `${n} × ${w} s arbejde / ${r} s pause · i alt ${fmt((n * w + (n - 1) * r) * 1000)} (+10 s til at gøre klar)`;
    $$(".preset-iv").forEach((b) => b.setAttribute("aria-pressed", b.dataset.iv === `${w},${r},${n}`));
  }
  $("#pausePresets").addEventListener("click", (e) => {
    const b = e.target.closest(".chip"); if (!b) return;
    T.pauseLen = Number(b.dataset.s); renderPresets(); resetTimer();
  });
  $$(".stepper [data-adj]").forEach((b) => b.addEventListener("click", () => {
    const adj = Number(b.dataset.adj);
    if (T.running && T.mode === "pause") {
      T.endAt = Math.max(Date.now() + 1000, T.endAt + adj * 1000);
      T.phases[0].ms = Math.max(T.phases[0].ms + adj * 1000, T.endAt - Date.now());
      return;
    }
    T.pauseLen = Math.min(600, Math.max(15, T.pauseLen + adj)); renderPresets(); resetTimer();
  }));
  $$(".preset-iv").forEach((b) => b.addEventListener("click", () => {
    const [w, r, n] = b.dataset.iv.split(",");
    $("#ivWork").value = w; $("#ivRest").value = r; $("#ivRounds").value = n;
    if (!T.running) resetTimer();
  }));
  ["#ivWork", "#ivRest", "#ivRounds"].forEach((s) => $(s).addEventListener("input", () => { if (!T.running) resetTimer(); }));
  $$(".tab").forEach((t) => t.addEventListener("click", () => setMode(t.dataset.mode)));
  $("#timerStart").addEventListener("click", startStop);
  $("#timerReset").addEventListener("click", resetTimer);
  $("#soundToggle").checked = state.sound !== false;
  $("#soundToggle").addEventListener("change", (e) => { state.sound = e.target.checked; save(); });

  /* ── Del / kontakt / nulstil ──────────────────────── */
  $("#shareBtn").addEventListener("click", async () => {
    const data = { title: `${C.club ? C.club + " · " : ""}Juletræning 2026`, text: "Juleprogrammerne fra Rasmus — 19. december til 3. januar", url: location.origin + location.pathname };
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(data.url); toast("Link kopieret"); }
    } catch { /* annulleret */ }
  });
  $("#coachName").textContent = C.coach.name;
  $("#footCoach").textContent = C.coach.name;
  if (C.coach.contact) { const cb = $("#contactBtn"); cb.href = C.coach.contact; cb.hidden = false; }
  $("#resetAll").addEventListener("click", () => {
    if (!confirm("Slet din position, dine fridage og din træningslog på denne enhed?")) return;
    state = defaults(); save(); renderRestLen(); renderEverything(); toast("Nulstillet");
  });

  /* ── Navigation: aktiv sektion ────────────────────── */
  const navLinks = $$(".topnav a, .tabbar a");
  const secIO = new IntersectionObserver((ents) => {
    ents.forEach((en) => {
      if (!en.isIntersecting) return;
      navLinks.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${en.target.id}`));
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  $$("main section[id]").forEach((s) => secIO.observe(s));

  /* ── Reveal ───────────────────────────────────────── */
  const revIO = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); revIO.unobserve(en.target); } }), { threshold: 0.12 });
  const observeReveals = () => $$(".reveal:not(.in)").forEach((el) => revIO.observe(el));

  /* ── Sne ──────────────────────────────────────────── */
  (function snow() {
    if (reduced()) return;
    const cv = $("#snow"), ctx = cv.getContext("2d");
    let W, H, flakes, dpr;
    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = cv.width = innerWidth * dpr; H = cv.height = innerHeight * dpr;
      const count = Math.round(Math.min(90, innerWidth / 14));
      flakes = Array.from({ length: count }, () => ({ x: Math.random() * W, y: Math.random() * H, r: (Math.random() * 1.8 + 0.5) * dpr, s: (Math.random() * 0.5 + 0.25) * dpr, w: Math.random() * Math.PI * 2, o: Math.random() * 0.5 + 0.25 }));
    };
    resize(); addEventListener("resize", resize);
    const draw = () => {
      if (document.visibilityState === "visible") {
        ctx.clearRect(0, 0, W, H);
        for (const f of flakes) {
          f.y += f.s; f.w += 0.01; f.x += Math.sin(f.w) * 0.3 * dpr;
          if (f.y > H + 5) { f.y = -5; f.x = Math.random() * W; }
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255,255,255,${f.o})`; ctx.fill();
        }
      }
      requestAnimationFrame(draw);
    };
    draw();
  })();

  /* ── Start ────────────────────────────────────────── */
  function renderEverything() { renderPositions(); renderMyProgram(); renderCalendar(); renderToday(); }
  renderRestLen();
  renderEverything();
  renderSessions();
  renderRir();
  renderPresets();
  setMode("pause");
  observeReveals();
})();
