// Resolve the frame geometry before the parser creates the sidebar and settings.
const optionsStart = (() => {
  const narrow = matchMedia("(max-width: 700px)");
  const embedded = window.top !== window || new URLSearchParams(location.search).get("embed") === "1";
  const sideKey = "kickmod:sideCollapsed";
  let preferRail = false;
  let language;
  try {
    preferRail = localStorage.getItem(sideKey) === "1";
    language = localStorage.getItem("kickmod:lang");
  } catch {
    // The preference is optional in a storage-restricted frame.
  }
  document.body.classList.toggle("is-embedded", embedded);
  document.getElementById("kmDash").classList.toggle("is-collapsed", narrow.matches || preferRail);
  document.documentElement.dir = (language || chrome.i18n.getUILanguage()).startsWith("ar") ? "rtl" : "ltr";
  return { narrow, embedded, sideKey, preferRail };
})();
