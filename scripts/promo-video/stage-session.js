// runs in the statistics page; copied from ../promo-banners/capture.mjs
(translated) => {
    const real = KickModTracker.getChannelData;
    KickModTracker.getChannelData = (slug) => ({ ...real(slug), connection: "connected" });
    const session = KickModTracker.getPageSession("turbonova");
    const now = Date.now();
    const MINUTES = 45;
    session.startedAt = now - MINUTES * 60000 + 40000;
    // [minutes ago, type, target, moderator, timeout minutes, message, unbanned]
    const log = [
      [1, "ban", "spam_bot_404", "ShadowByte", 0, "FREE SKINS!! check my profile now"],
      [2, "timeout", "caps_lock_kid", "mod_helper", 10, "WHY IS NOBODY ANSWERING ME"],
      [3, "delete", "promo_guy77", "unknown", 0, "cheap followers, link in bio"],
      [5, "timeout", "salty_viewer", "ShadowByte", 60, "this streamer is so bad lol"],
      [6, "ban", "link_dropper", "luna_mod", 0, "click here to claim your prize"],
      [8, "timeout", "spoiler_sam", "mod_helper", 5, "he loses the next round btw"],
      [11, "ban", "sleepy_otter", "ShadowByte", 0, "wrong chat, sorry", true],
      [13, "delete", "emote_flood", "unknown", 0, "W W W W W W W W W W W W"],
      [15, "timeout", "backseat_bob", "pixel_mod", 5, "go left, no, LEFT"],
      [18, "ban", "gift_scam_77", "mod_helper", 0, "I am giving away 100 subs, DM me"],
      [21, "timeout", "angry_andy", "ShadowByte", 30, "unfollowing right now"],
      [23, "timeout", "caps_lock_kid", "luna_mod", 5, "HELLOOOOO"],
      [26, "ban", "crypto_king9", "ShadowByte", 0, "100x coin launching tonight"],
      [28, "delete", "night_crawler", "unknown", 0, "my number is in my bio"],
      [30, "timeout", "copy_paster", "mod_helper", 10, "pasta pasta pasta"],
      [33, "ban", "view_bot_ad", "pixel_mod", 0, "get viewers cheap"],
      [35, "timeout", "drama_fan", "ShadowByte", 5, "did you all see what happened"],
      [38, "ban", "troll_9000", "luna_mod", 0, "ratio"],
      [40, "timeout", "backseat_bob", "mod_helper", 10, "you should have bought armor"],
      [43, "timeout", "first_timer", "ShadowByte", 1, "can i get mod"]
    ];
    const buckets = new Map();
    for (let i = 0; i < MINUTES; i++) {
      const messages = Math.round(120 + 55 * Math.sin(i / 5) + 28 * Math.sin(i / 1.7) + (i > 31 && i < 37 ? 90 : 0));
      buckets.set(String(i), { bans: 0, timeouts: 0, messages });
    }
    log.slice().reverse().forEach(([ago, type, target, moderator, minutes, lastMessage, unbanned], i) => {
      const createdAt = now - ago * 60000 + 20000;
      const record = { id: `demo-${i}`, actionType: type, target, moderator, lastMessage: translated[lastMessage] || lastMessage, createdAt };
      if (type === "timeout") record.durationSeconds = minutes * 60;
      if (unbanned) record.unbannedAt = createdAt + 120000;
      (type === "delete" ? session.deletions : session.actions).push(record);
      if (type !== "delete") {
        buckets.get(String(Math.min(MINUTES - 1, MINUTES - ago)))[type === "ban" ? "bans" : "timeouts"] += 1;
      }
    });
    // a few busier minutes, so the bars differ
    [[9, 2], [24, 3], [34, 4]].forEach(([minute, extra]) => (buckets.get(String(minute)).timeouts += extra - 1));
    session.minuteBuckets = buckets;
    session.messageCount = [...buckets.values()].reduce((sum, b) => sum + b.messages, 0);
    session.chatters = new Set(Array.from({ length: 1284 }, (_, i) => i));
    session.wordMeta = new Map([["W", 640], ["clutch", 410], ["KEKW", 388], ["clip", 275], ["GG", 214]].map(([w, n]) => [w, { display: w, totalHits: n }]));
    session.revision = 1;
    window.dispatchEvent(new Event("resize"));
}
