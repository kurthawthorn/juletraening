(() => {
  "use strict";
  const C = window.RH;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));

  /* ── Datoer ───────────────────────────────────────── */
  const pd = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const WD = ["søndag", "mandag", "tirsdag", "onsdag", "torsdag", "fredag", "lørdag"];
  const MO = ["januar", "februar", "marts", "april", "maj", "juni", "juli", "august", "september", "oktober", "november", "december"];
  const MO_S = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
  const longDate = (d) => `${WD[d.getDay()]} ${d.getDate()}. ${MO[d.getMonth()]}`;

  const START = pd(C.program.start);
  const END = pd(C.program.end);
  const DAYS = [];
  for (let d = START; d <= END; d = addDays(d, 1)) DAYS.push(d);
  const N = DAYS.length;

  const TODAY = (() => {
    const q = new URLSearchParams(location.search).get("dato");
    if (q && /^\d{4}-\d{2}-\d{2}$/.test(q)) return pd(q);
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  })();
  const TODAY_ISO = iso(TODAY);
  const todayIdx = DAYS.findIndex((d) => iso(d) === TODAY_ISO);

  /* ── Lager ────────────────────────────────────────── */
  const KEY = "rh-juletraening-2026";
  const defaults = () => ({ position: null, rest: { start: C.rest.start, len: C.rest.len }, log: {}, sound: true });
  let state;
  try { state = Object.assign(defaults(), JSON.parse(localStorage.getItem(KEY) || "{}")); }
  catch { state = defaults(); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* privat tilstand */ } };

  const restStartIdx = () => {
    const i = DAYS.findIndex((d) => iso(d) === state.rest.start);
    return Math.max(0, Math.min(i < 0 ? 0 : i, N - state.rest.len));
  };
  const isRestIdx = (i) => { const s = restStartIdx(); return i >= s && i < s + state.rest.len; };
  const trainingIdx = () => DAYS.map((_, i) => i).filter((i) => !isRestIdx(i));
  const entry = (k) => state.log[k] || { done: false, sessions: [], note: "" };
  const setEntry = (k, e) => {
    if (!e.done && !e.sessions.length && !e.note) delete state.log[k];
    else state.log[k] = e;
    save();
  };
  const sessionById = (id) => C.sessions.find((s) => s.id === id);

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
      <path class="court-goal" d="M42.5 0.5 V-2 H57.5 V0.5"/>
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
    renderMyProgram();
  }
  $("#positions").addEventListener("click", (e) => {
    const b = e.target.closest(".pos");
    if (!b) return;
    const was = state.position;
    state.position = b.dataset.id;
    save();
    renderPositions();
    renderToday();
    if (was !== state.position) {
      const mp = $("#myProgram");
      setTimeout(() => mp.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" }), 60);
    }
  });

  function programLink(p, cls = "btn btn-primary") {
    if (p.url) {
      return `<a class="${cls}" href="${esc(p.url)}" target="_blank" rel="noopener">Åbn programmet for ${esc(p.name.toLowerCase())}
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M9 7h8v8"/></svg></a>`;
    }
    return `<span class="${cls} disabled" aria-disabled="true">Linket kommer snart</span>`;
  }

  function renderMyProgram() {
    const box = $("#myProgram");
    const p = C.positions.find((x) => x.id === state.position);
    if (!p) { box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = `
      <div>
        <p class="kicker">Dit program</p>
        <h3>Juleprogram · ${esc(p.name)}</h3>
        <ul>
          <li>Træningsoversigt over de enkelte dage øverst i programmet</li>
          <li>Videoer til øvelserne</li>
          <li>Overhold sæt, gentagelser, pauser og RIR</li>
        </ul>
      </div>
      <div>
        ${programLink(p)}
        <p class="link-note">Åbner i Google Sheets</p>
      </div>`;
  }

  /* ── I dag ────────────────────────────────────────── */
  function renderToday() {
    const card = $("#todayCard");
    const tIdx = trainingIdx();
    const doneCount = tIdx.filter((i) => entry(iso(DAYS[i])).done).length;
    const p = C.positions.find((x) => x.id === state.position);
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
      text = `Juletræningen er slut. Du loggede ${doneCount} af ${tIdx.length} træningsdage som gennemført.`;
      actions = `<a class="btn btn-ghost btn-small" href="#kalender">Se mit forløb</a>`;
    } else if (isRestIdx(todayIdx)) {
      const n = todayIdx - restStartIdx() + 1;
      badge = "❄ Fridag"; color = "var(--ice)";
      big = `Fridag ${n} af ${state.rest.len}`;
      text = "Ingen træning i dag. Restituér fysisk og mentalt — det er en del af programmet.";
      actions = `<a class="btn btn-ghost btn-small" href="#kalender">Se kalenderen</a><a class="btn btn-ghost btn-small" href="#restitution">Restitution</a>`;
    } else {
      const n = tIdx.indexOf(todayIdx) + 1;
      const e = entry(TODAY_ISO);
      badge = e.done ? "✓ Gennemført" : "Træningsdag"; color = e.done ? "var(--green)" : "var(--red)";
      big = `Dag ${n} af ${tIdx.length}`;
      text = e.done
        ? `Stærkt! Dagens træning er logget${e.sessions.length ? `: ${e.sessions.map((id) => sessionById(id)?.code).filter(Boolean).join(", ")}` : ""}.`
        : `Se dagens pas i træningsoversigten øverst i ${p ? `programmet for ${p.name.toLowerCase()}` : "dit program"}. Fokus på kvalitet og tempo.`;
      actions = `${p && p.url ? `<a class="btn btn-primary btn-small" href="${esc(p.url)}" target="_blank" rel="noopener">Åbn mit program</a>` : `<a class="btn btn-primary btn-small" href="#mit-program">${p ? "Mit program" : "Vælg position"}</a>`}
        <button class="btn btn-ghost btn-small" type="button" data-open-day="${TODAY_ISO}">${e.done ? "Ret log" : "Log dagens træning"}</button>`;
    }

    const dots = DAYS.map((d, i) => {
      const cls = [isRestIdx(i) ? "rest" : "", entry(iso(d)).done && !isRestIdx(i) ? "done" : "", i === todayIdx ? "now" : ""].join(" ").trim();
      return `<i class="${cls}" title="${d.getDate()}. ${MO_S[d.getMonth()]}"></i>`;
    }).join("");

    card.style.setProperty("--tc", color);
    card.innerHTML = `
      <div class="today-top">
        <span class="today-date">I dag · ${longDate(TODAY).replace(/^./, (c) => c.toUpperCase())}${hol ? ` · <span class="holiday">${esc(hol)}</span>` : ""}</span>
        <span class="badge" style="color:${color}">${badge}</span>
      </div>
      <div class="today-big">${big}</div>
      <p class="today-text">${text}</p>
      <div class="today-dots" aria-hidden="true">${dots}</div>
      <div class="today-actions">${actions}</div>`;
    $("#statRest").textContent = state.rest.len;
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
      const k = iso(d);
      const rest = isRestIdx(i);
      const e = entry(k);
      const cls = ["day", rest ? "rest" : "", !rest && e.done ? "done" : "", i === todayIdx ? "today" : "", d < TODAY ? "past" : ""].filter(Boolean).join(" ");
      const hol = C.holidays[k];
      const icons = !rest ? e.sessions.map((id) => `<i style="background:${sessionById(id)?.color || "#fff"}"></i>`).join("") : "";
      const label = `${longDate(d)}${hol ? `, ${hol}` : ""}: ${rest ? "fridag" : e.done ? "træning gennemført" : "træningsdag"}`;
      return `<button class="${cls}" type="button" data-k="${k}" data-i="${i}" aria-label="${esc(label)}">
        <span><span class="day-num">${d.getDate()}</span> <span class="day-mon">${MO_S[d.getMonth()]}</span></span>
        ${hol ? `<span class="day-hol">${esc(hol)}</span>` : ""}
        <span class="day-icons">${icons}</span>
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
      state.rest.start = iso(DAYS[i]);
      save(); renderAll();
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
    save(); renderRestLen(); renderAll();
  });
  $("#editRestBtn").addEventListener("click", () => setEditing(!editing));
  $("#restDone").addEventListener("click", () => { setEditing(false); toast("Dine fridage er gemt"); });
  $("#restReset").addEventListener("click", () => {
    state.rest = { start: C.rest.start, len: C.rest.len };
    save(); renderRestLen(); renderAll(); toast("Rasmus' plan er gendannet");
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
    const tIdx = trainingIdx();
    const done = tIdx.filter((i) => entry(iso(DAYS[i])).done).length;
    $("#progDone").textContent = done;
    $("#progTotal").textContent = `af ${tIdx.length} dage`;
    const circ = 2 * Math.PI * 52;
    $("#progRing").style.strokeDasharray = circ;
    $("#progRing").style.strokeDashoffset = circ * (1 - (tIdx.length ? done / tIdx.length : 0));

    const counts = Object.fromEntries(C.sessions.map((s) => [s.id, 0]));
    tIdx.forEach((i) => entry(iso(DAYS[i])).sessions.forEach((id) => { if (id in counts) counts[id]++; }));
    const max = Math.max(1, ...Object.values(counts));
    $("#typeBars").innerHTML = C.sessions.map((s) => `
      <li><span>${esc(s.code)}</span><span>${counts[s.id]}</span>
        <span class="bar"><i style="width:${(counts[s.id] / max) * 100}%;background:${s.color}"></i></span></li>`).join("");
  }

  /* ── Ark ──────────────────────────────────────────── */
  let lastFocus = null;
  function openSheet(html, accent) {
    lastFocus = document.activeElement;
    const sh = $("#sheet"), bd = $("#sheetBackdrop");
    $("#sheetContent").innerHTML = html;
    sh.style.setProperty("--c", accent || "var(--ice)");
    sh.hidden = false; bd.hidden = false;
    requestAnimationFrame(() => { sh.classList.add("open"); bd.classList.add("open"); });
    document.body.style.overflow = "hidden";
    setTimeout(() => $("#sheetClose").focus(), 50);
  }
  function closeSheet() {
    const sh = $("#sheet"), bd = $("#sheetBackdrop");
    sh.classList.remove("open"); bd.classList.remove("open");
    document.body.style.overflow = "";
    setTimeout(() => { sh.hidden = true; bd.hidden = true; }, 300);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  $("#sheetClose").addEventListener("click", closeSheet);
  $("#sheetBackdrop").addEventListener("click", closeSheet);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#sheet").hidden) closeSheet(); });

  function openDay(k) {
    const i = DAYS.findIndex((d) => iso(d) === k);
    if (i < 0) return;
    const d = DAYS[i];
    const hol = C.holidays[k];
    if (isRestIdx(i)) {
      openSheet(`
        <p class="kicker">${hol ? esc(hol) : "Fridag"}</p>
        <h3>${longDate(d)}</h3>
        <div class="rest-msg">
          <div class="big">❄</div>
          <p>Fridag ${i - restStartIdx() + 1} af ${state.rest.len}. Hold helt fri fra træning, og få restitueret både fysisk og mentalt.</p>
          <button class="btn btn-ghost" type="button" data-act="move-rest">Flyt mine fridage</button>
        </div>`);
      return;
    }
    const tIdx = trainingIdx();
    openSheet(`
      <p class="kicker">Træningsdag ${tIdx.indexOf(i) + 1} af ${tIdx.length}${hol ? ` · ${esc(hol)}` : ""}</p>
      <h3>${longDate(d)}</h3>
      <div class="sheet-section">
        <p class="label">Hvad trænede du?</p>
        <div class="pick-grid" id="pickGrid"></div>
      </div>
      <div class="sheet-section">
        <p class="label">Noter</p>
        <textarea id="dayNote" placeholder="Hvordan gik det? Vægte, følelse, RIR …"></textarea>
      </div>
      <div class="sheet-section">
        <button class="done-toggle" id="doneToggle" type="button"></button>
      </div>`);
    const paint = () => {
      const e = entry(k);
      $("#pickGrid").innerHTML = C.sessions.map((s) => `
        <button class="pick" type="button" style="--c:${s.color}" aria-pressed="${e.sessions.includes(s.id)}" data-s="${s.id}">
          <i></i>${esc(s.code)}</button>`).join("");
      const dt = $("#doneToggle");
      dt.setAttribute("aria-pressed", e.done);
      dt.innerHTML = e.done ? "✓ Gennemført" : "Markér dagen som gennemført";
    };
    paint();
    $("#dayNote").value = entry(k).note || "";
    $("#pickGrid").addEventListener("click", (ev) => {
      const b = ev.target.closest(".pick");
      if (!b) return;
      const e = entry(k);
      const s = new Set(e.sessions);
      s.has(b.dataset.s) ? s.delete(b.dataset.s) : s.add(b.dataset.s);
      e.sessions = C.sessions.map((x) => x.id).filter((id) => s.has(id));
      if (e.sessions.length && !e.done) e.done = true;
      setEntry(k, e); paint(); refresh();
    });
    $("#dayNote").addEventListener("input", (ev) => {
      const e = entry(k); e.note = ev.target.value.slice(0, 1000); setEntry(k, e);
    });
    $("#doneToggle").addEventListener("click", () => {
      const e = entry(k); e.done = !e.done; setEntry(k, e); paint(); refresh();
      if (e.done) toast("Godt arbejde 💪");
    });
  }
  $("#sheetContent").addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    if (b.dataset.act === "move-rest") {
      closeSheet();
      setEditing(true);
      $("#kalender").scrollIntoView({ behavior: "smooth" });
    }
    if (b.dataset.act === "log-today") { closeSheet(); setTimeout(() => openDay(TODAY_ISO), 320); }
    if (b.dataset.act === "timer") { closeSheet(); setMode("interval"); $("#timer").scrollIntoView({ behavior: "smooth" }); }
  });
  const refresh = () => { renderCalendar(); renderToday(); };

  /* ── Programmerne ─────────────────────────────────── */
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
    const s = sessionById(b.dataset.s);
    const canLog = todayIdx >= 0 && !isRestIdx(todayIdx);
    openSheet(`
      <p class="kicker" style="color:${s.color}">${esc(s.code)}</p>
      <h3>${esc(s.name)}</h3>
      <div class="tags" style="margin:6px 0 16px">${s.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>
      <p class="about">${esc(s.about)}</p>
      <div class="sheet-section">
        <p class="label">Det skal du være skarp på</p>
        <ul class="tips">${s.tips.map((t, i) => `<li><b>${i + 1}</b><span>${esc(t)}</span></li>`).join("")}</ul>
      </div>
      <div class="sheet-section" style="display:flex;gap:10px;flex-wrap:wrap">
        ${s.kind === "kondition" ? `<button class="btn btn-ghost" type="button" data-act="timer">Åbn intervaltimer</button>` : ""}
        ${canLog ? `<button class="btn btn-primary" type="button" data-act="log-today">Log i dag</button>` : ""}
      </div>
      <p class="muted small" style="margin-top:14px">Sæt, gentagelser, pauser og øvelser står i dit positionsprogram.</p>`, s.color);
  });

  /* ── RIR ──────────────────────────────────────────── */
  const RIR_TEXT = [
    "Til grænsen — du kunne ikke have taget én gentagelse mere.",
    "Én tilbage i tanken. Meget hårdt, men teknikken holder.",
    "To tilbage. Hårdt og kontrolleret — ofte det, der står i programmet.",
    "Tre tilbage. Solidt arbejde med plads til perfekt tempo.",
    "Fire tilbage. Moderat — vægten kan sandsynligvis gå lidt op.",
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
  const PHASES = ["Excentrisk — ned/bremse", "Pause i bunden", "Koncentrisk — op/løft", "Pause i toppen"];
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

  /* ── Timer ────────────────────────────────────────── */
  const PRESETS = [45, 60, 90, 120, 180];
  const DIAL = 2 * Math.PI * 96;
  const T = { mode: "pause", pauseLen: 90, running: false, paused: false, phases: [], idx: 0, endAt: 0, left: 90000, raf: 0, lastBeep: -1, wake: null };
  let audio = null;
  const fmt = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  function beep(freq = 880, dur = 0.12, vol = 0.25) {
    if (!state.sound) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = "sine"; o.frequency.value = freq;
      g.gain.setValueAtTime(vol, audio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
      o.connect(g).connect(audio.destination);
      o.start(); o.stop(audio.currentTime + dur + 0.02);
    } catch { /* ingen lyd */ }
  }
  const buzz = (p) => { if (state.sound && navigator.vibrate) navigator.vibrate(p); };
  async function wakeOn() { try { if ("wakeLock" in navigator && !T.wake) { T.wake = await navigator.wakeLock.request("screen"); T.wake.addEventListener("release", () => { T.wake = null; }); } } catch { /* ok */ } }
  function wakeOff() { try { T.wake && T.wake.release(); } catch { /* ok */ } T.wake = null; }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && T.running) wakeOn(); });

  function buildPhases() {
    if (T.mode === "pause") return [{ type: "pause", ms: T.pauseLen * 1000, label: "Pause" }];
    const w = clampInt($("#ivWork").value, 5, 600, 30), r = clampInt($("#ivRest").value, 0, 600, 30), n = clampInt($("#ivRounds").value, 1, 50, 8);
    const ph = [{ type: "prep", ms: 10000, label: "Gør klar", round: 0, n }];
    for (let i = 1; i <= n; i++) {
      ph.push({ type: "work", ms: w * 1000, label: "Arbejde", round: i, n });
      if (r > 0 && i < n) ph.push({ type: "rest", ms: r * 1000, label: "Pause", round: i, n });
    }
    return ph;
  }
  const clampInt = (v, lo, hi, d) => { const x = parseInt(v, 10); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };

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
        $(".timer-card").dataset.phase = "done";
        $("#dialPhase").textContent = "Færdig";
        $("#dialTime").textContent = "0:00";
        $("#dialSub").textContent = T.mode === "pause" ? "Næste sæt!" : "Godt kæmpet";
        $("#dialRing").style.strokeDashoffset = DIAL;
        $(".timer-card").classList.remove("running", "ending");
        $("#timerStart").textContent = "Start igen";
        T.idx = 0; T.left = T.phases[0].ms;
        wakeOff();
        return;
      }
      ph = T.phases[T.idx];
      T.endAt = now + ph.ms + left; // bær overskydende tid med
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
      wakeOff();
      return;
    }
    if (!T.paused) { T.phases = buildPhases(); T.idx = 0; T.left = T.phases[0].ms; }
    beep(0, 0.001, 0.0001); // lås lyd op på iOS
    T.running = true; T.paused = false; T.lastBeep = -1;
    T.endAt = Date.now() + T.left;
    $("#timerStart").textContent = "Pause";
    wakeOn();
    T.raf = requestAnimationFrame(tick);
  }
  function resetTimer() {
    T.running = false; T.paused = false; cancelAnimationFrame(T.raf); wakeOff();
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
    $("#pausePresets").innerHTML = PRESETS.map((s) => `<button type="button" class="chip" aria-pressed="${T.pauseLen === s}" data-s="${s}">${s < 60 ? `${s} s` : fmt(s * 1000)}</button>`).join("");
  }
  function updateIvSummary() {
    const w = clampInt($("#ivWork").value, 5, 600, 30), r = clampInt($("#ivRest").value, 0, 600, 30), n = clampInt($("#ivRounds").value, 1, 50, 8);
    $("#ivSummary").textContent = `${n} × ${w} s arbejde / ${r} s pause · i alt ${fmt((n * w + (n - 1) * r) * 1000)} (+10 s til at gøre klar)`;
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
  ["#ivWork", "#ivRest", "#ivRounds"].forEach((s) => $(s).addEventListener("input", () => { if (!T.running) resetTimer(); }));
  $$(".tab").forEach((t) => t.addEventListener("click", () => setMode(t.dataset.mode)));
  $("#timerStart").addEventListener("click", startStop);
  $("#timerReset").addEventListener("click", resetTimer);
  $("#soundToggle").checked = state.sound !== false;
  $("#soundToggle").addEventListener("change", (e) => { state.sound = e.target.checked; save(); });

  /* ── Del / kontakt / nulstil ──────────────────────── */
  $("#shareBtn").addEventListener("click", async () => {
    const data = { title: "Juletræning 2026", text: "Juleprogrammerne fra Rasmus — 19. december til 3. januar", url: location.origin + location.pathname };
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
    state = defaults(); save(); renderRestLen(); renderAll(); renderPositions(); toast("Nulstillet");
  });

  /* ── Navigation: aktiv sektion ────────────────────── */
  const navLinks = $$('.topnav a, .tabbar a');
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
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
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
  function renderAll() { renderCalendar(); renderToday(); }
  renderPositions();
  renderRestLen();
  renderAll();
  renderSessions();
  renderRir();
  renderPresets();
  setMode("pause");
  observeReveals();
})();
