/* One Shape, Many Worlds. The scene owns the clock, including when rendering
   frames out of order. Generate the star field and cloud bands only at mount. */
(function () {
  const elements = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  const tau = Math.PI * 2;
  const clamp = (x) => Math.max(0, Math.min(1, x));
  function smooth(a, b, v) {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  }
  elements.cinematic = {
    absolute: true,
    markup: () =>
      '<canvas style="display:block" role="img" aria-label="A vinyl record becomes the rings of Saturn and returns"></canvas>',
    setup(node, e, { DUR, frame, K }) {
      const canvas = node.querySelector("canvas");
      const w = (canvas.width = frame?.w ?? 1920),
        h = (canvas.height = frame?.h ?? 1080);
      const k = frame?.screen?.k ?? 1;
      canvas.style.width = w / k + "px";
      canvas.style.height = h / k + "px";
      const g = canvas.getContext("2d", {
        alpha: false,
        willReadFrequently: false,
      });
      if (e.direction) return window.cinematicShotPlayer(g, e, DUR, w, h);
      const scale = Math.min(w, h) / 540,
        extentX = w / (2 * scale),
        extentY = h / (2 * scale);
      const radius = Math.hypot(extentX, extentY) + 2;
      const rnd = K.rng(e.seed);
      const pts = Array.from({ length: 630 }, () => [
        rnd() * tau,
        rnd(),
        rnd(),
        rnd(),
      ]);
      const grain = Array.from({ length: 230 }, () => [rnd(), rnd(), rnd()]);
      function shade(h, s, l, a = 1) {
        if (e.palette === "aurora") h += 112;
        if (e.palette === "noir") {
          s = h <= 15 ? 83 : 6;
          h = h <= 15 ? 355 : 218;
        }
        return "hsla(" + h + "," + s + "%," + l + "%," + a + ")";
      }
      const ink = shade(220, 56, 7),
        night = shade(198, 64, 15),
        ice = shade(169, 82, 72),
        ivory = shade(44, 95, 90),
        amber = shade(38, 94, 65),
        hot = shade(12, 90, 59);
      function gradient(gr, colors) {
        colors.forEach(([p, v]) => gr.addColorStop(p, v));
        return gr;
      }
      function disk(x, y, r, col) {
        g.beginPath();
        g.arc(x, y, r, 0, tau);
        g.fillStyle = col;
        g.fill();
      }
      function ring(r, w, col, x = 0, y = 0) {
        g.lineWidth = w;
        g.strokeStyle = col;
        g.beginPath();
        g.arc(x, y, r, 0, tau);
        g.stroke();
      }
      function line(x, y, X, Y, w, col) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(X, Y);
        g.lineWidth = w;
        g.strokeStyle = col;
        g.stroke();
      }
      function haze(x, y, r, col) {
        const f = g.createRadialGradient(x, y, 0, x, y, r);
        f.addColorStop(0, col);
        f.addColorStop(1, "transparent");
        disk(x, y, r, f);
      }
      function spark(x, y, r, col) {
        g.save();
        g.translate(x, y);
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(0, -r * 1.6);
        for (let n = 0; n < 4; n++) {
          g.quadraticCurveTo(0, 0, n % 2 ? 1.6 * r : r, 0);
          g.rotate(Math.PI / 2);
        }
        g.fill();
        g.restore();
      }
      function space(flight, roll) {
        g.fillStyle = ink;
        g.fillRect(-extentX, -extentY, 2 * extentX, 2 * extentY);
        haze(-170, -280, 480, shade(183, 83, 28, 0.72));
        haze(185, 250, 420, shade(15, 95, 45, 0.48));
        g.save();
        g.rotate(roll);
        for (const [a, k, z, l] of pts) {
          let depth = (z + flight * 0.24) % 1,
            r = (22 + k * 530) / (1.45 - depth),
            x = r * Math.cos(a),
            y = r * Math.sin(a);
          if (r > radius) continue;
          const streak = clamp(flight) * clamp(4 - flight) * 0.12;
          g.globalAlpha =
            (0.18 + 0.78 * l) * clamp((1 - depth) * 12) * clamp(depth * 15);
          if (streak > 0.003)
            line(
              x,
              y,
              x * (1 + streak),
              y * (1 + streak),
              0.6 + 1.8 * l,
              l > 0.8 ? amber : ice,
            );
          else if (l > 0.978) spark(x, y, 5 + k * 6, ivory);
          else disk(x, y, 0.6 + l * 1.4, ivory);
        }
        g.restore();
      }
      function record(t, zoom, twist) {
        g.save();
        g.scale(zoom, zoom);
        g.rotate(twist);
        if (zoom < 2.2) {
          haze(0, 0, 430, shade(171, 87, 58, 0.45));
          ring(320, 1.6, ice);
          for (let i = 0; i < 120; i++) {
            g.rotate(tau / 120);
            line(
              0,
              327,
              0,
              i % 5 ? 332 : 342,
              i % 5 ? 1 : 3,
              i % 5 ? ice : ivory,
            );
          }
          ring(358, 1.5, shade(180, 80, 65, 0.5));
          for (let i = -22; i <= 22; i++) {
            const h =
              (3 +
                18 * Math.pow(Math.cos(i * 0.72 + (t * tau) / 4), 8) +
                9 * Math.sin(2 * i) ** 2) *
              (1 - Math.abs(i) / 25);
            line(i * 7, 408 - h, i * 7, 408 + h, 3, amber);
          }
          spark(-30, -406, 22, ivory);
          line(-133, -406, -68, -406, 2, ice);
          line(10, -406, 110, -406, 2, ice);
        }
        if (zoom < 6) {
          let cone = g.createConicGradient(
            -0.49 + 0.07 * Math.sin((t * tau) / 4),
            0,
            0,
          );
          for (const [p, col] of [
            [0, ink],
            [0.055, night],
            [0.102, shade(178, 45, 40)],
            [0.14, night],
            [0.22, ink],
            [0.35, night],
            [0.4, ink],
            [0.54, ink],
            [0.61, shade(190, 37, 43)],
            [0.66, night],
            [0.7, ink],
            [0.85, shade(25, 47, 27)],
            [0.92, ink],
            [1, ink],
          ])
            cone.addColorStop(p, col);
          disk(0, 0, 304, cone);
          for (let i = 0; i < 66; i++)
            ring(
              107 + i * 2.88,
              i % 11 ? 0.9 : 2.8,
              i % 11 ? shade(193, 86, 82, 0.25) : ink,
            );
          ring(301, 3, ice);
          ring(306, 4, ink);
          ring(310, 2, amber);
          ring(102, 3, ivory);
        }
        g.rotate((t * tau) / 8);
        disk(
          0,
          0,
          97,
          gradient(g.createLinearGradient(-30, -90, 62, 70), [
            [0, amber],
            [0.38, hot],
            [1, shade(3, 85, 42)],
          ]),
        );
        ring(87, 1.8, ivory);
        ring(82, 1, ivory);
        g.save();
        g.beginPath();
        g.arc(0, 0, 81, 0, tau);
        g.clip();
        for (let j = 0; j < 7; j++)
          line(-85, 18 + 7 * j, 85, 18 + 7 * j, 3.5, ink);
        g.restore();
        spark(0, -49, 17, ivory);
        spark(-31, -39, 6, ivory);
        spark(31, -39, 6, ivory);
        disk(0, 0, 23, ink);
        ring(18, 1.7, amber);
        ring(13, 1.2, ivory);
        g.restore();
        if (zoom < 2.6) {
          g.save();
          g.scale(zoom, zoom);
          g.rotate(twist);
          g.lineCap = "round";
          for (const [w, col] of [
            [23, ink],
            [15, ivory],
            [7, shade(195, 18, 60)],
            [3, ivory],
          ]) {
            line(203, -341, 210, -76, w, col);
            line(210, -76, 164, 19, w, col);
          }
          disk(203, -341, 37, ink);
          ring(32, 3, ivory, 203, -341);
          disk(203, -341, 22, amber);
          disk(203, -341, 9, ink);
          g.translate(163, 20);
          g.rotate(0.45);
          g.fillStyle = ink;
          g.fillRect(-20, -28, 40, 65);
          g.fillStyle = hot;
          g.fillRect(-15, -22, 30, 48);
          g.fillStyle = ivory;
          g.fillRect(-10, -16, 20, 13);
          g.restore();
        }
      }
      function tunnel(f, m, fade = 1) {
        g.save();
        g.rotate(m * f * 0.72);
        for (let i = 0; i < 14; i++) {
          const u = (i / 14 + f * m * 0.46) % 1,
            r = 19 * Math.pow(radius / 19, u);
          g.globalAlpha = fade * Math.sin(Math.PI * u) ** 0.6;
          ring(r, Math.max(1, r * 0.004), i % 3 ? ice : amber);
          for (let j = 0; j < 3; j++) {
            let a = i * 0.37 + (j * tau) / 3;
            g.strokeStyle = i % 3 ? ice : hot;
            g.lineWidth = 0.024 * r;
            g.beginPath();
            g.arc(0, 0, r + 0.024 * r, a, a + 0.52);
            g.stroke();
          }
        }
        g.restore();
      }
      function planet(t, r, tilt, open) {
        g.save();
        g.rotate(tilt);
        g.scale(r / 130, r / 130);
        haze(0, 0, 266, shade(30, 93, 57, 0.8));
        function arcs(near) {
          g.save();
          g.scale(1, open);
          for (let i = 0; i < 84; i++) {
            if ((i > 48 && i < 54) || (i > 68 && i < 71)) continue;
            g.beginPath();
            g.arc(
              0,
              0,
              163 + i * 1.53,
              near ? 0 : Math.PI,
              near ? Math.PI : tau,
            );
            g.strokeStyle =
              i < 21 ? ice : i < 49 ? ivory : i < 69 ? amber : hot;
            g.globalAlpha = 0.45 + 0.45 * Math.sin(0.25 * i) ** 2;
            g.lineWidth = i % 4 ? 1.8 : 0.6;
            g.stroke();
          }
          g.restore();
        }
        arcs(false);
        g.save();
        disk(0, 0, 130, amber);
        g.clip();
        const sky = gradient(g.createLinearGradient(0, -134, 0, 132), [
          [0, ice],
          [0.21, ivory],
          [0.35, amber],
          [0.62, hot],
          [0.7, amber],
          [1, hot],
        ]);
        g.fillStyle = sky;
        g.fillRect(-135, -135, 270, 270);
        for (const [a, b, z] of grain) {
          let y = 260 * a - 130;
          g.beginPath();
          g.moveTo(-134, y);
          g.bezierCurveTo(
            -44,
            y + 13,
            60,
            y + 10 + 3 * Math.sin(t + b * 8),
            134,
            y,
          );
          g.strokeStyle =
            b > 0.44 ? shade(20, 80, 33, 0.23) : shade(44, 91, 86, 0.35);
          g.lineWidth = z * 3;
          g.stroke();
        }
        const shadow = gradient(
          g.createRadialGradient(-85, -97, 10, -79, -90, 248),
          [
            [0, shade(50, 85, 94, 0.65)],
            [0.42, shade(26, 100, 75, 0)],
            [0.65, shade(225, 64, 10, 0.2)],
            [0.91, shade(223, 62, 9, 0.97)],
            [1, night],
          ],
        );
        disk(0, 0, 130, shadow);
        g.restore();
        g.beginPath();
        g.arc(0, 0, 130, 2.58, 5.75);
        g.strokeStyle = ivory;
        g.lineWidth = 2.6;
        g.stroke();
        arcs(true);
        g.restore();
      }

      return (seconds) => {
        // Reuse the exact opening pose at the seam. No accumulated transforms.
        const t = seconds >= DUR ? 0 : 16 * clamp(seconds / DUR);
        const m = e.motion;
        const pulse =
          Math.exp(-(t % 1) * 8) * smooth(0, 1, t) * smooth(16, 15, t);
        g.setTransform(scale, 0, 0, scale, w / 2, h / 2);
        const glide = clamp((t - 4) / 4),
          flight = glide * 4;
        const roll =
          m *
          (0.35 * Math.sin((t * tau) / 16) + 1.33 * Math.sin(glide * Math.PI));
        space(t >= 14 ? 0 : flight * m, roll);
        if (t < 4) {
          // The spindle hole is a mask. Expand it before the cut so the
          // viewer is already looking down the tunnel on beat five.
          const v = t / 4,
            z =
              Math.exp(m * (v * 0.35 + 3.55 * v ** 5)) *
              (1 + 0.024 * pulse * m);
          record(t, z, -m * (0.2 * v + 1.4 * v ** 4));
          if (m > 0 && t > 2.6) {
            g.save();
            g.beginPath();
            g.arc(0, 0, 12 * z, 0, tau);
            g.clip();
            space(0, roll);
            tunnel(0, m);
            g.restore();
          }
        } else if (t < 14) {
          if (t < 8) tunnel(t - 4, m, 1 - smooth(7.4, 8, t));
          if ((t > 6.75 && m > 0) || t >= 8) {
            const reveal = smooth(6.75, 8, t),
              swing = smooth(8, 9.58, t),
              returning = smooth(12.65, 14, t);
            const size =
              205 - 88 * swing + 14 * smooth(9.6, 12.7, t) + 77 * returning;
            const r =
              (124 + m * (size - 124)) *
              (1 + m * 0.03 * pulse) *
              (m > 0 ? reveal : 1);
            const tilt =
              -0.44 +
              m *
                (0.28 * (1 - swing) -
                  0.22 * Math.sin((t - 8) * 0.9) +
                  0.45 * returning);
            if (t >= 8) {
              const ang = (t - 8) * 0.72 * m,
                x = 192 * Math.sin(ang + 0.85),
                y = -256 + 78 * Math.cos(ang);
              disk(
                x,
                y,
                22,
                gradient(g.createRadialGradient(x - 10, y - 14, 2, x, y, 24), [
                  [0, ivory],
                  [0.4, amber],
                  [1, ink],
                ]),
              );
              spark(-145, 284, 11 + 4 * pulse, ivory);
            }
            planet(
              t,
              r,
              tilt,
              0.24 + m * (0.12 * smooth(8, 12, t) + 0.6 * returning),
            );
          }
        } else {
          // The label fills the planet's footprint, then resolves to frame one.
          const ease = 1 - smooth(14, 16, t);
          record(t, 1 + m * 1.15 * ease, 0.76 * m * ease);
        }
      };
    },
  };
})();
