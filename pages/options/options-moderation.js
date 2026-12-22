/* A sandbox for the two moderation styles. Only the gesture is shared with
 * Kick. Actions here update a sample row and never call a chat control. */
const KickModTrial = (() => {
  const size = new URLSearchParams(location.search);
  const font = Number(size.get("chatFont"));
  const width = Number(size.get("chatWidth"));
  const samples = [
    ["nova", "modSampleHello"],
    ["drop_bot", "modSampleSpam"],
    [null, "modSampleOwn"],
    ["pixelwave", "modSampleQuestion"]
  ];

  function sampleRow(name, message, slider, steps) {
    const row = node("div", "mod-trial-row");
    const line = node("div", "mod-trial-line");
    const user = node("bdi", "mod-trial-user", name || t("modYou"));
    const copy = node("span", "mod-trial-copy");
    const body = node("span", "mod-trial-message", t(message));
    const result = node("span", "km-mod-pill");
    const controls = node("span", "mod-trial-actions");
    const labels = { delete: t("sliderDelete"), timeout: t("sliderTimeout"), ban: t("sliderBan") };
    result.hidden = true;
    copy.append(user, document.createTextNode(" "), body);
    row.append(line);
    line.dir = "ltr"; // the drag starts on the physical left in every locale
    copy.dir = document.documentElement.dir;
    body.dir = "auto";

    function showActions(open) {
      row.classList.toggle("show-actions", open);
      line.querySelector(".km-mod-grip")?.setAttribute("aria-expanded", String(open));
    }

    function demonstrate({ kind, label }) {
      result.dataset.kind = kind;
      result.dataset.label = label;
      result.hidden = false;
      row.classList.add("is-applied");
      if (slider) showActions(false);
      byId("modTrialStatus").textContent = user.textContent + " · " + label;
    }

    for (const kind of name ? ["delete", "timeout", "ban"] : ["delete"]) {
      const button = node("button", "mod-trial-action");
      button.type = "button";
      button.title = labels[kind];
      button.setAttribute("aria-label", labels[kind] + " · " + user.textContent);
      button.append(KickModGesture.icon(kind));
      button.addEventListener("click", () => {
        const label = kind === "timeout"
          ? KickModGesture.duration(lang, byId("timeoutInput").valueAsNumber || 5) : labels[kind];
        demonstrate({ kind, label });
        if (slider) line.firstElementChild.focus({ preventScroll: true });
      });
      controls.append(button);
    }

    if (slider) {
      const grip = node("button", "km-mod-grip");
      grip.type = "button";
      grip.title = t("sliderHandle");
      grip.setAttribute("aria-label", grip.title + " · " + user.textContent);
      grip.setAttribute("aria-expanded", "false");
      row.addEventListener("keydown", (event) => {
        if (event.key !== "Escape" || !row.classList.contains("show-actions")) return;
        event.stopPropagation();
        showActions(false);
        grip.focus({ preventScroll: true });
      });
      KickModGesture.bind(grip, () => ({
        clip: row, line, lang, steps: name ? steps : [], labels
      }), demonstrate, () => showActions(!row.classList.contains("show-actions")));
      line.append(grip);
    }
    line.append(controls, copy, result);
    return row;
  }

  function render(slider, steps) {
    const trial = byId("modTrial");
    trial.querySelectorAll(".km-mod-grip").forEach((handle) => KickModGesture.cancel(handle, true));
    trial.classList.toggle("is-slider", slider);
    if (font >= 10 && font <= 32) trial.style.fontSize = font + "px";
    if (width >= 180 && width <= 900) trial.style.setProperty("--chat-width", width + "px");
    trial.replaceChildren(...samples.map(([name, message]) => sampleRow(name, message, slider, steps)));
    byId("modTrialStatus").textContent = "";
  }

  return { render };
})();
