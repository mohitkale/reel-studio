/** Only split an episode mark with an actual code and a title. */
export function coverText(mark: string, custom?: string) {
  const parts = /^(.+?)\s+(?:·\s*)?S(\d+)\s*·?\s*E(\d+)\s*(?:·|—|–|-)\s*(.+)$/i.exec(mark.trim());
  return {
    headline: custom?.trim() || parts?.[4]?.trim() || mark.trim() || "Untitled",
    label: parts ? `${parts[1]!.trim()} · S${parts[2]} E${parts[3]!.padStart(2, "0")}` : "",
  };
}

const escape = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

export function landscapeCover(mark: string, custom: string) {
  const { headline, label } = coverText(mark, custom);
  const lines: string[] = [];
  for (const word of headline.split(/\s+/u)) {
    const last = lines.at(-1);
    if (last && last.length + word.length < 20) lines[lines.length - 1] += " " + word;
    else lines.push(word);
  }
  const size = Math.floor(Math.min(116, 490 / lines.length, 1010 / Math.max(...lines.map((s) => s.length))));
  const top = 390 - (lines.length - 1) * size * 0.56;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
    <rect width="1280" height="720" fill="#0a2047"/>
    <g fill="none" stroke="#77e8d1" stroke-width="4" opacity=".24">
      <circle cx="1170" cy="84" r="270"/><circle cx="1170" cy="84" r="350"/>
    </g>
    <rect x="80" y="69" width="12" height="36" rx="6" fill="#77e8d1"/>
    <g font-family="DejaVu Sans,Arial,sans-serif" font-weight="bold">
      <text x="114" y="98" fill="#fff" font-size="${Math.min(34, Math.floor(960 / Math.max(1, label.length)))}">${escape(label)}</text>
      ${lines.map((s, i) => `<text x="80" y="${top + size * (0.3 + i * 1.12)}" font-size="${size}" fill="${i === lines.length - 1 ? "#77e8d1" : "#fff"}">${escape(s)}</text>`).join("")}
    </g>
  </svg>`;
}

/** A title inside the shared safe area of a 9:16 cover and 3:4 grid crop.
 * Keep the SVG entirely local. Only escaped text can come from the episode. */
export function portraitCover(mark: string, alternative = false, custom?: string) {
  const { headline, label } = coverText(mark, custom);
  const words = headline.split(/\s+/u);
  function wrap(limit: number) {
    const lines: string[] = [];
    for (const word of words) {
      const last = lines.at(-1);
      if (last && (last + " " + word).length <= limit) lines[lines.length - 1] += " " + word;
      else lines.push(word);
    }
    return lines;
  }
  // Minimise the longest line without adding rows. This keeps the type
  // large on the profile grid when the final word would sit on its own.
  let lines = wrap(15);
  for (let width = 14; width > 0; width--) {
    const candidate = wrap(width);
    if (candidate.length > lines.length) break;
    lines = candidate;
  }
  const size = Math.min(132, Math.floor(900 / Math.max(...lines.map((s) => s.length)) / 1.1), Math.floor(830 / lines.length));
  const top = (label ? 1030 : 960) - (lines.length - 1) * size * 0.6;
  const labelSize = Math.min(44, Math.floor(900 / Math.max(1, label.length) / 1.1));
  const accent = alternative ? "#ffbb84" : "#77e8d1";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">
    <rect width="1080" height="1920" fill="${alternative ? "#371c31" : "#0a2047"}"/>
    <g stroke="${accent}" stroke-width="5" opacity="0.32" fill="none">
      <circle cx="890" cy="240" r="320"/><circle cx="890" cy="240" r="400"/>
      <circle cx="90" cy="1670" r="290"/><circle cx="90" cy="1670" r="370"/>
    </g>
    ${label ? `<text x="80" y="${top - size - 96}" font-family="DejaVu Sans,Arial,sans-serif" font-size="${labelSize}" font-weight="bold" fill="#ffffff">${escape(label)}</text>` : ""}
    <rect x="80" y="${top - size - 54}" width="122" height="14" rx="7" fill="${accent}"/>
    <g font-family="DejaVu Sans,Arial,sans-serif" font-weight="bold" font-size="${size}">
    ${lines.map((s, i) => `<text fill="${i === lines.length - 1 ? accent : "#ffffff"}" x="80" y="${top + size * (0.32 + 1.2 * i)}">${escape(s)}</text>`).join("")}
    </g>
  </svg>`;
}
