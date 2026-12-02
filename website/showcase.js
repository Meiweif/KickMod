/* Sticky-scroll feature tour, module tabs and FAQ. No dependencies; all content below is constant. */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = document.documentElement;
  const stage = document.getElementById("features");
  const steps = [...document.querySelectorAll(".step")];

  /* ---------- scale the pinned mock to the screen ---------- */
  function fit() {
    const mobile = innerWidth <= 960;
    const maxW = mobile ? innerWidth - 24 : Math.min(740, innerWidth * 0.5);
    const maxH = (mobile ? 0.42 : 0.74) * innerHeight;
    const ms = Math.max(0.3, Math.min(maxW / 760, maxH / 480));
    root.style.setProperty("--ms", ms.toFixed(4));
    root.style.setProperty("--mw", `${(760 * ms).toFixed(1)}px`);
  }

  /* ---------- the mock's chat ---------- */
  const G = '<svg viewBox="0 0 18 18"><use href="#kg"/></svg>';
  const NB = { mod: ["#00aeff", "⚔"], vip: ["#ffaf00", "★"], og: ["#00fff2", "OG"], sub: ["#53FC18", "✓"], bc: ["#ff4d6d", "●"] };
  const PEOPLE = [
    { n: "Meiweif", role: "bc", tier: 3, fx: "aurora" },
    { n: "mod_helper", role: "mod", tier: 2, fx: "tide" },
    { n: "username", role: "vip", tier: 1, fx: "ember" },
    { n: "chat_helper", role: "og", tier: 0, c: "#7dfff8" },
    { n: "kick_user", role: "sub", tier: 1, fx: "glacier" },
    { n: "KickMod", tier: 3, fx: "aurora" },
    { n: "username", c: "#9fd0ff" },
    { n: "kick_user", c: "#ffd76a" },
    { n: "chat_helper", role: "sub", tier: 2, fx: "ember" },
    { n: "username", role: "og", tier: 0, c: "#7df9c2" }
  ];
  const TEXTS = {
    en: ["chat is flying tonight", "no lag at all", "GG that clutch 🔥", "who's ready for the finale?", "W stream 💚", "that was insane", "Poland checking in 👋", "!giveaway", "so smooth now", "let's gooo", "can't wait 😂", "clip it!"],
    ru: ["чат сегодня летит", "никаких лагов", "GG, отличный клатч 🔥", "кто готов к финалу?", "отличный стрим 💚", "это было безумие", "привет из Польши 👋", "!giveaway", "теперь так плавно", "погнали!", "не могу дождаться 😂", "сделайте клип!"]
  };
  const NOTICES = {
    en: [
      ["ban", "⛔", "<b>mod_helper</b> banned <b>kick_user</b>"],
      ["to", "⏳", "<b>Meiweif</b> timed out <b>kick_user</b> · 10 min"],
      ["un", "✓", "<b>mod_helper</b> unbanned <b>username</b>"],
      ["un", "✓", "<b>Meiweif</b> removed timeout from <b>username</b>"]
    ],
    ru: [
      ["ban", "⛔", "<b>mod_helper</b> забанил <b>kick_user</b>"],
      ["to", "⏳", "<b>Meiweif</b> выдал тайм-аут <b>kick_user</b> · 10 мин"],
      ["un", "✓", "<b>mod_helper</b> разбанил <b>username</b>"],
      ["un", "✓", "<b>Meiweif</b> снял тайм-аут с <b>username</b>"]
    ]
  };
  const lang = () => (document.documentElement.lang === "ru" ? "ru" : "en");
  const msgs = document.getElementById("msgs");
  const el = {
    rate: document.getElementById("cRate"), ban: document.getElementById("cBan"), to: document.getElementById("cTo"),
    hud: document.getElementById("hudRate"), bars: document.getElementById("bars"),
    smVal: document.getElementById("smVal"), smBar: document.getElementById("smBar")
  };
  let bans = 128, timeouts = 342, rate = 612, count = 0, step = 1, timer = 0, noticeAt = 0, smooth = 3;
  const bars = [...Array(18)].map(() => Object.assign(document.createElement("i"), {}));
  bars.forEach((b) => (b.style.height = 20 + Math.random() * 70 + "%"));
  el.bars.append(...bars);

  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  function row() {
    count += 1;
    if (count % 6 === 0) {
      const list = NOTICES[lang()];
      const [kind, icon, text] = list[Math.floor(count / 6) % list.length];
      if (kind === "ban") bans += 1;
      if (kind === "to") timeouts += 1;
      const n = document.createElement("div");
      n.className = `nt ${kind}`;
      n.innerHTML = `<i>${icon}</i><span>${text}</span>`;
      return n;
    }
    const p = pick(PEOPLE);
    const m = document.createElement("div");
    m.className = `m${p.role ? " r-" + p.role : ""}`;
    const nb = p.role ? `<span class="nb" style="background:${NB[p.role][0]}">${NB[p.role][1]}</span>` : "";
    const name = p.fx ? `<span class="nm fx fx-${p.fx}">${p.n}</span>` : `<span class="nm" style="color:${p.c || "#cfd8dd"}">${p.n}</span>`;
    m.innerHTML = `<span class="kk">${nb}${p.tier !== undefined ? `<span class="kb t${p.tier}">${G}</span>` : ""}</span>${name}: ${pick(TEXTS[lang()])}`;
    return m;
  }

  function push() {
    msgs.append(row());
    // layout height only: the entry animation's transform must not count as overflow
    const used = () => [...msgs.children].reduce((sum, c) => sum + c.offsetHeight + 4, 8);
    while (msgs.children.length > 1 && used() > msgs.clientHeight) msgs.firstChild.remove();
  }

  function setSmooth(v) {
    smooth = v;
    msgs.style.setProperty("--sm", (0.12 + v * 0.07).toFixed(2));
    el.smVal.textContent = v;
    el.smBar.style.width = v * 10 + "%";
  }

  function tick() {
    if (step === 4) return; // Alt held: the chat does not move at all
    push();
    rate = Math.max(520, Math.min(700, rate + Math.round((Math.random() - 0.5) * 40)));
    el.rate.textContent = el.hud.textContent = rate;
    el.ban.textContent = bans;
    el.to.textContent = timeouts;
    bars.push(bars.shift());
    bars[bars.length - 1].style.height = 20 + Math.random() * 70 + "%";
  }

  let smTimer = 0;
  function schedule() {
    clearInterval(timer);
    timer = setInterval(tick, reduce ? 1800 : step === 5 ? 420 : 1000);
    clearInterval(smTimer);
    if (step === 5 && !reduce) {
      let v = 1, dir = 1;
      smTimer = setInterval(() => {
        v += dir;
        if (v >= 10 || v <= 1) dir = -dir;
        setSmooth(v);
      }, 380);
    } else {
      setSmooth(step === 5 ? 7 : 3);
    }
  }

  /* ---------- active step: nearest to the middle of the screen ---------- */
  function setStep(n) {
    if (n === step && stage.dataset.step) {
      // first run falls through to apply classes
    }
    const changed = n !== step;
    step = n;
    stage.dataset.step = String(n);
    stage.classList.toggle("f-notice", n >= 2);
    stage.classList.toggle("f-typing", n >= 3);
    stage.classList.toggle("f-badges", n >= 6);
    stage.classList.toggle("f-roles", n >= 7);
    stage.classList.toggle("f-clean", n === 10);
    steps.forEach((s, i) => s.classList.toggle("on", i + 1 === n));
    if (changed) {
      schedule();
      if (n === 2) { count = 5; tick(); } // a moderation notice right away
    }
  }

  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const mid = innerHeight * (innerWidth <= 960 ? 0.62 : 0.5);
      let best = step, dist = Infinity;
      steps.forEach((s, i) => {
        const r = s.getBoundingClientRect();
        const d = Math.abs(r.top + r.height / 2 - mid);
        if (d < dist) { dist = d; best = i + 1; }
      });
      const r = stage.getBoundingClientRect();
      if (r.top > innerHeight * 0.6) best = 1; // above the stage
      setStep(best);
    });
  }

  document.addEventListener("kickmod:lang", () => {
    msgs.replaceChildren();
    for (let i = 0; i < 7; i += 1) push();
  });
  fit();
  for (let i = 0; i < 7; i += 1) push();
  setSmooth(3);
  setStep(1);
  schedule();
  addEventListener("resize", () => { fit(); onScroll(); }, { passive: true });
  addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("visibilitychange", () => (document.hidden ? clearInterval(timer) : schedule()));
  onScroll();

  /* ---------- module tabs ---------- */
  const tabs = [...document.querySelectorAll(".tab")];
  function openTab(tab) {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute("aria-controls")).classList.toggle("on", on);
    });
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => openTab(tab));
    tab.addEventListener("keydown", (e) => {
      const next = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (next) {
        e.preventDefault();
        const t = tabs[(i + next + tabs.length) % tabs.length];
        openTab(t);
        t.focus();
      }
    });
  });

  /* ---------- FAQ ---------- */
  document.querySelectorAll(".qa button").forEach((button) => {
    button.addEventListener("click", () => {
      const qa = button.parentElement;
      const open = !qa.classList.contains("open");
      qa.classList.toggle("open", open);
      button.setAttribute("aria-expanded", String(open));
    });
  });

  /* ---------- no right-click menu, copying or drag-copying on the showcase ---------- */
  document.querySelectorAll(".stage, .tabs, .wn").forEach((zone) =>
    ["contextmenu", "copy", "cut", "dragstart", "selectstart"].forEach((type) =>
      zone.addEventListener(type, (event) => event.preventDefault())
    )
  );
})();
