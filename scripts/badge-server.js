/*
 * KickMod presence API: the "K" chat badge, nickname colours and the moderators' "is typing" line.
 * Uses ../lib/privacy-filter.js and Node built-ins. Runs on 127.0.0.1 behind Nginx:
 *
 *   node scripts/badge-server.js           (PORT=... HOST=... to change the address)
 *
 *   POST /heartbeat  { "username": "...", "channel": "...", "badge": true,
 *                      "color": "#5cc8ff" | "fx:aurora" | null, "tier": 0 }
 *   GET  /users?channel=...   ->  { "users": [{ "username": "...", "badge": true, "color": null, "tier": 0 }] }
 *   POST /typing     { "username": "...", "channel": "...", "typing": true }   (moderators only send this)
 *   GET  /typing?channel=...  ->  { "users": ["name", ...] }
 *   GET  /health     ->  { "ok": true }
 *
 * Presence and typing expire after 90 s and 4 s of inactivity. Lookups and the periodic sweep
 * remove expired records. Rate counters and presence entries hold IP addresses in memory for
 * abuse limits. This process does not manage reverse-proxy logs.
 */
const http = require("http");
const net = require("net");
const privacy = require("../lib/privacy-filter.js");

const PORT = Number(process.env.PORT) || 3847;
const HOST = process.env.HOST || "127.0.0.1";

// ---------- limits ----------
const TTL_MS = 90000; // the extension repeats every 15 s; hidden tabs may be slowed to once a minute
const TYPING_TTL_MS = 4000; // the extension repeats every 3 s while someone writes
const SWEEP_MS = 10000;
const MAX_BODY = 2048; // bytes
const RATE_LIMIT = 45; // requests per IP and window
const RATE_WINDOW_MS = 60000;
const MAX_TRACKED_IPS = 20000;
const MAX_CHANNELS = 5000;
const MAX_USERS_PER_CHANNEL = 5000;
const MAX_TYPISTS_PER_CHANNEL = 50;
const MAX_NAMES_PER_IP = 8; // different usernames one address may announce at a time
const MAX_TIER = 3;
const HEADERS_TIMEOUT_MS = 10000;
const REQUEST_TIMEOUT_MS = 10000;
const KEEP_ALIVE_MS = 5000;

// ---------- what is accepted ----------
const NAME = /^[A-Za-z0-9_.-]{2,40}$/;
const SLUG = /^[a-z0-9][a-z0-9_.-]{0,39}$/;
const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const EFFECTS = new Set(["aurora", "ember", "tide", "orchid", "ultraviolet", "glacier", "solar", "crimson", "nebula"]); // lib/look.js
const ALLOWED_ORIGINS = new Set(["https://kick.com", "https://dashboard.kick.com", "https://kickmod.dev"]);
// any browser's own extension, so no single store id is written down
const EXTENSION_ORIGIN = /^(chrome|moz)-extension:\/\/[a-z0-9-]{8,64}$/i;
const TRUSTED_PROXY = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

const channels = new Map(); // channel -> Map(lower-case username -> { username, badge, color, tier, ip, seen })
const typists = new Map(); // channel -> Map(lower-case username -> { username, seen })
const hits = new Map(); // ip -> { count, resetAt }

const log = (message) => console.log(`${new Date().toISOString()} ${message}`);

// ---------- client address ----------
/**
 * The real client. Forwarding headers are believed only when the connection comes from the local
 * Nginx; anyone else reaching this port directly is judged by the address they connected from. A
 * client-supplied X-Forwarded-For is never read.
 */
function clientIp(request) {
  const peer = request.socket.remoteAddress || "";
  if (TRUSTED_PROXY.has(peer)) {
    for (const header of ["cf-connecting-ip", "x-real-ip"]) {
      const value = String(request.headers[header] || "").trim();
      if (net.isIP(value)) {
        return value;
      }
    }
  }
  return peer || "unknown";
}

function limited(ip) {
  const now = Date.now();
  let entry = hits.get(ip);
  if (!entry || entry.resetAt <= now) {
    if (!entry && hits.size >= MAX_TRACKED_IPS) {
      return true; // a flood of new addresses: refuse rather than grow
    }
    entry = { count: 0, resetAt: now + RATE_WINDOW_MS };
    hits.set(ip, entry);
  }
  entry.count += 1;
  return entry.count > RATE_LIMIT;
}

// ---------- presence ----------
function activeUsers(channel) {
  const users = channels.get(channel);
  if (!users) {
    return [];
  }
  const now = Date.now();
  const list = [];
  users.forEach((entry, key) => {
    if (now - entry.seen > TTL_MS) {
      users.delete(key);
    } else {
      list.push({ username: entry.username, badge: entry.badge, color: entry.color, tier: entry.tier });
    }
  });
  return list;
}

function namesOfIp(ip) {
  let count = 0;
  channels.forEach((users) => users.forEach((entry) => entry.ip === ip && (count += 1)));
  return count;
}

/** false when the store is full and this user cannot be added. */
function heartbeat({ username, badge, color, tier }, channel, ip) {
  const key = username.toLowerCase();
  let users = channels.get(channel);
  // switched both off: leave at once instead of waiting to time out
  if (!badge && !color) {
    users?.delete(key);
    return true;
  }
  if (!users) {
    if (channels.size >= MAX_CHANNELS) {
      return false;
    }
    users = new Map();
    channels.set(channel, users);
  }
  if (!users.has(key)) {
    if (users.size >= MAX_USERS_PER_CHANNEL || namesOfIp(ip) >= MAX_NAMES_PER_IP) {
      return false;
    }
  }
  users.set(key, { username, badge, color, tier, ip, seen: Date.now() });
  return true;
}

function typingNow(channel) {
  const users = typists.get(channel);
  if (!users) {
    return [];
  }
  const now = Date.now();
  const list = [];
  users.forEach((entry, key) => {
    if (now - entry.seen > TYPING_TTL_MS) {
      users.delete(key);
    } else {
      list.push(entry.username);
    }
  });
  return list;
}

function setTyping({ username, typing }, channel) {
  const key = username.toLowerCase();
  let users = typists.get(channel);
  if (typing !== true) {
    users?.delete(key);
    return true;
  }
  if (!users) {
    if (typists.size >= MAX_CHANNELS) {
      return false;
    }
    users = new Map();
    typists.set(channel, users);
  }
  if (!users.has(key) && users.size >= MAX_TYPISTS_PER_CHANNEL) {
    return false;
  }
  users.set(key, { username, seen: Date.now() });
  return true;
}

/** Drop everything that has expired, and the empty channels it leaves behind. */
function sweep() {
  const now = Date.now();
  channels.forEach((users, channel) => {
    users.forEach((entry, key) => now - entry.seen > TTL_MS && users.delete(key));
    if (!users.size) {
      channels.delete(channel);
    }
  });
  typists.forEach((users, channel) => {
    users.forEach((entry, key) => now - entry.seen > TYPING_TTL_MS && users.delete(key));
    if (!users.size) {
      typists.delete(channel);
    }
  });
  hits.forEach((entry, ip) => entry.resetAt <= now && hits.delete(ip));
}

// ---------- HTTP ----------
function reply(response, status, data, origin, extra = {}) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...extra
  };
  if (origin) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Content-Type";
    headers["Access-Control-Max-Age"] = "600";
    headers.Vary = "Origin";
  }
  if (response.headersSent || response.writableEnded) {
    return;
  }
  response.writeHead(status, headers);
  response.end(data === null ? "" : JSON.stringify(data));
}

const originAllowed = (origin) => ALLOWED_ORIGINS.has(origin) || EXTENSION_ORIGIN.test(origin);

const channelOf = (value) => {
  const channel = String(value || "").toLowerCase();
  return SLUG.test(channel) ? channel : "";
};

/** The JSON body of a POST naming a user and a channel; anything else is answered here. */
function readReport(request, response, origin, accept) {
  const type = String(request.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
  if (type !== "application/json") {
    request.resume();
    reply(response, 415, { error: "Content-Type must be application/json" }, origin);
    return;
  }
  const declared = Number(request.headers["content-length"]);
  if (Number.isFinite(declared) && declared > MAX_BODY) {
    request.resume();
    reply(response, 413, { error: "payload too large" }, origin, { Connection: "close" });
    return;
  }
  const chunks = [];
  let size = 0;
  let tooLarge = false;
  request.on("data", (chunk) => {
    size += chunk.length;
    if (size > MAX_BODY) {
      tooLarge = true;
      chunks.length = 0;
      return; // keep draining a little so the answer below can be delivered
    }
    chunks.push(chunk);
  });
  request.on("end", () => {
    if (tooLarge) {
      reply(response, 413, { error: "payload too large" }, origin, { Connection: "close" });
      return;
    }
    let data = null;
    try {
      data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      /* answered below */
    }
    const channel = channelOf(data?.channel);
    if (typeof data?.username !== "string" || !NAME.test(data.username) || !channel) {
      reply(response, 400, { error: "username and channel are required" }, origin);
      return;
    }
    // These endpoints do not authenticate an account ID. Never accept one
    // from a report as proof that the name belongs to someone else.
    if (privacy.matchesUser(data.username)) {
      const key = data.username.toLowerCase();
      for (const rooms of [channels, typists]) {
        rooms.forEach((users, room) => {
          if (users.delete(key) && !users.size) rooms.delete(room);
        });
      }
      reply(response, 200, { ok: true }, origin);
      return;
    }
    accept(data, channel);
  });
  request.on("error", () => response.destroy());
}

/** A plain colour or a named effect; anything else is no colour. */
function cleanColor(value) {
  if (typeof value !== "string") {
    return null;
  }
  if (HEX_COLOR.test(value)) {
    return value.toLowerCase();
  }
  return value.startsWith("fx:") && EFFECTS.has(value.slice(3)) ? value : null;
}

function handle(request, response) {
  const origin = request.headers.origin;
  // browsers state the origin of cross-site calls: only the extension and KickMod's own pages may use this
  if (origin && !originAllowed(origin)) {
    reply(response, 403, { error: "forbidden origin" });
    return;
  }
  const allowed = origin || null;

  if (!["GET", "POST", "OPTIONS"].includes(request.method)) {
    reply(response, 405, { error: "method not allowed" }, allowed, { Allow: "GET, POST, OPTIONS" });
    return;
  }
  if (limited(clientIp(request))) {
    reply(response, 429, { error: "too many requests" }, allowed, { "Retry-After": "60" });
    return;
  }
  if (request.method === "OPTIONS") {
    reply(response, 204, null, allowed);
    return;
  }

  let url;
  try {
    url = new URL(request.url, "http://localhost");
  } catch {
    reply(response, 400, { error: "bad url" }, allowed);
    return;
  }
  const path = url.pathname;
  const get = request.method === "GET";

  if (get && path === "/health") {
    reply(response, 200, { ok: true }, allowed);
    return;
  }

  if (get && (path === "/users" || path === "/typing")) {
    const channel = channelOf(url.searchParams.get("channel"));
    const users = !channel ? [] : path === "/users" ? activeUsers(channel) : typingNow(channel);
    reply(response, 200, { users }, allowed);
    return;
  }

  if (!get && path === "/typing") {
    readReport(request, response, allowed, (data, channel) => {
      const ok = setTyping({ username: data.username, typing: data.typing }, channel);
      reply(response, ok ? 200 : 503, ok ? { ok: true } : { error: "busy" }, allowed);
    });
    return;
  }

  if (!get && path === "/heartbeat") {
    const ip = clientIp(request);
    readReport(request, response, allowed, (data, channel) => {
      const tier = Number.isInteger(data.tier) && data.tier >= 0 && data.tier <= MAX_TIER ? data.tier : 0;
      const ok = heartbeat(
        { username: data.username, badge: data.badge === true, color: cleanColor(data.color), tier },
        channel,
        ip
      );
      reply(response, ok ? 200 : 503, ok ? { ok: true } : { error: "busy" }, allowed);
    });
    return;
  }

  reply(response, 404, { error: "not found" }, allowed);
}

const server = http.createServer((request, response) => {
  try {
    handle(request, response);
  } catch (error) {
    console.error("request failed:", error?.message || error);
    reply(response, 500, { error: "server error" }, null);
  }
});

server.headersTimeout = HEADERS_TIMEOUT_MS;
server.requestTimeout = REQUEST_TIMEOUT_MS;
server.keepAliveTimeout = KEEP_ALIVE_MS;
server.maxHeadersCount = 50;
server.maxRequestsPerSocket = 200;
server.setTimeout(REQUEST_TIMEOUT_MS, (socket) => socket.destroy());

server.on("clientError", (_error, socket) => {
  if (socket.writable) {
    socket.end("HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n");
  } else {
    socket.destroy();
  }
});

server.on("error", (error) => {
  console.error(error.code === "EADDRINUSE" ? `Port ${PORT} is already in use.` : error.message);
  process.exit(1);
});

const sweeper = setInterval(sweep, SWEEP_MS);
sweeper.unref();

// ---------- process safety ----------
let stopping = false;
function shutdown(reason, code = 0) {
  if (stopping) {
    return;
  }
  stopping = true;
  log(`stopping (${reason})`);
  clearInterval(sweeper);
  const force = setTimeout(() => process.exit(code || 1), 5000);
  force.unref();
  server.close(() => process.exit(code));
  server.closeIdleConnections?.();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("uncaughtException", (error) => {
  console.error("uncaughtException:", error);
  shutdown("uncaughtException", 1); // PM2 starts a clean process
});
process.on("unhandledRejection", (reason) => {
  console.error("unhandledRejection:", reason);
});

server.listen(PORT, HOST, () => {
  log(`KickMod presence API on http://${HOST}:${PORT}`);
});
