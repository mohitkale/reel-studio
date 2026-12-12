// Orthographic view of the same pinned rings as the flat map. The requested
// point faces the camera, with local east to the right and north at the top.
(function () {
  const rad = Math.PI / 180;
  function camera([lon, lat]) {
    const s = Math.sin(lat * rad),
      c = Math.cos(lat * rad);
    return (x, y) => {
      const a = (x - lon) * rad;
      const b = y * rad;
      const f = Math.cos(b) * Math.cos(a);
      return [
        Math.cos(b) * Math.sin(a),
        s * f - c * Math.sin(b),
        s * Math.sin(b) + c * f,
      ];
    };
  }

  // Intersect the spherical edge with the plane through the horizon. The
  // normalized chord intersection is on the same great circle as both ends.
  function horizon(a, b) {
    const t = a[2] / (a[2] - b[2]);
    const x = a[0] + t * (b[0] - a[0]);
    const y = a[1] + t * (b[1] - a[1]);
    const length = Math.hypot(x, y);
    return [x / length, y / length];
  }

  function coastline(ring, project, pos, radius) {
    const points = [];
    for (let i = 0; i < ring.length; i += 2)
      points.push(project(ring[i] / 1000, ring[i + 1] / 1000));
    const start = points.findIndex((p) => p[2] >= 0);
    if (start < 0) return "";
    let a = points[start],
      exit;
    let shape = "M" + pos(a);
    for (let i = 1; i <= points.length; i++) {
      const b = points[(start + i) % points.length];
      if (a[2] >= 0 && b[2] < 0) {
        exit = horizon(a, b);
        shape += "L" + pos(exit);
      } else if (b[2] >= 0) {
        if (a[2] < 0) {
          // Complete hidden stretches along the limb, never across the disc.
          const entry = horizon(a, b);
          const sweep = exit[0] * entry[1] > exit[1] * entry[0] ? 1 : 0;
          shape += `A${radius} ${radius} 0 0 ${sweep} ${pos(entry)}`;
        }
        shape += "L" + pos(b);
      }
      a = b;
    }
    return shape + "Z";
  }

  function graticule(project, pos) {
    let path = "";
    function line(from, to, point) {
      let command = "M";
      for (let n = from; n <= to; n += 2) {
        const p = point(n);
        if (p[2] < 0) {
          command = "M";
          continue;
        }
        path += command + pos(p);
        command = "L";
      }
    }
    for (let x = -180; x < 180; x += 30) line(-90, 90, (y) => project(x, y));
    for (let y = -60; y <= 60; y += 30) line(-180, 180, (x) => project(x, y));
    return path;
  }

  window.seriesGeoGlobe = ({ map, theme, w, h, id, point }) => {
    const project = camera(point);
    const x = w / 2,
      y = h / 2,
      r = Math.min(w, h) * 0.42;
    const pos = ([a, b]) =>
      `${(x + a * r).toFixed(2)} ${(y + b * r).toFixed(2)}`;
    const prefix = id + "-globe";
    const water = theme?.water ?? "#abcfd4";
    const shore = theme?.shore ?? "#768f87";
    const halo = map.style === "vintage" ? "#f6db9e" : "#89eaff";
    const land = Object.entries(window.ATLAS_REGIONS)
      .map(([code, levels]) => {
        const d = levels[1]
          .map((ring) => coastline(ring, project, pos, r))
          .join("");
        if (!d) return "";
        const group =
          code.charCodeAt(0) + code.charCodeAt(1) * 3 + code.charCodeAt(2);
        const fill = map.regions.includes(code)
          ? (theme?.focus ?? "#dbab60")
          : theme
            ? theme.land[group % theme.land.length]
            : "#f2edd4";
        return `<path data-globe-region="${code}" d="${d}" fill="${fill}"/>`;
      })
      .join("");
    const stars = [];
    for (let i = 1; i <= 112; i++) {
      const sx = w * ((i * 0.61803399) % 1);
      const sy = h * ((i * i * 0.41421356) % 1);
      if (Math.hypot(sx - x, sy - y) < r * 1.04) continue;
      stars.push(
        `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="${i % 7 === 0 ? 1.7 : 0.85}" opacity="${((i % 5) + 2) / 8}"/>`,
      );
    }
    const disc = `cx="${x}" cy="${y}" r="${r}"`;
    return `<defs>
      <clipPath id="${prefix}-clip"><circle ${disc}/></clipPath>
      <radialGradient id="${prefix}-air">
        <stop offset=".75" stop-color="${halo}" stop-opacity=".68"/>
        <stop offset="1" stop-color="${halo}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="${prefix}-light" cx=".32" cy=".27" r=".75">
        <stop stop-color="#fff" stop-opacity=".22"/>
        <stop offset=".43" stop-color="#192644" stop-opacity="0"/>
        <stop offset=".75" stop-color="#0b1e40" stop-opacity=".15"/>
        <stop offset="1" stop-color="#020918" stop-opacity=".84"/>
      </radialGradient>
      <radialGradient id="${prefix}-edge">
        <stop offset=".88" stop-color="${halo}" stop-opacity="0"/>
        <stop offset="1" stop-color="${halo}" stop-opacity=".36"/>
      </radialGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="#071328"/>
    <g fill="#edfaff">${stars.join("")}</g>
    <circle cx="${x}" cy="${y}" r="${r * 1.24}" fill="url(#${prefix}-air)"/>
    <circle ${disc} fill="${water}"/>
    <g clip-path="url(#${prefix}-clip)">
      <g fill-rule="evenodd" stroke="${shore}" stroke-width=".75" stroke-linejoin="round">${land}</g>
      <path d="${graticule(project, pos)}" stroke="${theme?.ink ?? "#173044"}" stroke-opacity=".2" fill="none"/>
      <circle ${disc} fill="url(#${prefix}-light)"/>
    </g>
    <circle ${disc} fill="url(#${prefix}-edge)" stroke="${halo}" stroke-width="1.4"/>
    <g data-globe-focus="" transform="translate(${x} ${y}) scale(${Math.min(1.6, r / 180)})" stroke="#fff" stroke-width="2">
      <circle r="18" fill="#061932" fill-opacity=".22"/>
      <path d="M0 -25v11M0 25v-11M-25 0h11M25 0h-11"/>
      <circle r="7" fill="${theme?.pin ?? "#ad482d"}"/>
    </g>`;
  };
})();
