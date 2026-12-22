// Kick consumes the same property for the player, sidebar and theatre layout.
// Override it only in the open desktop layout, leaving Kick's saved size intact.
KickModRuntime.mount((life) => {
  const key = "kickmod:chatWidth";
  const style = document.createElement("style");
  let updated = false;
  function apply(width) {
    if (!Number.isInteger(width) || width < 300 || width > 600) {
      style.remove();
      return;
    }
    // Reserve room for the navigation rail and player on smaller laptops.
    style.textContent = `@media (min-width: 64rem) {
      [data-chat="true"][data-theatre] {
        --chat-width: clamp(300px, calc(100vw - 704px), ${width}px) !important;
      }
    }`;
    if (!style.isConnected) document.head.append(style);
  }
  life.changes((changes, area) => {
    if (area !== "local" || !changes[key]) return;
    updated = true;
    apply(changes[key].newValue);
  });
  chrome.storage.local.get(key).then((data) => {
    if (life.active && !updated) apply(data[key]);
  });
  return () => style.remove();
});
