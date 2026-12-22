// A media element can be connected to Web Audio only once. Compression and
// volume boost share one graph in the isolated world, including in player frames.
(() => {
  const graphs = new WeakMap();
  let context;

  function readable(video) {
    if (!video) return false;
    if (video.srcObject) return true;
    const src = video.currentSrc || video.src;
    if (!src) return false;
    try {
      // A cross-origin media element without CORS would produce silent output.
      return new URL(src, location.href).origin === location.origin ||
        (video.crossOrigin != null && video.readyState >= HTMLMediaElement.HAVE_METADATA);
    } catch {
      return false;
    }
  }

  function resume() {
    if (context.state === "running") return;
    context.resume().catch(() => {});
  }

  function prepare() {
    if (!context) {
      try {
        context = new AudioContext({ latencyHint: "playback" });
      } catch {
        return false;
      }
      // A browser may suspend playback when the tab goes into the background.
      document.addEventListener("pointerdown", resume, true);
      document.addEventListener("keydown", resume, true);
    }
    resume();
    return context.state === "running";
  }

  function attach(video) {
    if (!readable(video) || !prepare()) return null;
    if (graphs.has(video)) return graphs.get(video);
    try {
      const output = context.createGain();
      output.connect(context.destination);
      const source = context.createMediaElementSource(video);
      source.connect(output);
      const graph = { source, output };
      graphs.set(video, graph);
      return graph;
    } catch {
      return null; // Another audio processor already owns this player.
    }
  }

  // Native volume stays in [0, 1]. Only the part above unity uses this gain.
  function boost(video, percent) {
    const graph = percent > 100 ? attach(video) : graphs.get(video);
    if (!graph) return Math.min(100, percent);
    const gain = graph.output.gain;
    const level = Math.max(1, Math.min(2, percent / 100));
    if (level === 1) {
      gain.cancelScheduledValues(context.currentTime);
      gain.value = 1;
    } else {
      gain.setTargetAtTime(level, context.currentTime, .008);
    }
    return percent;
  }

  function compress(video, on) {
    const graph = on ? attach(video) : graphs.get(video);
    if (!graph || Boolean(graph.compressor) === on) return Boolean(graph);
    const { source, output } = graph;
    if (on) {
      const compressor = context.createDynamicsCompressor();
      const settings = { threshold: -28, knee: 24, ratio: 5, attack: .006, release: .25 };
      Object.entries(settings).forEach(([name, value]) => { compressor[name].value = value; });
      const makeup = context.createGain();
      makeup.gain.value = 1.35;
      compressor.connect(makeup);
      makeup.connect(output);
      source.disconnect(output);
      source.connect(compressor);
      Object.assign(graph, { compressor, makeup });
    } else {
      source.disconnect(graph.compressor);
      graph.compressor.disconnect();
      graph.makeup.disconnect();
      graph.compressor = graph.makeup = null;
      source.connect(output);
    }
    return true;
  }

  globalThis.KickModAudio = { readable, prepare, boost, compress };
})();
