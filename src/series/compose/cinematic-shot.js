/* Analytic camera and cut sampling. Every frame is independent of playback order. */
(function () {
  const rad = Math.PI / 180;
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const smooth = (x) => x * x * (3 - 2 * x);
  function progress(t, c) {
    // Integrate linearly changing speed over two equal intervals.
    if (c.speedRamp) {
      const [a, b, d] = c.speedRamp;
      const u = t - 0.5;
      const area =
        u <= 0
          ? a * t + (b - a) * t * t
          : (a + b) / 4 + b * u + (d - b) * u * u;
      t = clamp((4 * area) / (a + 2 * b + d));
    }
    if (c.easing === "exponential") return (2 ** (6 * t) - 1) / 63;
    if (c.easing === "ease-out") return 1 - (1 - t) ** 3;
    return c.easing === "smooth" ? smooth(t) : t;
  }
  function pose(c, t) {
    const p = progress(t, c);
    if (c.path) {
      const i = c.path.findIndex((k, j) => j > 0 && k.at >= p);
      const a = c.path[i - 1],
        b = c.path[i],
        u = (p - a.at) / (b.at - a.at);
      return {
        zoom: mix(a.zoom, b.zoom, u),
        yaw: mix(a.yaw, b.yaw, u),
        pitch: mix(a.pitch, b.pitch, u),
        roll: mix(a.roll, b.roll, u),
        x: mix(a.focus[0], b.focus[0], u),
        y: mix(a.focus[1], b.focus[1], u),
      };
    }
    const move = c.movement,
      fly = move === "fpv-flight";
    const k = move === "locked" ? 0 : p;
    const [z0, z1] =
      c.zoom ??
      (move === "pullback"
        ? [2.5, 0.9]
        : move === "macro-push"
          ? [0.94, 4]
          : fly
            ? [0.7, 2.4]
            : move === "dolly"
              ? [0.86, 1.37]
              : [1, 1]);
    const orbit = move === "orbit";
    return {
      zoom: z0 * (z1 / z0) ** k,
      yaw: (c.degrees ?? (orbit ? 160 : fly ? 70 : 0)) * k,
      pitch:
        move === "crane"
          ? mix(-26, 32, k)
          : fly
            ? 15 * Math.sin(k * 2 * Math.PI)
            : orbit
              ? 8 * Math.sin(k * Math.PI)
              : 0,
      roll: (c.roll ?? 0) * k + (fly ? 17 * Math.sin(k * 2 * Math.PI) : 0),
      x:
        (c.focus?.[0] ?? 0) +
        (move === "tracking"
          ? mix(-0.36, 0.36, k)
          : fly
            ? 0.24 * Math.sin(2 * Math.PI * k)
            : 0),
      y: (c.focus?.[1] ?? 0) + (move === "crane" ? mix(0.25, -0.25, k) : 0),
    };
  }
  window.cinematicShotPlayer = function (g, e, duration, w, h) {
    const { shot, previous, returnTo, startBeat, bpm } = e.direction;
    const m = e.motion,
      scale = Math.min(w / 1080, h / 1920);
    g.canvas.setAttribute(
      "aria-label",
      shot.label || shot.subject + " · " + shot.environment,
    );
    function paint(s, t, beat, alpha = 1, entry = 1, exit = false) {
      if (alpha <= 0) return;
      const camera = pose(s.camera, t);
      const p = exit ? 1 : entry;
      const cut = shot.transition;
      // Begin a match on the outgoing lens, then move to the incoming
      // orientation. Different subjects can share the same screen footprint.
      if (cut === "match" && previous && p < 1) {
        const from = pose(previous.camera, 1);
        for (const axis of ["x", "y", "zoom", "roll", "pitch", "yaw"])
          camera[axis] = mix(from[axis], camera[axis], p);
      }
      const boost =
        cut === "infinite-zoom"
          ? 0.65 + 0.35 * p
          : cut === "dive-through"
            ? 1 + 2.6 * (1 - p) ** 3
            : cut === "zoom-through"
              ? 1 + 0.72 * (1 - p)
              : 1;
      const pulse = s.effects.includes("pulse")
        ? 0.035 * Math.exp(-7 * (beat % 1))
        : 0;
      const zoom = Math.max(0.6, mix(1, camera.zoom * boost * (1 + pulse), m));
      g.save();
      g.setTransform(scale, 0, 0, scale, w / 2, h / 2);
      if (cut === "wipe" && p < 1) {
        g.beginPath();
        g.rect(-540, -960, 1080 * p, 1920);
        g.clip();
      }
      // Composite complete layers, so transparent particles and solid geometry
      // have the same dissolve and perspective on a scrub as during export.
      if (alpha < 1) {
        layer ??= document.createElement("canvas");
        if (layer.width !== w || layer.height !== h) {
          layer.width = w;
          layer.height = h;
        }
      }
      const ctx =
        alpha < 1 ? layer.getContext("2d", { willReadFrequently: false }) : g;
      ctx.save();
      ctx.setTransform(scale, 0, 0, scale, w / 2, h / 2);
      ctx.fillStyle = "#050916";
      ctx.fillRect(-540, -960, 1080, 1920);
      ctx.save();
      ctx.translate(
        -540 * camera.x * m + (cut === "whip" ? m * 760 * (1 - p) ** 3 : 0),
        -960 * camera.y * m,
      );
      ctx.rotate(camera.roll * rad * m);
      ctx.scale(zoom, zoom);
      window.drawCinematicWorld(ctx, {
        ...s,
        palette: e.palette,
        seed: e.seed,
        time: ((beat * 60) / bpm) * m,
        beat: beat * m,
        progress: t * m,
        yaw: camera.yaw * rad * m,
        pitch: camera.pitch * rad * m,
      });
      ctx.restore();
      if (s.effects.includes("vignette")) {
        const shade = ctx.createRadialGradient(0, 0, 340, 0, 0, 1070);
        shade.addColorStop(0, "transparent");
        shade.addColorStop(1, "rgba(0,0,16,0.66)");
        ctx.fillStyle = shade;
        ctx.fillRect(-540, -960, 1080, 1920);
      }
      if (s.label) {
        ctx.font = "700 46px 'DM Sans',sans-serif";
        ctx.textAlign = "center";
        ctx.shadowColor = "#000";
        ctx.shadowBlur = 14;
        ctx.fillStyle = "#fff";
        ctx.fillText(s.label, 0, 618, 912);
      }
      ctx.restore();
      if (alpha < 1) {
        g.resetTransform();
        g.globalAlpha = alpha;
        g.drawImage(layer, 0, 0);
      }
      g.restore();
    }
    let layer;
    return (seconds) => {
      const t = clamp(seconds / duration),
        beat = startBeat + shot.beats * t;
      const p = smooth(clamp(t * Math.max(3, shot.beats * 1.5)));
      const end = returnTo
        ? smooth(clamp(1 - (1 - t) * Math.max(3, shot.beats)))
        : 0;
      if (p < 1 && previous && m > 0) {
        paint(previous, 1, startBeat, 1, 1, true);
        paint(shot, t, beat, shot.transition === "wipe" ? 1 : p, p);
      } else paint(shot, t, beat);
      if (end > 0) paint(returnTo, 0, 0, end, 1, true);
    };
  };
})();
