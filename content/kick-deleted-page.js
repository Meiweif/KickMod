/*
 * Runs in the page's own world. While the "Public moderation feed" is on, a deleted message that
 * Kick shows to ordinary viewers only as "Deleted by a moderator" is shown struck through, with
 * "(Deleted)": the markup Kick uses in a moderator's chat. A moderator's deletion and the platform's
 * automatic one are treated alike. The body is the one that was on screen before the deletion, kept in memory for
 * this channel only; for a message that was never on screen it is rebuilt from the text the chat
 * still holds. Kick's own element is only hidden, never rewritten, so switching the feed off puts
 * the chat back as it was. Nothing is stored or sent.
 */
(() => {
  try {
    if (localStorage.getItem("kickmod:off") === "1") {
      return; // KickMod is switched off in the popup (see kick-runtime-gate.js)
    }
  } catch {
    /* no page storage (sandboxed frame): run as usual */
  }
  const ENABLED = "data-km-modlog"; // set on <html> by kick-declutter.js from the popup switch
  const CHAT = "chatroom-messages";
  const BODY = "span.leading-\\[1\\.55\\]"; // a message's body, deleted or not
  const OURS = "data-km-deleted"; // our replacement, holding the message id
  const REPLACED = "data-km-replaced"; // Kick's element while ours stands in for it
  const MAX_CACHED = 500;
  const NAV_CHECK_MS = 1000;
  const EMOTE = /\[emote:(\d+):([^\]]*)\]/g;
  // first path segments on kick.com that are not channels (Home has a chat of its own)
  const NOT_CHANNELS = new Set([
    "browse", "following", "categories", "category", "search", "settings", "dashboard",
    "subscriptions", "transactions", "clips", "videos", "auth", "login", "signup", "wallet",
    "drops", "rewards-hub", "events", "about", "help", "terms-of-service", "privacy-policy", "community-guidelines"
  ]);

  const cache = new Map(); // message id -> { body, signature }, oldest first
  let chat = null; // the chat list being watched
  let path = "";
  let timer = 0;
  let frame = 0;

  // moderators and dashboard visitors already see deleted messages
  const onChatRoute = () => {
    const first = location.pathname.split("/").filter(Boolean)[0]?.toLowerCase() || "";
    return location.hostname === "kick.com" && first !== "" && !NOT_CHANNELS.has(first);
  };

  // Kick's "Thread" drawer re-uses the chat list's id: its list sits right under a titled panel
  const isThreadList = (list) =>
    Boolean(list.parentElement?.classList.contains("flex-1") && list.parentElement.parentElement?.querySelector(":scope > div > h2"));
  const mainChat = () => [...document.querySelectorAll(`[id="${CHAT}"]`)].find((list) => !isThreadList(list)) || null;

  /**
   * The message behind a body, from React's own data. React keeps two copies of each node's data and
   * the one reachable from the element can be the older, so the deleted one wins.
   */
  function messageOf(body) {
    const key = Object.keys(body).find((name) => name.startsWith("__reactFiber$"));
    let fiber = key ? body[key] : null;
    for (let depth = 0; fiber && depth < 4; depth += 1, fiber = fiber.return) {
      const found = [fiber.memoizedProps?.message, fiber.alternate?.memoizedProps?.message].filter((message) => message?.id);
      if (found.length) {
        return found.find((message) => message.ui_metadata?.deleted) || found[0];
      }
    }
    return null;
  }

  /** What an ordinary viewer gets in place of a deleted message: the notice alone. */
  const isNotice = (body) =>
    body.classList.contains("text-neutral") && body.children.length === 1 && body.firstElementChild.classList.contains("font-semibold");

  function remember(id, body) {
    const signature = `${body.childElementCount}:${body.textContent}:${body.querySelectorAll("img").length}`;
    if (cache.get(id)?.signature === signature) {
      return;
    }
    cache.delete(id);
    cache.set(id, { body: body.cloneNode(true), signature });
    if (cache.size > MAX_CACHED) {
      cache.delete(cache.keys().next().value);
    }
  }

  function span(className, text) {
    const node = document.createElement("span");
    node.className = className;
    if (text !== undefined) {
      node.textContent = text;
    }
    return node;
  }

  /** Text and Kick emotes, for a message that was never on screen here. */
  function fromContent(content) {
    const fragment = document.createDocumentFragment();
    String(content || "")
      .split(EMOTE) // text, id, name, text, id, name, ..., text
      .forEach((part, index, parts) => {
        if (index % 3 === 0) {
          fragment.append(part);
        } else if (index % 3 === 1) {
          const image = document.createElement("img");
          image.src = `https://files.kick.com/emotes/${part}/fullsize`;
          image.alt = parts[index + 1];
          image.className = "inline-block h-[1.5em] w-auto align-middle";
          fragment.append(image);
        }
      });
    return fragment;
  }

  function build(message) {
    const struck = span("line-through");
    const cached = cache.get(message.id);
    if (cached) {
      struck.append(...cached.body.cloneNode(true).childNodes);
    } else {
      struck.append(fromContent(message.content));
    }
    const label = span("font-semibold", "(Deleted)");
    label.setAttribute("data-km-label", "");
    const node = span("text-neutral leading-[1.55]");
    node.setAttribute(OURS, message.id);
    node.append(struck, label);
    return node;
  }

  function undo(node) {
    node.previousElementSibling?.removeAttribute(REPLACED);
    node.remove();
  }

  /** Remember the messages on screen, and bring back those Kick has replaced with its notice. */
  function scan() {
    frame = 0;
    if (!chat) {
      return;
    }
    const atBottom = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 40;
    let restored = false;
    chat.querySelectorAll(BODY).forEach((body) => {
      if (body.closest(`[${OURS}]`)) {
        return;
      }
      const ours = body.nextElementSibling?.hasAttribute(OURS) ? body.nextElementSibling : null;
      const message = messageOf(body);
      const deleted = Boolean(message) && isNotice(body);
      if (ours) {
        if (deleted && ours.getAttribute(OURS) === String(message.id)) {
          return;
        }
        undo(ours); // Kick re-used the element for something else
      }
      if (!deleted) {
        if (message && !message.ui_metadata?.deleted) {
          remember(message.id, body);
        }
        return;
      }
      if (message.ui_metadata?.deleted !== "user_deleted" || !(cache.has(message.id) || message.content)) {
        return;
      }
      body.setAttribute(REPLACED, "");
      body.after(build(message));
      restored = true;
    });
    if (restored && atBottom) {
      requestAnimationFrame(() => {
        if (chat) {
          chat.scrollTop = chat.scrollHeight;
        }
      });
    }
  }

  const observer = new MutationObserver(() => {
    frame ||= requestAnimationFrame(scan);
  });

  /** Watch the channel's chat list; a new channel starts with an empty memory. */
  function follow() {
    const next = onChatRoute() ? mainChat() : null;
    if (path !== location.pathname) {
      path = location.pathname;
      cache.clear();
    }
    if (next === chat) {
      return;
    }
    observer.disconnect();
    chat = next;
    if (chat) {
      observer.observe(chat, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class"] });
      scan();
    }
  }

  function stop() {
    clearInterval(timer);
    timer = 0;
    observer.disconnect();
    chat = null;
    cache.clear();
    document.querySelectorAll(`[${OURS}]`).forEach(undo);
  }

  function apply() {
    const enabled = document.documentElement.hasAttribute(ENABLED);
    if (enabled && !timer) {
      timer = setInterval(follow, NAV_CHECK_MS);
      follow();
    } else if (!enabled && timer) {
      stop();
    }
  }

  new MutationObserver(apply).observe(document.documentElement, { attributes: true, attributeFilter: [ENABLED] });
  apply();
})();
