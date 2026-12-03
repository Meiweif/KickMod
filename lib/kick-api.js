/* global KickModApi */

const KickModApi = {
  channelCache: new Map(),

  normalizeSlug(value) {
    return String(value || "")
      .trim()
      .toLowerCase()
      .replace(/^@+/, "");
  },

  isLatinSlug(value) {
    const slug = this.normalizeSlug(value);
    return slug.length >= 2 && slug.length <= 32 && /^[a-z0-9][a-z0-9_.-]*$/.test(slug);
  },

  // public endpoints only: the user's Kick session is never sent
  async fetchJson(url) {
    try {
      const res = await fetch(url, { credentials: "omit" });
      if (!res.ok) {
        return null;
      }
      return await res.json();
    } catch {
      return null;
    }
  },

  async fetchChannelBundle(slug) {
    const key = this.normalizeSlug(slug);
    const cached = this.channelCache.get(key);
    if (cached && Date.now() - cached.fetchedAt < KickModConstants.PROFILE_CACHE_TTL_MS) {
      return cached.data;
    }

    const encoded = encodeURIComponent(key);
    const v2 = await this.fetchJson(`https://kick.com/api/v2/channels/${encoded}`);
    const v1 = v2 ? null : await this.fetchJson(`https://kick.com/api/v1/channels/${encoded}`);

    const data = {
      slug: key,
      channelId: v2?.id || v1?.id || null,
      chatroomId: v2?.chatroom?.id || v1?.chatroom?.id || null,
      verified: this.pickVerified(v2) || this.pickVerified(v1),
      displayName: v2?.user?.username || v2?.slug || v1?.user?.username || key,
      livestream: v2?.livestream || v1?.livestream || null
    };

    if (data.chatroomId) {
      this.channelCache.set(key, { fetchedAt: Date.now(), data });
    }
    return data;
  },

  async postRealtime(path, body) {
    try {
      const res = await fetch(`${KickModConstants.REALTIME_API}${path}`, {
        method: "POST",
        credentials: "omit",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "x-app-platform": "web"
        },
        body: JSON.stringify(body)
      });
      if (!res.ok) {
        console.warn(`[KickMod] ${path} answered ${res.status}`);
        return null;
      }
      return await res.json();
    } catch (error) {
      console.warn(`[KickMod] ${path} failed: ${error?.message || error}`);
      return null;
    }
  },

  /** { provider: "centrifugo" | "pusher", credentials } for a channel's chat. */
  async fetchRealtimeConnection(channelId, clientId) {
    const json = await this.postRealtime(`/channels/${encodeURIComponent(channelId)}/chat/connection`, {
      client: { id: clientId, type: "web" },
      capabilities: { accepted_providers: [{ provider: "pusher" }, { provider: "centrifugo" }] }
    });
    return json?.data?.connections?.[0] || null;
  },

  async fetchRealtimeToken(clientId) {
    const json = await this.postRealtime("/auth/connection", { client_id: clientId });
    return json?.data?.token || json?.token || null;
  },

  async fetchChatroomId(slug) {
    const bundle = await this.fetchChannelBundle(slug);
    return bundle?.chatroomId || null;
  },

  async validateChannel(slug) {
    if (!this.isLatinSlug(slug)) {
      return { ok: false, error: "invalid_format" };
    }
    const bundle = await this.fetchChannelBundle(slug);
    if (!bundle?.chatroomId) {
      return { ok: false, error: "not_found" };
    }
    return { ok: true, slug: bundle.slug, verified: bundle.verified };
  },

  pickViewerCount(livestream) {
    if (!livestream || typeof livestream !== "object") {
      return null;
    }
    const candidates = [
      livestream.viewer_count,
      livestream.viewers,
      livestream.viewerCount,
      livestream.live_viewers,
      livestream.active_viewers,
      livestream.stream_viewers,
      livestream.concurrent_viewers
    ];
    for (const raw of candidates) {
      const n = Number(raw);
      if (Number.isFinite(n) && n >= 0) {
        return Math.floor(n);
      }
    }
    return null;
  },

  async getChannelLiveInfo(slug) {
    const key = this.normalizeSlug(slug);
    this.channelCache.delete(key);
    const bundle = await this.fetchChannelBundle(key);
    if (!bundle?.chatroomId) {
      return { ok: false, error: "not_found" };
    }
    const live = this.isLivestreamLive(bundle);
    return {
      ok: true,
      live,
      verified: Boolean(bundle.verified),
      viewerCount: live ? this.pickViewerCount(bundle.livestream) : null
    };
  },

  pickVerified(data) {
    if (!data || typeof data !== "object") {
      return false;
    }
    return Boolean(
      data.verified ||
      data.verified_at ||
      data.is_verified ||
      data.user?.verified ||
      data.user?.verified_at ||
      data.channel?.verified
    );
  },

  async isChannelLive(slug) {
    const key = this.normalizeSlug(slug);
    this.channelCache.delete(key);
    const bundle = await this.fetchChannelBundle(key);
    return this.isLivestreamLive(bundle);
  },

  isLivestreamLive(bundle) {
    const ls = bundle?.livestream;
    if (!ls || typeof ls !== "object") {
      return false;
    }
    if (ls.is_live === false || ls.is_live === 0) {
      return false;
    }
    return Boolean(ls.id || ls.session_title || ls.slug);
  },

  /**
   * One profile lookup for the user card, made only on click.
   * Returns null when Kick has no such user; throws when the request fails or is aborted.
   */
  async fetchUserCard(username, slug, signal) {
    const name = this.normalizeSlug(username);
    // channel addresses use "-" where the username has "_"
    const candidates = [...new Set([this.normalizeSlug(slug), name, name.replace(/_/g, "-")].filter(Boolean))];

    for (const candidate of candidates) {
      const res = await fetch(`https://kick.com/api/v2/channels/${encodeURIComponent(candidate)}`, {
        credentials: "omit",
        headers: { Accept: "application/json" },
        signal
      });
      if (res.status === 404) {
        continue;
      }
      if (!res.ok) {
        throw new Error(`profile request answered ${res.status}`);
      }
      const data = await res.json();
      const avatar =
        data.user?.profile_pic || data.user?.profile_picture || data.profile_pic || data.profile_picture;
      const joinedAt = Date.parse(data.chatroom?.created_at);
      const followers = Number(data.followers_count ?? data.followersCount ?? NaN);
      return {
        username: data.user?.username || username,
        slug: data.slug || candidate,
        avatar: typeof avatar === "string" && avatar.startsWith("https://") ? avatar : null,
        joinedAt: Number.isFinite(joinedAt) ? joinedAt : null,
        userId: data.user_id ?? data.user?.id ?? null,
        channelId: data.id ?? null,
        followers: Number.isFinite(followers) ? followers : null,
        verified: this.pickVerified(data)
      };
    }
    return null;
  }
};
