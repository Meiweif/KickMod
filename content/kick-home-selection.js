/*
 * Home page only. Kick's mini-chat in the featured player drops its oldest rows from the page as
 * messages arrive. When a row holding one end of your selection goes, the browser moves that end to
 * the top of the list, so the highlight spreads upward or vanishes before you can copy. While text
 * in that chat is selected, its list is held still (kick-chat-pause-page.js does the holding); it
 * catches up as soon as the selection is gone. Nothing in the chat is changed.
 */
(() => {
  try {
    if (localStorage.getItem("kickmod:off") === "1") {
      return; // KickMod is switched off in the popup (see kick-runtime-gate.js)
    }
  } catch {
    /* no page storage (sandboxed frame): run as usual */
  }
  const CHAT = "#chatroom-messages";

  let held = null; // the list being held still

  /** The mini-chat list your selection is in, if any text is selected there. */
  function selectedList() {
    const selection = getSelection();
    if (location.pathname !== "/" || !selection || selection.isCollapsed) {
      return null;
    }
    const node = selection.anchorNode;
    return (node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement)?.closest(CHAT) || null;
  }

  function update() {
    const list = selectedList();
    if (list === held) {
      return;
    }
    const before = held;
    held = list;
    if (before?.isConnected) {
      before.dispatchEvent(new Event("kickmod:thaw-chat", { bubbles: true }));
      before.scrollTop = before.scrollHeight; // back to the newest message
    }
    list?.dispatchEvent(new Event("kickmod:freeze-chat", { bubbles: true }));
  }

  document.addEventListener("selectionchange", update);
})();
