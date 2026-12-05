/*
 * Alert tones for chat highlights, made with the Web Audio API: no sound files, nothing fetched.
 * Used by content/kick-chat-highlights.js and by the popup's "Test" button.
 */
(() => {
  // each tone: notes as [frequency Hz, start s, length s, wave]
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
    ]
  };
  const DEFAULT_TONE = "chime";
  const LOUDNESS = { chime: 0.5, ping: 0.45, double: 0.16, bell: 0.4 }; // even out how loud they sound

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
    const peak = level * (LOUDNESS[id] ?? 0.4);
    notes.forEach(([frequency, start, length, wave]) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.exponentialRampToValueAtTime(peak, now + start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + length);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + length + 0.05);
    });
  }

  /** Let the page's first click or key unlock audio, so the first alert is not lost. */
  function unlockOnGesture() {
    const unlock = () => {
      audio();
      removeEventListener("pointerdown", unlock, true);
      removeEventListener("keydown", unlock, true);
    };
    addEventListener("pointerdown", unlock, true);
    addEventListener("keydown", unlock, true);
  }

  globalThis.KickModSounds = { TONES: Object.keys(TONES), DEFAULT_TONE, play, unlockOnGesture };
})();
