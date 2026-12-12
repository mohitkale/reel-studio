/* Miniature worlds. A scene can be sampled at any time, in any order. The
 * compositor supplies a centred 1080 × 1920 stage and controls the lens.
 * Place points in world units, with Y up, Z towards the opening camera. */
(function () {
  const { cos, sin, PI, pow, abs } = Math;
  const tau = PI * 2;
  const sky = {
    cosmos: [234, 273, 33],
    forest: [180, 153, 49],
    ocean: [222, 191, 174],
    desert: [266, 9, 40],
    neon: [244, 319, 188],
    foundry: [217, 11, 38],
  };
  const centre = [0, 0, 0];

  window.drawCinematicWorld = function (
    g,
    {
      subject,
      environment,
      palette,
      time,
      beat,
      seed,
      yaw,
      pitch,
      light,
      effects,
    },
  ) {
    const rnd = window.KIT.rng(seed);
    const [skyHue, mistHue, sunHue] = sky[environment];
    const dusk = light === "midnight";
    const studio = light === "studio";
    const pulse = pow((1 + cos(beat * tau)) * 0.5, 6);
    yaw %= tau;
    const cy = cos(yaw),
      sy = sin(yaw),
      cp = cos(pitch),
      sp = sin(pitch);
    function color(h, l, a = 1, s = 82) {
      if (palette === "aurora") h += 107;
      if (palette === "noir") {
        const accent = (h + 360) % 360 < 50 && l > 35;
        h = accent ? 355 : 216;
        s = accent ? 90 : 8;
      }
      return `hsla(${h},${s}%,${l}%,${a})`;
    }
    const white = color(45, 97);
    const gold = color(42, 72);
    const ice = color(174, 74);
    const ink = color(skyHue, 6);
    function gradient(f, stops) {
      stops.forEach(([u, v]) => f.addColorStop(u, v));
      return f;
    }
    function disc(x, y, r, fill) {
      g.beginPath();
      g.arc(x, y, r, 0, tau);
      g.fillStyle = fill;
      g.fill();
    }
    function halo(x, y, r, c) {
      disc(
        x,
        y,
        r,
        gradient(g.createRadialGradient(x, y, 0, x, y, r), [
          [0, c],
          [1, "transparent"],
        ]),
      );
    }
    function draw(points, fill, line, width = 0.012) {
      g.beginPath();
      g.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length; i++)
        g.lineTo(points[i][0], points[i][1]);
      if (fill) {
        g.closePath();
        g.fillStyle = fill;
        g.fill();
      }
      if (line) {
        g.strokeStyle = line;
        g.lineWidth = width;
        g.stroke();
      }
    }

    // A pinhole camera 16 units from the origin. Sort individual faces, arc
    // segments and satellites so a moving object passes behind its neighbour.
    const queue = [];
    function project([x, y, z]) {
      const across = x * cy - z * sy;
      const forward = z * cy + x * sy;
      const depth = forward * cp + y * sp;
      const k = 16 / (16 - depth);
      return [across * k, (forward * sp - y * cp) * k, depth, k];
    }
    function face(vertices, fill, line, width, detail) {
      const screen = vertices.map(project);
      const depth = screen.reduce((sum, p) => sum + p[2], 0) / screen.length;
      queue.push([
        depth,
        () => {
          draw(screen, fill, line, width);
          if (detail) detail(screen);
        },
      ]);
    }
    const has = (effect) => effects.includes(effect);
    const orbit = (a, r, tilt, azimuth = 0, y = 0) => {
      const x = r * cos(a),
        z = r * sin(a) * cos(tilt);
      return [
        x * cos(azimuth) + z * sin(azimuth),
        y + r * sin(a) * sin(tilt),
        z * cos(azimuth) - x * sin(azimuth),
      ];
    };
    function orb(point, radius, h, paint) {
      const [x, y, z, k] = project(point);
      const r = radius * k;
      queue.push([
        z,
        () => {
          g.save();
          g.translate(x, y);
          g.scale(r, r);
          if (has("glow")) halo(0, 0, 2.1, color(h, 66, 0.24 + 0.05 * pulse));
          const f = g.createRadialGradient(-0.45, -0.62, 0, -0.42, -0.53, 1.64);
          disc(
            0,
            0,
            1,
            gradient(f, [
              [0, white],
              [0.19, color(h, 78)],
              [0.41, color(h, 52)],
              [0.62, color(h, 26)],
              [0.9, ink],
              [1, color(h, 44)],
            ]),
          );
          if (paint) {
            g.clip();
            paint();
          }
          g.restore();
        },
      ]);
    }

    function atmosphere() {
      const rnd = window.KIT.rng(seed + 1);
      const horizon = sp * 5;
      const near = horizon + 2.4;
      g.fillStyle = gradient(
        g.createLinearGradient(0, horizon - 11, 0, horizon + 10),
        [
          [0, ink],
          [0.27, color(skyHue, studio ? 28 : 13)],
          [0.55, color(mistHue, dusk ? 18 : 44)],
          [0.75, color(skyHue, 15)],
          [1, ink],
        ],
      );
      g.fillRect(-36, -36, 72, 72);
      const sx = 3.5 * sin(0.45 - yaw),
        sy = horizon - 5.45;
      halo(sx, sy, 6.5, color(sunHue, 66, dusk ? 0.19 : 0.56));
      if (environment !== "ocean" && environment !== "foundry") {
        const r =
          environment === "cosmos"
            ? 0.48
            : environment === "neon"
              ? 2.12
              : 1.56;
        disc(
          sx,
          sy,
          r,
          gradient(g.createLinearGradient(sx, sy - r, sx, sy + r), [
            [0, white],
            [1, color(sunHue, 63, dusk ? 0.33 : 0.84)],
          ]),
        );
        if (environment === "cosmos")
          disc(sx + 0.08, sy + 0.04, r * 0.96, color(skyHue, 14));
        if (environment === "neon")
          for (let i = 1; i < 12; i++) {
            const h = (r * i) / 12,
              w = Math.sqrt(r * r - h * h);
            draw(
              [
                [sx - w, sy + h],
                [sx + w, sy + h],
              ],
              null,
              color(249, 27, 0.82),
              0.012 * i,
            );
          }
      }
      if (environment === "ocean" || environment === "forest") {
        const rays = gradient(g.createLinearGradient(0, -10, 0, 5), [
          [0, color(sunHue, 90, 0.14)],
          [1, "transparent"],
        ]);
        for (let i = 0; i < 16; i++) {
          const x = rnd() * 21 - 10 + sx;
          const end = (x - sx) * 1.7 + sx - 3;
          draw(
            [
              [x, -15],
              [x + 0.4 * rnd(), -15],
              [end + 1.4 * rnd(), 6],
              [end, 6],
            ],
            rays,
          );
        }
      }
      // The three parallax planes all return to their starting position on a
      // full revolution. Their silhouettes do not depend on the frame count.
      if (environment !== "cosmos")
        for (let layer = 0; layer < 3; layer++) {
          const ridge = [];
          const urban = environment === "neon" || environment === "foundry";
          const grove = environment === "forest";
          const step = urban ? 0.45 : grove ? 0.65 : 0.14;
          const shift = (2 + layer * 2) * sin(yaw);
          const limit = Math.ceil(27 / step);
          for (let i = -limit; i <= limit; i++) {
            const x = i * step + shift;
            const a = i * step + layer * 1.8;
            const h =
              near + layer * 1.72 + 0.81 * cos(a * 0.96) + 0.45 * sin(a * 1.8);
            const y =
              h - (urban ? rnd() * 3 : grove ? rnd() * 0.45 : 0.08 * rnd());
            ridge.push([x, y]);
            if (urban) ridge.push([x + step, y]);
            if (grove) {
              const r = 0.9 + rnd() * 1.76;
              const branch = (u, v) => [x + step * u, y - r * v];
              ridge.push(
                branch(0.27, 0.29),
                branch(0.05, 0.27),
                branch(0.38, 0.61),
                branch(0.21, 0.52),
                branch(0.5, 1),
                branch(0.79, 0.52),
                branch(0.62, 0.61),
                branch(0.95, 0.27),
                branch(0.73, 0.29),
                branch(1, 0),
              );
            }
          }
          const top = color(mistHue, (dusk ? 22 : 38) - 8 * layer);
          const shadow = gradient(
            g.createLinearGradient(
              0,
              near + layer * 1.72 - 1,
              0,
              near + layer * 1.72 + 4,
            ),
            [
              [0, top],
              [1, ink],
            ],
          );
          draw(
            [...ridge, [35, 36], [-35, 36]],
            shadow,
            grove ? null : color(sunHue, 75, 0.38),
            0.022,
          );
          if (urban)
            for (let i = 0; i < ridge.length; i += 2) {
              const [x, y] = ridge[i];
              if (abs(x) > 16) continue;
              for (let j = 0; j < 8; j++)
                if ((i * 13 + j * 31) % 17 < 8) {
                  g.fillStyle = color(sunHue, 81, 0.5);
                  g.fillRect(x + 0.06, y + 0.11 * j, 0.08, 0.032);
                }
            }
        }
      if (environment === "cosmos")
        for (let i = 0; i < 650; i++) {
          const x = rnd() * 27 - 13.5 + sx,
            y = rnd() * 30 - 15 + horizon;
          const a = 0.4 + 0.4 * cos(i + time);
          if (i % 63 === 0) {
            draw(
              [
                [x - 0.09, y],
                [x + 0.09, y],
              ],
              null,
              color(41, 92, a),
            );
            draw(
              [
                [x, y - 0.17],
                [x, y + 0.17],
              ],
              null,
              color(41, 92, a),
            );
          }
          disc(x, y, 0.007 + 0.021 * rnd(), color(44, 90, a));
        }
      if (has("haze")) halo(0, horizon + 1, 6, color(mistHue, 70, 0.24));
      if (has("glow")) halo(0, 0, 5.8, color(sunHue, 72, 0.33));
    }

    function dust() {
      if (!has("particles") && !has("streaks")) return;
      const rnd = window.KIT.rng(seed + 2);
      // A different depth per mote makes the near layer move fastest.
      const count = environment === "cosmos" ? 720 : 230;
      for (let i = 0; i < count; i++) {
        const a = rnd() * tau + time * 0.023;
        const r = 3 + 9 * rnd();
        const p = [
          r * cos(a),
          (rnd() - 0.5) * 24 + 0.25 * sin(a + time * 0.38),
          r * sin(a),
        ];
        const [x, y, z, k] = project(p);
        const w = (0.004 + pow(rnd(), 5) * 0.041) * k;
        // Fade out close to the near plane. Motes outside the orbit can
        // otherwise cross the camera at high pitch and project backwards.
        if (z >= 14 || abs(x) > 18 || abs(y) > 20) continue;
        const alpha =
          (0.35 + 0.55 * pow(sin(i + time), 2)) * Math.min(1, 14 - z);
        const fill = color(i % 3 === 0 ? sunHue : 44, 94, alpha);
        queue.push([
          z,
          () => {
            if (has("particles")) {
              if (w > 0.045 && has("glow"))
                halo(x, y, w * 6, color(sunHue, 75, alpha * 0.6));
              disc(x, y, w, fill);
            }
            if (has("streaks")) {
              const f = 1 + 0.05 * k * (1 + pulse);
              draw(
                [
                  [x, y],
                  [x * f, y * f],
                ],
                null,
                fill,
                w * 0.5,
              );
            }
          },
        ]);
      }
    }

    function planet() {
      orb(centre, 2.33, 202, () => {
        // Bands follow a tilted ellipsoid. Moving cloud wisps pick up warm
        // light on the terminator and cool light toward the night side.
        g.rotate(-0.23 + 0.36 * sin(yaw));
        for (let i = 0; i < 145; i++) {
          const t = (i / 145) * 2 - 1;
          const width = 0.003 + rnd() * 0.018;
          const base = sin(t * 16 + 0.8) + cos(t * 31) * 0.45;
          const tint = base > 0 ? 25 : 179;
          g.strokeStyle = color(tint, base > 0 ? 70 : 81, 0.21 + rnd() * 0.44);
          g.lineWidth = width;
          g.beginPath();
          g.moveTo(-1.1, t);
          const twist = 0.086 * sin(i / 14 + time * 0.36 - yaw) - 0.35 * sp;
          g.bezierCurveTo(-0.46, t + twist, 0.45, t + twist * 1.4, 1.1, t);
          g.stroke();
        }
        const shade = gradient(
          g.createRadialGradient(-0.5, -0.62, 0, -0.46, -0.53, 1.7),
          [
            [0, color(46, 92, 0.86)],
            [0.36, color(41, 69, 0.09)],
            [0.64, color(233, 13, 0.58)],
            [0.92, color(240, 9, 0.96)],
            [1, ice],
          ],
        );
        disc(0, 0, 1, shade);
      });
      for (let i = 0; i < 15; i++) {
        if (i === 5 || i === 12) continue;
        const radius = 2.91 + i * 0.093;
        const point = (u) => orbit((u * tau) / 96, radius, -0.4, 0.84);
        const tone = color(
          i < 6 ? 185 : 37,
          i % 2 ? 75 : 94,
          0.42 + 0.47 * cos(i) ** 2,
        );
        for (let j = 0; j < 96; j++)
          face([point(j), point(j + 1)], null, tone, i % 4 ? 0.036 : 0.08);
      }
      orb(orbit(time * 0.33 + 0.5, 4.9, 0.85, -0.42), 0.43, 36);
      orb(orbit(time * 0.26 + 3.2, 4.6, 0.9, 0.64), 0.21, 165);
    }

    function atom() {
      for (let i = 0; i < 3; i++) {
        const start = time * (1.8 + i * 0.18) + i * 2.15;
        const curve = (t) =>
          orbit(start - (t * tau) / 112, 4, 1.23, (i * PI) / 3 + 0.24);
        const hue = [40, 180, 328][i];
        for (let j = 0; j < 112; j++) {
          const tail = pow(1 - j / 112, 4);
          face(
            [curve(j), curve(j + 1)],
            null,
            color(hue, 83, 0.48 + tail * 0.52),
            0.022 + tail * 0.078,
          );
        }
        orb(curve(0), 0.26, hue);
      }
      for (let i = 0; i < 19; i++) {
        const angle = i * 2.4 + time * 0.35;
        const y = (i - 9) / 9;
        const r = Math.sqrt(1 - y * y);
        orb([r * cos(angle), y, r * sin(angle)], 0.48, i % 3 === 0 ? 17 : 197);
      }
    }

    function portal() {
      // Nested gimbals revolve about independent axes. Alternating breaks
      // in the bands reveal the mechanism on their reverse faces.
      for (let i = 0; i < 4; i++) {
        const r = 4.05 - i * 0.56;
        const point = (j, w) =>
          orbit(
            (tau * j) / 120 + time * (i % 2 ? 0.25 : -0.28),
            r + w,
            1.36 + 0.44 * sin(i * 2.5 + time * 0.5),
            i * 0.84,
          );
        for (let j = 0; j < 120; j++) {
          if (j % 15 === 0) continue;
          const edge = j % 5 ? 0.05 : 0.17;
          const hue = i % 2 ? 40 : 172;
          face(
            [
              point(j, -edge),
              point(j, 0.08),
              point(j + 1, 0.08),
              point(j + 1, -edge),
            ],
            color(hue, 48 + 32 * cos(j * 0.1) ** 2),
            color(hue, 94, 0.52),
          );
          if (j % 15 === 1) orb(point(j, 0), 0.12, hue);
        }
      }
      orb(centre, 1.52 + 0.06 * pulse, 198, () => {
        disc(
          0,
          0,
          1,
          gradient(g.createRadialGradient(0.05, 0.03, 0, 0, 0, 1), [
            [0, white],
            [0.04, ice],
            [0.27, color(219, 27)],
            [0.86, ink],
            [1, white],
          ]),
        );
        for (let i = 0; i < 220; i++) {
          const t = (i / 220 + time * 0.45) % 1;
          const a = i * 2.4 + t * 0.85 + time * 0.3;
          disc(cos(a) * t, sin(a) * t, 0.001 + 0.009 * t, i % 2 ? gold : ice);
        }
      });
    }

    function crystal() {
      function shard(x, y, z, r, h, angle, hue) {
        const foot = [x, y - h * 0.51, z],
          crown = [x, y + h * 0.49, z];
        const belt = (j, s) => [
          x + r * cos(angle + (j * tau) / 6),
          y + s * h + (j % 2) * 0.038 * h,
          z + r * sin(angle + (j * tau) / 6),
        ];
        for (let i = 0; i < 6; i++) {
          const lower = belt(i, -0.21),
            next = belt(i + 1, -0.21);
          const upper = belt(i, 0.24),
            peak = belt(i + 1, 0.24);
          const light = 25 + 44 * cos(angle + (i * tau) / 6 + 1.15) ** 4;
          const line = color(hue, 91, 0.57);
          face([foot, lower, next], color(hue + 25, light * 0.57), line);
          face([lower, next, upper], color(hue, light), line);
          face([next, upper, peak], color(hue + 32, light * 0.8), line);
          face([upper, peak, crown], color(hue - 28, light + 19), line);
        }
      }
      shard(0, 0, 0, 1.87, 8.75, time * 0.25, 209);
      for (let i = 0; i < 8; i++) {
        const a = (i * tau) / 8 + time * 0.32;
        const r = 3.33 + sin(i) * 0.4;
        shard(
          r * cos(a),
          1.62 * sin(a * 2 + time * 0.24),
          r * sin(a),
          0.43,
          1.35 + 0.86 * cos(i) ** 2,
          a,
          i % 2 ? 34 : 176,
        );
      }
    }

    // Prisms share one projection for the masonry and the tiny details on
    // their façades, so the lighted windows disappear with the reverse face.
    function architecture(city) {
      const stone = city ? 234 : 26;
      const edge = color(city ? 185 : 39, 79, 0.68);
      const turn = 0.25,
        c = cos(turn),
        s = sin(turn);
      const pos = (x, y, z) => [x * c + z * s, y, z * c - x * s];
      // Partition large stacked shapes by horizontal planes. The camera
      // height determines which side obscures the other, even in a low shot
      // looking up at a roof whose centre is farther away than a column.
      let start = queue.length;
      function storey(height) {
        const parts = queue.splice(start).sort((a, b) => a[0] - b[0]);
        queue.push([
          -abs(16 * sp - height),
          () => {
            for (const [, paint] of parts) paint();
          },
        ]);
        start = queue.length;
      }
      function block(x, y, z, w, h, d, l, windows = false) {
        const top = y + h;
        const corners = [
          [-w, -d],
          [w, -d],
          [w, d],
          [-w, d],
        ];
        function point(index, height, u = 0) {
          const a = corners[index],
            b = corners[(index + 1) % 4];
          return pos(
            x + (a[0] + (b[0] - a[0]) * u) / 2,
            height,
            z + (a[1] + (b[1] - a[1]) * u) / 2,
          );
        }
        if (16 * sp > top)
          face(
            corners.map((_, i) => point(i, top)),
            color(stone, l + 16),
            edge,
          );
        if (16 * sp < y)
          face(
            corners.map((_, i) => point(i, y)),
            color(stone, l * 0.35),
            ink,
          );
        for (let i = 0; i < 4; i++) {
          const vertices = [
            point(i, y),
            point(i, y, 1),
            point(i, top, 1),
            point(i, top),
          ];
          const [a, b, t] = vertices.map(project);
          if ((b[0] - a[0]) * (t[1] - a[1]) <= (b[1] - a[1]) * (t[0] - a[0]))
            continue;
          const light = [0.67, 0.49, 1, 0.82][i] * l;
          const base = color(stone, light, 1, city ? 49 : 71);
          face(vertices, base, null, 0, (screen) => {
            draw([screen[2], screen[3]], null, edge, city ? 0.036 : 0.014);
            if (windows) {
              draw([screen[0], screen[3]], null, edge, 0.023);
              for (let row = 0; row < Math.floor(h / 0.17); row++) {
                const height = top - 0.09 - row * 0.17;
                const a = project(point(i, height, 0.11)),
                  b = project(point(i, height, 0.89));
                const hue = sin(row + x * 17) > 0 ? 182 : 329;
                if (cos(row * 45 + z * 6 + i) > -0.42)
                  draw([a, b], null, color(hue, 76, 0.66), 0.049);
              }
            }
          });
        }
      }
      if (city) {
        for (let i = 0; i < 4; i++) {
          const w = 2.62 + i * 0.91;
          block(0, -4.32 + i * 0.17, 0, w, 0.17, w, 25 + i * 4);
        }
        block(0, -3.64, 0, 5.94, 0.47, 5.58, 19);
        storey(-3.74);
        for (let i = -2; i <= 2; i++)
          for (let j = -2; j <= 2; j++) {
            const h = i === 0 && j === 0 ? 7.16 : 1.48 + rnd() * 3.6;
            const x = i * 1.14,
              z = j * 1.07,
              y = -3.17;
            const w = 0.78 + 0.2 * rnd();
            block(x, y, z, w, h, w, 18 + 11 * rnd(), true);
            block(x, y + h, z, w * 0.72, 0.24, w * 0.67, 39);
            if (h > 4) {
              block(x, y + h + 0.24, z, 0.058, 0.96, 0.058, 67);
              orb(pos(x, y + h + 1.2, z), 0.052, 347);
            }
          }
        storey(0);
        return;
      }
      // Shards of basalt under the floating sanctuary.
      for (let i = -3; i <= 3; i++)
        for (let j = -2; j <= 2; j++) {
          const h =
            0.34 + rnd() * 1.1 + 2 * cos(i * 0.44) ** 2 * cos(j * 0.69) ** 2;
          block(i * 1.04, -2.92 - h, j * 1.08, 1.02, h, 1.04, 12 + rnd() * 19);
        }
      storey(-4.51);
      // Twin pediments and an inner shrine. The staircase is its own set
      // of shallow stones to keep the column bases visible during a crane.
      for (let i = 0; i < 5; i++)
        block(
          0,
          -2.92 + 0.21 * i,
          0,
          7.92 - 0.29 * i,
          0.21,
          5.92 - i * 0.31,
          37 + i * 4,
        );
      storey(-2.38);
      block(0, -1.87, 0, 3.97, 3.26, 1.57, 21);
      for (const side of [-1, 1]) {
        block(0, -1.87, 0.79 * side, 1.23, 2.47, 0.1, 78);
        for (let i = 0; i < 6; i++) {
          const x = (i - 2.5) * 1.1,
            z = side * 1.85;
          block(x, -1.87, z, 0.78, 0.26, 0.71, 53);
          block(x, -1.61, z, 0.52, 2.65, 0.53, 66);
          for (let j = 1; j <= 4; j++) {
            const a = x + 0.1 * j - 0.25;
            face(
              [pos(a, -1.6, z + side * 0.27), pos(a, 1.05, z + side * 0.27)],
              null,
              color(24, 36, 0.55),
              0.04,
            );
          }
          block(x, 1.04, z, 0.68, 0.17, 0.69, 40);
          block(x, 1.21, z, 0.88, 0.18, 0.77, 68);
        }
      }
      storey(-0.24);
      block(0, 1.39, 0, 6.89, 0.32, 4.75, 43);
      block(0, 1.71, 0, 7.14, 0.16, 4.87, 70);
      storey(1.63);
      for (const side of [-1, 1]) {
        const z = side * 2.43;
        face(
          [pos(-3.52, 1.87, z), pos(0, 3.26, z), pos(3.52, 1.87, z)],
          color(28, 33),
          gold,
          0.063,
        );
        for (let i = 0; i < 7; i++) {
          const t = i / 7;
          const roof = (u, z) => pos(side * u * 3.63, 3.31 - u * 1.42, z);
          face(
            [
              roof(t, -2.45),
              roof(t, 2.45),
              roof(t + 1 / 7, 2.45),
              roof(t + 1 / 7, -2.45),
            ],
            color(12, side === 1 ? 30 : 43),
            color(29, 53),
            0.024,
          );
        }
        orb(pos(0, 2.38, z + side * 0.09), 0.31, 42);
      }
      storey(2.59);
    }

    function turbine() {
      const rotor = (a, r, d) => [r * cos(a), r * sin(a), d];
      for (let i = 0; i < 72; i++) {
        const a = (tau * i) / 72,
          b = a + tau / 72;
        const l = 17 + 31 * cos(a - 0.53) ** 4;
        face(
          [
            rotor(a, 4, -1.4),
            rotor(a, 4, 1.4),
            rotor(b, 4, 1.4),
            rotor(b, 4, -1.4),
          ],
          color(207, l, 1, 48),
          color(209, 69, 0.65),
          0.014,
          ([p, q, r, s]) => {
            const at = (a, b, t) => [
              a[0] + (b[0] - a[0]) * t,
              a[1] + (b[1] - a[1]) * t,
            ];
            for (const t of [0.1, 0.29, 0.71, 0.9])
              draw([at(p, q, t), at(s, r, t)], null, ink, 0.12);
            draw(
              [at(p, q, 0.5), at(s, r, 0.5)],
              null,
              i % 3 ? gold : ice,
              0.064,
            );
          },
        );
        for (const side of [1, -1]) {
          const p = (t, r) => rotor(t, r, 1.4 * side);
          face(
            [p(a, 3.38), p(a, 4), p(b, 4), p(b, 3.38)],
            color(208, l + 8),
            color(198, 79, 0.55),
          );
          face([p(a, 3.46), p(b, 3.46)], null, gold, 0.072);
          if (i % 3 === 0) orb(p(a, 3.79), 0.085, 29);
        }
      }
      for (let i = 0; i < 22; i++) {
        const blade = (r, a, d) =>
          rotor((i * tau) / 22 + time * 1.55 + a, r, d);
        for (let j = 0; j < 8; j++) {
          function edge(u, a, d) {
            return blade(0.66 + u * 2.83, u * u * 0.64 + a, 0.47 - u * 1.3 + d);
          }
          const u = j / 8,
            v = (j + 1) / 8;
          const high = edge(u, 0, 0.63),
            tip = edge(v, 0, 0.63);
          const l = 24 + 30 * cos(i * 0.57 + time * 3.1 - yaw + u) ** 2;
          face(
            [high, tip, edge(v, 0.3, 0.22), edge(u, 0.3, 0.22)],
            color(206, l + u * 16, 1, 48),
            color(196, l + 23),
          );
          face([high, tip], null, color(31, 78), 0.036);
        }
      }
      orb(centre, 1.31, 197);
      for (let i = 0; i < 6; i++) {
        const p = rotor(time * 1.55 + (i * tau) / 6, 0.73, 1.02);
        orb(p, 0.12, 32);
      }
      orb([0, 0, 1.11], 0.56, 32);
    }

    function bloom() {
      const tilt = 0.61 + 0.09 * cos(time);
      function petal(a, r, d) {
        const y = sin(a) * r;
        return [
          r * cos(a),
          y * cos(tilt) + d * sin(tilt),
          d * cos(tilt) - y * sin(tilt),
        ];
      }
      for (let layer = 0; layer < 4; layer++) {
        const count = 16 - layer * 2;
        for (let n = 0; n < count; n++) {
          const a = (tau * (n + layer * 0.4)) / count + 0.12 * sin(0.5 * time);
          const len =
            (4.43 - 0.79 * layer) * (1 + 0.06 * sin(1.31 * time + 2 * n));
          const hue = 326 + layer * 16 + 7 * sin(n);
          const point = (u, v) => {
            const r = 0.36 + u * len;
            const spread = 0.68 * sin(PI * u) ** 0.71;
            const depth =
              (layer - 2.1) * (u + 0.48) +
              1.18 * sin(PI * u * 0.7) +
              0.29 * spread * v * v;
            return petal(a + (v * spread * 4.8) / count, r, depth);
          };
          for (let j = 0; j < 7; j++) {
            const u = j / 7,
              v = (j + 1) / 7;
            for (const side of [-1, 1]) {
              const l = 42 + 11 * side + 27 * u + 6 * sin(n);
              face(
                [point(u, 0), point(v, 0), point(v, side), point(u, side)],
                color(hue, l),
                color(hue, l + 9),
              );
              face(
                [point(u, side), point(v, side)],
                null,
                color(36, 90, 0.65),
                0.012,
              );
            }
          }
        }
      }
      for (let i = 0; i < 75; i++) {
        const r = 0.086 * Math.sqrt(i);
        orb(
          petal(i * 2.4, r, 1.03 - 0.78 * r * r),
          0.085 + 0.055 * r,
          26 + 21 * sin(i * 0.5),
        );
      }
    }

    function droplet() {
      // Water surface and the beads kicking back up from its centre.
      for (let i = 0; i < 5; i++) {
        const age = (i + time * 1.35) % 5;
        const wave = (j) =>
          orbit(
            (j * tau) / 84,
            0.23 + age * 1.34,
            -0.19,
            0,
            -3.69 + 0.1 * cos(age * tau),
          );
        for (let j = 0; j < 84; j++)
          face(
            [wave(j), wave(j + 1)],
            null,
            color(176, 83, 0.64 * sin((PI * age) / 5)),
            0.036,
          );
      }
      for (let i = 0; i < 16; i++) {
        const t = (time * 0.45 + i * 0.168) % 1;
        const r = 0.016 + 0.17 * sin(i) ** 2;
        orb(
          orbit(
            i * 2.4,
            3.12 + 0.65 * cos(i),
            0,
            time * 0.31,
            -3.54 + 4.12 * sin(t * PI),
          ),
          r,
          184,
        );
      }
      const [x, y] = project([0, 0.24 * sin(time * 1.33), 0]);
      queue.push([
        0,
        () => {
          g.save();
          g.translate(x, y);
          g.rotate(0.044 * sin(time + yaw));
          g.scale(1, 0.95 + sp * 0.15);
          g.beginPath();
          g.moveTo(0, -4.48);
          g.bezierCurveTo(-0.55, -1.94, -2.77, -1.33, -2.77, 0.57);
          g.bezierCurveTo(-2.77, 4.09, 2.77, 4.09, 2.77, 0.57);
          g.bezierCurveTo(2.77, -1.29, 0.62, -1.94, 0, -4.48);
          g.fillStyle = gradient(
            g.createRadialGradient(0, 0.55, 0.36, 0, 0.1, 3.14),
            [
              [0, color(188, 69, 0.3)],
              [0.42, color(skyHue, 20, 0.86)],
              [0.73, color(193, 38, 0.93)],
              [0.86, ice],
              [1, white],
            ],
          );
          g.fill();
          g.strokeStyle = white;
          g.lineWidth = 0.03;
          g.stroke();
          g.clip();
          halo(0.87 + sin(yaw), 1.87, 1.7, color(43, 92, 0.95));
          halo(-1.3, -1, 1.4, color(176, 92, 0.56));
          for (let i = 0; i < 7; i++) {
            const y = 0.34 + i * 0.12;
            const d = 0.71 * cos(yaw + i * 0.18 + time * 0.48);
            g.beginPath();
            g.moveTo(-3, y);
            g.bezierCurveTo(-1.64, -0.93 + d, 1.6, 2.41 - d, 3, y);
            g.lineWidth = i === 0 ? 0.062 : 0.023;
            g.strokeStyle = color(195, 84, 0.61 - i * 0.077);
            g.stroke();
          }
          g.beginPath();
          g.ellipse(-1.48, -0.86, 0.29, 0.86, 0.77, 0, tau);
          g.fillStyle = white;
          g.fill();
          disc(-2.08, 0.12, 0.13, white);
          g.restore();
        },
      ]);
    }

    g.save();
    g.scale(100, 100);
    g.lineJoin = "round";
    g.lineCap = "round";
    atmosphere();
    dust();
    const worlds = {
      planet,
      atom,
      portal,
      crystal,
      turbine,
      bloom,
      droplet,
      temple: () => architecture(false),
      city: () => architecture(true),
    };
    worlds[subject]();
    queue.sort((a, b) => a[0] - b[0]);
    for (const [, paint] of queue) paint();
    g.restore();
  };
})();
