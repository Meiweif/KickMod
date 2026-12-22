/* global KickModSha256 */
const KickModPrivacy = (() => {
  const nameDigest = "32ea47d0ef1634b1ce0aa7f623fa212caff165995ebdf6c6041c64a2820f8e3c";
  const accountDigest = "ceb5456948a00d7c863ec25fae93d27162bd0da40bb363166d7e6a7c4b3c204f";
  const sha256 = typeof KickModSha256 !== "undefined"
    ? KickModSha256.hex
    : (value) => require("node:crypto").createHash("sha256").update(value, "utf8").digest("hex");

  function accountKey(value) {
    if (typeof value === "number") {
      return Number.isSafeInteger(value) && value > 0 ? String(value) : "";
    }
    return typeof value === "string" && /^\d+$/.test(value) ? value.replace(/^0+/, "") : "";
  }

  function nameKey(value) {
    if (typeof value !== "string") return "";
    const key = String(value ?? "").trim().toLowerCase().replace(/^@+/, "");
    return /^[a-z0-9_.-]+$/.test(key) ? key : "";
  }

  function matchesName(value) {
    const key = nameKey(value);
    return !!key && sha256(key) === nameDigest;
  }

  function matchesUser(username, accountId, slug) {
    const id = accountKey(accountId);
    return id ? sha256(id) === accountDigest : matchesName(username) || matchesName(slug);
  }

  const actorFields = ["moderator", "mod", "actor", "staff", "created_by", "sender"];
  const applying = ["banned_by", "timed_out_by"];
  const removing = ["unbanned_by", "unmuted_by", "removed_by"];
  const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
  const isModeration = (event) => /ban|timeout|timed|mute|mod|staff|blocked/i.test(event);
  const nativeEvent = /User(?:Banned|Unbanned)Event$/;
  const actionPattern = /ban|timeout|timed|mute|blocked/i;
  const lifted = /unban|unblock|unmute|remove[_-]?timeout|timeout[_-]?removed/i;

  // Identity keys are meaningful only inside an acting role. In particular,
  // never match the event ID, channel ID, a target's profile or a chat mention.
  function identity(value, depth = 0, fieldId = "", allowBareId = true) {
    if (depth > maxDepth || value?.type === "channel" || value?.type === "chatroom") return null;
    if (typeof value === "number" && accountKey(value)) return { id: accountKey(value) };
    if (typeof value === "string" && nameKey(value)) return { name: value.trim().replace(/^@+/, "") };
    if (!isObject(value)) return null;
    const names = [value.username, value.slug, value.login].filter(nameKey);
    // Display labels are fallbacks, not aliases of an unrelated valid handle.
    if (!nameKey(value.username) && nameKey(value.name)) names.unshift(value.name);
    if (!names.length) names.push(...[value.displayname, value.display_name].filter(nameKey));
    const explicit = accountKey(value.user_id) || fieldId;
    const directId = (!value.type || value.type === "user") ? accountKey(value.id) : "";
    const merge = (user) => ({
      id: user.id || explicit || directId, name: user.name || names[0],
      aliases: [...(user.aliases || []), ...names]
    });
    const user = identity(value.user, depth + 1);
    if (user) return merge(user);
    if (explicit || (directId && names.length)) return { id: explicit || directId, name: names[0], aliases: names };
    // A name can be outside the wrapper containing the account ID. Once a
    // role already supplies a name or ID, ignore bare IDs on incidental objects.
    for (const [key, child] of Object.entries(value)) {
      if (!isObject(child) || profileFields.includes(key) || (key !== "profile" && opaque.has(key))) continue;
      const bare = key === "profile" || (allowBareId && !names.length && !directId);
      const profile = identity(child, depth + 1, "", bare);
      if (profile && (profile.id || !names.length)) return merge(profile);
    }
    if (names.length) return { name: names[0], aliases: names };
    return allowBareId && directId ? { id: directId } : null;
  }

  function actorOf(parts, event, selected) {
    const kinds = [event, ...parts.flatMap((p) => [p.action, p.moderation_action, p.type, p.event])]
      .filter((value) => typeof value === "string");
    if (!kinds.some((value) => actionPattern.test(value))) return {};
    const lift = nativeEvent.test(event) ? lifted.test(event) : kinds.some((value) => lifted.test(value));
    // On reversals banned_by can still refer to the original moderator.
    let first;
    for (const field of [...(lift ? removing : applying), ...actorFields]) {
      for (const part of parts) {
        const fieldId = accountKey(part[field + "_user_id"]);
        const profile = identity(part[field], 0, fieldId);
        const id = profile?.id || fieldId || accountKey(part[field + "_id"]) || accountKey(part[field]);
        const names = [profile?.name, ...(profile?.aliases || []), part[field + "_username"], part[field + "_slug"]]
          .filter(nameKey);
        if (!id && !names.length) continue;
        if (first && !(field === first.field && !names.length) &&
            !names.some((name) => first.keys.has(nameKey(name)))) continue;
        if (field === "sender") {
          const target = identity(selected);
          const sameUser = id && target?.id ? id === target.id : target?.name && nameKey(names[0]) === nameKey(target.name);
          if (sameUser) continue;
        }
        // The same person can have a separate name field and ID-bearing
        // profile. A valid ID wins for that person, including reassigned names.
        if (id) return { hidden: matchesUser(null, id), moderator: first?.name || names[0] };
        first ??= { field, name: names[0], keys: new Set(names.map(nameKey)) };
      }
    }
    return first ? { hidden: [...first.keys].some(matchesName), moderator: first.name } : {};
  }

  // Project only moderation metadata and the target. Free-form profile fields
  // and alternate copies of the actor must never cross the document boundary.
  const metadata = [
    "id", "event_id", "eventId", "event", "action", "moderation_action", "type", "permanent",
    "channel_id", "chatroom_id", "created_at", "updated_at", "timestamp", "banned_at",
    "unbanned_at", "superseded_at", "createdAt", "unbannedAt", "supersededAt", "expiresAt",
    "expires_at", "timeout_expires_at", "duration", "duration_seconds",
    "duration_ms", "duration_minutes", "timeout_seconds", "timeout_ms", "timeout_minutes",
    "target_id", "target_user_id", "target_slug", "last_message"
  ];
  const targets = [
    "timed_out_user", "banned_user", "target_user", "muted_user", "target",
    "recipient", "subject", "victim", "affected_user", "chat_user", "user_timed_out", "user_banned",
    "target_username", "timed_out_username", "banned_username", "muted_username", "recipient_username",
    "user", "username", "login", "slug"
  ];
  const profileNames = ["username", "slug", "login", "name", "displayname", "display_name"];
  const profileFields = ["id", "user_id", ...profileNames];

  function scalars(input, keys) {
    const copy = {};
    for (const key of keys) {
      const value = input[key];
      if (value === null || ["string", "number", "boolean"].includes(typeof value)) copy[key] = value;
    }
    return copy;
  }

  function targetOf(parts, native) {
    // Kick's native schema fixes the target at user. A second user elsewhere
    // in the envelope may be a copy of the actor.
    if (native && parts[0].user) return parts[0].user;
    for (const key of targets) {
      for (const part of parts) {
        const target = part[key];
        if (typeof target === "string" && target.trim()) return target;
        if (isObject(target) && (target.user || profileNames.some((f) => nameKey(target[f])))) return target;
      }
    }
    return null;
  }

  function withoutActor(input, selected, native) {
    const copy = scalars(input, metadata);
    for (const key of targets) {
      const target = input[key];
      if (target !== selected) continue;
      if (typeof target === "string") copy[key] = target;
      if (isObject(target)) {
        copy[key] = scalars(target, profileFields);
        if (isObject(target.user)) copy[key].user = scalars(target.user, profileFields);
      }
    }
    if (native) delete copy.last_message;
    // Generic absence of attribution, distinct from a missing actor on the wire.
    // No per-user value is needed to tell these cases apart.
    copy.actor_redacted = true;
    return copy;
  }

  // One traversal for MAIN, the relay and the statistics parser. Unknown
  // envelopes are transparent. Roles, targets and unrelated records are leaves.
  const opaque = new Set([...actorFields, ...applying, ...removing, ...targets,
    "message", "last_message", "chat_message", "channel", "chatroom", "broadcaster", "profile", "raw_profile"]);
  const maxDepth = 16;
  const standalone = (child) =>
    [child.action, child.moderation_action, child.type, child.event].some((v) => typeof v === "string" && actionPattern.test(v)) &&
    targets.some((key) => child[key] != null) &&
    (child.actor_redacted === true || [...actorFields, ...applying, ...removing].some((key) =>
      child[key] != null || child[key + "_username"] != null || child[key + "_id"] != null || child[key + "_user_id"] != null));

  function review(event, input) {
    const candidates = [];
    if (!isModeration(event)) return { data: input, candidates };
    const native = nativeEvent.test(event);

    function visit(root, depth) {
      if (depth > maxDepth) return null;
      if (Array.isArray(root)) {
        const items = root.map((item) => visit(item, depth + 1));
        return items.some((item, i) => item !== root[i]) ? items : root;
      }
      if (!isObject(root)) return root;

      // A single action may split its type, actor and target across wrappers.
      // Batch items are separate scopes. Do not mix their moderators.
      const parts = [];
      const children = new Map();
      function collect(node, level) {
        if (!Array.isArray(node)) parts.push(node);
        const edges = [];
        children.set(node, edges);
        for (const [key, child] of Object.entries(node)) {
          if (opaque.has(key) || (!isObject(child) && !Array.isArray(child))) continue;
          if (level >= maxDepth) {
            edges.push([key, null, true]);
          } else if (key === "events" || ((!native || Array.isArray(node)) && standalone(child))) {
            edges.push([key, visit(child, level + 1), true]);
          } else if (!children.has(child)) {
            edges.push([key, child, false]);
            collect(child, level + 1);
          }
        }
      }
      collect(root, depth);
      const selected = targetOf(parts, native);
      const { hidden, moderator } = actorOf(parts, event, selected);
      const redact = hidden || root.actor_redacted === true;

      function project(node) {
        const candidate = { input: node, moderator: redact ? null : moderator };
        const array = Array.isArray(node);
        if (!array) candidates.push(candidate);
        let result = redact ? (array ? [] : withoutActor(node, selected, native)) : node;
        for (const [key, child, separate] of children.get(node)) {
          const safe = separate ? child : project(child);
          if (safe === result[key]) continue;
          if (result === node) result = array ? node.slice() : { ...node };
          if (redact && !separate) {
            if (native || key === "metadata" || child.username || child.slug) delete safe.id;
            if (!native && key === "metadata" && typeof child.message === "string") safe.message = child.message;
          }
          Object.defineProperty(result, key, { value: safe, enumerable: true, configurable: true, writable: true });
        }
        candidate.input = result;
        return result;
      }

      return project(root);
    }
    return { data: visit(input, 0), candidates };
  }

  function sanitize(event, input) {
    return review(event, input).data;
  }

  function relayData(event, data) {
    if (!isModeration(event)) return data;
    if (typeof data !== "string") return sanitize(event, data);
    let parsed;
    try {
      parsed = JSON.parse(data);
    } catch {
      return data;
    }
    const safe = sanitize(event, parsed);
    return safe === parsed ? data : JSON.stringify(safe);
  }

  return Object.freeze({ matchesUser, isModeration, review, sanitize, relayData });
})();

if (typeof KickModSha256 === "undefined" && typeof module !== "undefined") {
  module.exports = KickModPrivacy;
}
