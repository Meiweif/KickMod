/*
 * Alert tones for chat highlights, made with the Web Audio API: no sound files, nothing fetched.
 * Used by content/kick-chat-highlights.js and by the popup's "Test" button.
 */
(() => {
  // each tone: notes as [frequency Hz, start s, length s, wave, options]
  // options (all optional): attack s, glide (frequency Hz reached by the end), mix (share of the
  // tone's loudness, 1 by default)
  const TONES = {
    chime: [
      [880, 0, 0.5, "sine"],
      [1318.5, 0.09, 0.6, "sine"]
    ],
    ping: [[1567.98, 0, 0.28, "triangle"]],
    double: [
      [1046.5, 0, 0.11, "square"],
      [1046.5, 0.16, 0.11, "square"]
    ],
    bell: [
      [659.25, 0, 1.1, "sine"],
      [1318.5, 0, 0.7, "sine"],
      [1975.5, 0, 0.4, "sine"]
    ],
    // soft and low: warm waves, gentle attacks, highs cut by the filter below
    softTap: [
      [659.25, 0, 0.2, "triangle", { attack: 0.006, glide: 622, mix: 0.8 }],
      [329.63, 0, 0.24, "sine", { attack: 0.006, mix: 0.6 }]
    ],
    subBass: [
      [110, 0, 0.5, "sine", { attack: 0.018, glide: 65 }],
      [220, 0, 0.22, "triangle", { attack: 0.018, glide: 140, mix: 0.3 }] // so laptop speakers still hear it
    ],
    mellowDouble: [
      [392, 0, 0.16, "triangle", { attack: 0.008 }],
      [196, 0, 0.18, "sine", { attack: 0.008, mix: 0.5 }],
      [523.25, 0.14, 0.2, "triangle", { attack: 0.008 }],
      [261.63, 0.14, 0.22, "sine", { attack: 0.008, mix: 0.5 }]
    ],
    deepTone: [
      [220, 0, 0.75, "sine", { attack: 0.025, mix: 0.85 }],
      [330, 0, 0.5, "triangle", { attack: 0.025, mix: 0.18 }],
      [82.41, 0, 0.85, "sine", { attack: 0.03, mix: 0.6 }]
    ]
  };
  // a low-pass filter per tone (cut-off Hz): keeps the new ones soft, nothing sharp on top
  const FILTER = { softTap: 1800, subBass: 320, mellowDouble: 1400, deepTone: 900 };
  const DEFAULT_TONE = "chime";
  const LOUDNESS = { chime: 0.5, ping: 0.45, double: 0.16, bell: 0.4, softTap: 0.4, subBass: 0.5, mellowDouble: 0.36, deepTone: 0.34 }; // even out how loud they sound

  let context = null;

  function audio() {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Context) {
      return null;
    }
    context ||= new Context();
    if (context.state === "suspended") {
      context.resume().catch(() => {});
    }
    return context;
  }

  /** Play a tone at volume 0..1. Quietly does nothing where audio is not allowed yet. */
  function play(id, volume) {
    const level = Math.min(1, Math.max(0, Number(volume) || 0));
    const notes = TONES[id] || TONES[DEFAULT_TONE];
    const ctx = audio();
    if (!ctx || level === 0) {
      return;
    }
    const now = ctx.currentTime + 0.01;
    const tone = TONES[id] ? id : DEFAULT_TONE;
    const peak = level * (LOUDNESS[tone] ?? 0.4);
    let out = ctx.destination;
    if (FILTER[tone]) {
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = FILTER[tone];
      filter.Q.value = 0.5; // no resonant bump at the cut-off
      filter.connect(ctx.destination);
      out = filter;
    }
    notes.forEach(([frequency, start, length, wave, { attack = 0.012, glide, mix = 1 } = {}]) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const at = now + start;
      osc.type = wave;
      osc.frequency.setValueAtTime(frequency, at);
      if (glide) {
        osc.frequency.exponentialRampToValueAtTime(glide, at + length);
      }
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * mix), at + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
      osc.connect(gain).connect(out);
      osc.start(now + start);
      osc.stop(now + start + length + 0.05);
    });
  }

  /** Let the page's first click or key unlock audio, so the first alert is not lost. */
  function unlockOnGesture(signal) {
    const unlock = () => {
      audio();
      removeEventListener("pointerdown", unlock, true);
      removeEventListener("keydown", unlock, true);
    };
    addEventListener("pointerdown", unlock, { capture: true, signal });
    addEventListener("keydown", unlock, { capture: true, signal });
  }

  globalThis.KickModSounds = { TONES: Object.keys(TONES), DEFAULT_TONE, play, unlockOnGesture };
})();
