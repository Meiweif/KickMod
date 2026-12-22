/* First-run setup. Only a visible, top-level tab can claim the install.
 * A preset is one storage write using the same switches as Settings. */
KickModRuntime.mount((life) => {
  const key = "kickmod:welcome";
  let host, waiting = false, claiming = false;

  const style = `
    :host { all: initial; }
    * { box-sizing: border-box; }
    dialog {
      color-scheme: dark; width: min(568px, calc(100vw - 24px)); max-width: none;
      max-height: calc(100dvh - 32px); margin: auto; overflow: auto; overscroll-behavior: contain;
      background: rgba(13,17,19,.97); backdrop-filter: blur(12px); color: #f5f7f6;
      box-shadow: inset 0 1px #ffffff08, 0 20px 70px #0009;
      border: 1px solid #ffffff24; border-radius: 20px; padding: 28px;
      font: 400 14px/1.45 "Segoe UI", Inter, system-ui, sans-serif; text-align: start;
    }
    dialog::backdrop { background: #02060799; }
    button, input, label { cursor: pointer; }
    button { font: inherit; border: 0; color: inherit; display: grid; place-items: center; }
    button:focus-visible, .role:has(:focus-visible), .switch:focus-visible { outline: 2px solid #53fc18; outline-offset: 3px; }
    .close { position: absolute; top: 14px; inset-inline-end: 14px; width: 36px; height: 36px; border-radius: 9px; color: #a1acb5; background: transparent; }
    .close:hover { color: white; background: #ffffff10; }
    header { display: flex; align-items: center; gap: 12px; padding-inline-end: 28px; }
    header img {
      width: 40px; height: 40px; flex: none; pointer-events: none;
      -webkit-user-select: none; user-select: none; -webkit-user-drag: none;
    }
    h1 { font-size: 23px; letter-spacing: -.025em; line-height: 1.2; margin: 0; }
    /* Initial reading position, outside the tab order. */
    h1:focus { outline: none; }
    h2 { font-size: 15px; margin: 22px 0 10px; }
    p { margin: 10px 0 18px; color: #b7c1c6; }
    .roles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    .role, .privacy { border: 1px solid #ffffff1a; border-radius: 13px; background: #171c1f; }
    .role { display: block; padding: 16px; }
    .role:hover { border-color: #ffffff46; }
    .role:has(:checked) { border-color: #53fc18; background: #10251c; }
    .role strong { display: block; margin-top: 12px; font-size: 16px; }
    .role svg { display: block; color: #53fc18; }
    input { appearance: none; flex: none; margin: 0; border-radius: 20px; }
    .role input { float: inline-end; width: 18px; height: 18px; border: 1.5px solid #859097; }
    .role input:checked { border: 5px solid #53fc18; }
    small { display: block; font-size: 13px; color: #adb9c0; margin-top: 4px; }
    .privacy label { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 14px 16px; }
    .privacy label + label { border-top: 1px solid #ffffff14; }
    .switch { background: #465158; width: 40px; height: 22px; padding: 3px; }
    .switch::after { content: ""; display: block; border-radius: 50%; width: 16px; height: 16px; background: white; }
    .switch:checked, .done { background: #53fc18; color: #0b0e0f; }
    .switch:checked::after { background: #0b0e0f; transform: translateX(18px); }
    [dir=rtl] .switch:checked::after { transform: translateX(-18px); }
    .done { margin-top: 20px; border-radius: 10px; width: 100%; min-height: 44px; font-weight: 750; }
    .done:hover { background: #49e116; }
    @media (max-width: 470px) {
      dialog { padding: 20px; } h1 { font-size: 19px; } .role { padding: 12px; }
      .roles { grid-template-columns: 1fr; gap: 8px; }
      .role svg { float: inline-start; margin-inline-end: 10px; }
      .role strong { margin: 0; } .role small { margin-inline-start: 36px; }
    }
    @media (prefers-reduced-motion: no-preference) {
      .switch::after { transition: transform 140ms ease-out; }
      button, .role, .switch { transition: background-color 120ms, border-color 120ms; }
      dialog { animation: appear 140ms ease-out; }
      @keyframes appear { from { opacity: 0; transform: translateY(4px); } }
    }
  `;

  function show({ lang, text }) {
    host = document.createElement("div");
    host.setAttribute("data-kickmod-welcome", "");
    const root = host.attachShadow({ mode: "closed" });
    // Fixed markup only. Localized text and images are assigned separately.
    root.innerHTML = `<style>${style}</style>
      <dialog aria-labelledby="welcomeTitle" aria-describedby="welcomeHint">
        <button type="button" class="close"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m5 5 10 10M5 15 15 5"/></svg></button>
        <header><img alt="" draggable="false"><h1 id="welcomeTitle" tabindex="-1" autofocus></h1></header>
        <p id="welcomeHint"></p>
        <div class="roles" role="radiogroup" aria-labelledby="welcomeHint">
          <label class="role">
            <input type="radio" name="role" value="viewer">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="7" r="5"/><path d="M3 21v-2a6 6 0 0 1 6-6h6a6 6 0 0 1 6 6v2z"/></svg>
            <strong id="welcomeViewer"></strong><small id="welcomeViewerHint"></small>
          </label>
          <label class="role">
            <input type="radio" name="role" value="moderator">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 2h16v13l-8 7-8-7z"/><path fill="#10251c" d="M14 6h3v3l-5 5 1.5 1.5-1.5 1.4-2-2-2 2-1.4-1.4 2-2-2-2L8 10l1.5 1.5z"/></svg>
            <strong id="welcomeModerator"></strong><small id="welcomeModeratorHint"></small>
          </label>
        </div>
        <h2 id="welcomePrivacy"></h2>
        <div class="privacy">
          <label><span><strong id="welcomeOwn"></strong><small id="welcomeOwnHint"></small></span><input class="switch" type="checkbox" role="switch" name="badgeShowOwn"></label>
          <label><span><strong id="welcomeOthers"></strong><small id="welcomeOthersHint"></small></span><input class="switch" type="checkbox" role="switch" name="badgeShowOthers"></label>
        </div>
        <button type="button" id="welcomeDone" class="done"></button>
      </dialog>`;
    const dialog = root.querySelector("dialog");
    dialog.lang = lang;
    dialog.dir = lang === "ar" ? "rtl" : "ltr";
    for (const el of dialog.querySelectorAll("[id]")) el.textContent = text[el.id];
    dialog.querySelector("img").src = chrome.runtime.getURL("icons/icon128.png");
    dialog.querySelector(".close").setAttribute("aria-label", text.welcomeClose);
    // Both switches start off. Keep only the user's choices in this dialog
    // across profile changes, including dismissal without a selected role.
    const badgeChoices = {};
    const applyProfile = (role) => chrome.storage.local.set({
      ...KickModFeatures.profilePreset(role), ...badgeChoices
    });
    let profileWrite, badgeWrite;
    dialog.addEventListener("change", (event) => {
      if (!event.isTrusted) return;
      const input = event.target;
      if (input.name === "role") {
        profileWrite = applyProfile(input.value);
      } else {
        badgeChoices["kickmod:" + input.name] = input.checked;
        badgeWrite = chrome.storage.local.set(badgeChoices);
      }
    });
    dialog.addEventListener("keydown", (event) => event.stopPropagation());
    function ensureProfile() {
      profileWrite ??= applyProfile("viewer");
      return Promise.all([profileWrite, badgeWrite]);
    }
    async function dismiss(event) {
      event.preventDefault();
      if (dialog.inert) return;
      dialog.inert = true;
      try {
        await ensureProfile();
        dialog.close();
      } finally {
        dialog.inert = false;
      }
    }
    dialog.addEventListener("cancel", dismiss);
    dialog.querySelectorAll("button").forEach((button) => button.addEventListener("click", dismiss));
    dialog.addEventListener("close", async () => {
      // The native dialog can also close without firing a cancel event.
      try {
        await ensureProfile();
      } finally {
        root.host.remove();
      }
    }, { once: true });
    document.body.append(host);
    dialog.showModal();
  }

  async function check() {
    if (!life.active || !waiting || claiming || document.hidden) return;
    claiming = true;
    try {
      const result = await chrome.runtime.sendMessage({ type: "KICKMOD_WELCOME" });
      if (result && life.active) show(result);
    } finally {
      claiming = false;
    }
  }
  function pending(value) {
    waiting = value === "pending";
    if (waiting) check().catch(() => {});
  }
  life.listen(document, "visibilitychange", () => check().catch(() => {}));
  life.changes((changes, area) => { if (area === "local" && changes[key]) pending(changes[key].newValue); });
  chrome.storage.local.get(key).then((data) => pending(data[key])).catch(() => {});
  return () => host?.remove();
});
