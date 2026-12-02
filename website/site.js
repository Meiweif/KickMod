/* Language switch (English / Russian) and scroll reveals. English markup is the source; elements with
   data-ru carry the Russian version. Everything here is constant markup written by us. */
(() => {
  const KEY = "kickmod:site-lang";
  const html = document.documentElement;

  function saved() {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return null;
    }
  }

  function apply(lang) {
    html.lang = lang;
    document.querySelectorAll("[data-ru]").forEach((el) => {
      if (el.dataset.en === undefined) el.dataset.en = el.innerHTML;
      el.innerHTML = lang === "ru" ? el.dataset.ru : el.dataset.en;
    });
    document.querySelectorAll("[data-ru-content]").forEach((el) => {
      if (el.dataset.enContent === undefined) el.dataset.enContent = el.getAttribute("content");
      el.setAttribute("content", lang === "ru" ? el.dataset.ruContent : el.dataset.enContent);
    });
    document.querySelectorAll("[data-only]").forEach((el) => {
      el.hidden = el.dataset.only !== lang;
    });
    document.querySelectorAll(".langsw button").forEach((b) => {
      const on = b.dataset.lang === lang;
      b.setAttribute("aria-pressed", String(on));
      b.classList.toggle("on", on);
    });
    document.dispatchEvent(new CustomEvent("kickmod:lang", { detail: lang }));
  }

  function choose(lang) {
    try {
      localStorage.setItem(KEY, lang);
    } catch {
      /* private mode: the choice just is not remembered */
    }
    apply(lang);
  }

  document.querySelectorAll(".langsw button").forEach((b) => b.addEventListener("click", () => choose(b.dataset.lang)));
  apply(saved() || (/^ru\b/i.test(navigator.language || "") ? "ru" : "en"));

  /* ---------- reveals ---------- */
  const items = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) {
    items.forEach((item) => item.classList.add("in"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
  );
  items.forEach((item) => io.observe(item));
})();
