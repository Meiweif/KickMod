// The invented chat of the demo, copied from ../promo-banners/capture.mjs
// name, [7TV id, 1x width, animated]
export const EMOTES = {
  KEKW: ["01F61B1440000991F7SWQNMVX7", 32],
  Pepega: ["01EZTD6KQ800012PTN006Q50PV", 32],
  catJAM: ["01F6MQ33FG000FFJ97ZB8MWV52", 32, 1],
  PogU: ["01F6M3N17G000B5V5G2M2RYJN7", 32],
  OMEGALUL: ["01M35KZ5SVTB12V1B95Y4FEA1Q", 32],
  GIGACHAD: ["01F6MZGCNG000255K4X1K7NTHR", 32, 1],
  aware: ["01FFWH9WV80000JT8GHDKHJNZC", 35, 1],
  FeelsStrongMan: ["01F604RDP8000B1Q26TYT3H5PQ", 32],
  Clap: ["01F6NE9AER000CKKT9BSDYGT0J", 32, 1],
  W: ["01GM9KFF4G000BYX6NYFV0K5MZ", 32, 1],
  peepoHappy: ["01F6RC8C1G0003SBEQ3QZTEE99", 43],
  monkaS: ["01F78CHJ2G0005TDSTZFBDGMK4", 32],
  EZ: ["01F9FS6EEG0006XXD6DX0K9Y04", 32],
  Sadge: ["01EZPG1FN80001SNAW00ADK2DY", 42],
  LULW: ["01F22WE74G000F9Q0G00A2DE8N", 28],
  POGGERS: ["01F6P0803G000898NRWSAKGYXT", 32]
};

// name, Kick colour, Kick role badges, KickMod badge tier (0 Scout .. 3 Godmode), KickMod name style
// the order is the chat order: the tiers sit on rows 2, 6, 10 and 14
export const CHAT = [
  { name: "night_crawler", color: "#BC66FF", roles: ["subscriber"], text: "this round is insane PogU" },
  { name: "pixel_nomad", color: "#FFD899", roles: ["subscriber"], tier: 0, style: "#7df9c2", text: "already clipped that EZ" },
  { name: "luna_plays", color: "#FF9D00", roles: ["subscriber"], text: "catJAM catJAM this song" },
  { name: "Kira_99", color: "#FBCFD8", text: "first time here, hi chat peepoHappy" },
  { name: "dusk_walker", color: "#B9D6F6", text: "1v4?? no shot monkaS" },
  { name: "VortexGG", color: "#31D6C2", roles: ["vip"], tier: 1, style: "fx:tide", text: "he's got this, trust Clap" },
  { name: "skyline_77", color: "#72ACFF", text: "BEHIND YOU Pepega" },
  { name: "alex_stream", color: "#93EBE0", roles: ["verified"], text: "OMEGALUL he turned around", reply: "skyline_77" },
  { name: "frostbite_tv", color: "#1475E1", roles: ["subscriber"], style: "fx:glacier", text: "clip it clip it clip it" },
  { name: "ShadowByte", color: "#75FD46", roles: ["moderator"], tier: 2, style: "fx:aurora", text: "enjoy the clutch everyone Clap" },
  { name: "zenith_pro", color: "#FF7CFF", text: "W W W" },
  { name: "solar_flare", color: "#FFD76A", roles: ["subscriber"], text: "you said it was over KEKW" },
  { name: "neon_drifter", color: "#FF8FCF", style: "fx:orchid", text: "love this stream Clap" },
  { name: "TurboNova", color: "#FF9D00", roles: ["founder"], tier: 3, style: "fx:ember", text: "THAT FLICK GIGACHAD" },
  { name: "cyber_punk", color: "#C6E56B", roles: ["og"], style: "fx:ultraviolet", text: "GG @TurboNova W" }
];

export const SPAM = { name: "promo_guy77", color: "#DEB2FF", text: "FREE SKINS!! check my profile now" };
let lines = [];
export const setLines = (next) => (lines = next);
export const messageId = (i) => `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`;

export const ROLE_TEXT = { subscriber: "Subscriber", moderator: "Moderator", vip: "VIP", og: "OG", verified: "Verified channel", founder: "Founder" };

/** Kick's chat history answer, for the channel Kick is asking about. */
export function history(chatId) {
  const start = Date.now() - lines.length * 4000;
  const messages = lines.map((line, i) => {
    const metadata = { message_ref: String(start + i * 4000) };
    if (line.reply !== undefined) {
      const to = lines.findIndex((other) => other.name === line.reply);
      metadata.original_sender = { id: 1000 + to, username: lines[to].name };
      metadata.original_message = { id: messageId(to), content: lines[to].text };
    }
    return {
      id: messageId(i),
      chat_id: chatId,
      user_id: 1000 + i,
      content: line.text,
      type: line.reply === undefined ? "message" : "reply",
      metadata: JSON.stringify(metadata),
      sender: {
        id: 1000 + i,
        slug: line.name.toLowerCase().replace(/_/g, "-"),
        username: line.name,
        identity: {
          color: line.color,
          badges: (line.roles || []).map((type) => ({ type, text: ROLE_TEXT[type], ...(type === "subscriber" ? { count: 3 } : {}) })),
          badges_v2: []
        }
      },
      created_at: new Date(start + i * 4000).toISOString(),
      thread_parent_id: null
    };
  });
  // Kick sends the newest first
  return { data: { messages: messages.reverse(), cursor: "0", pinned_message: null }, message: "OK" };
}

