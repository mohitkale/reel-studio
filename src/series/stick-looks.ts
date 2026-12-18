export const lookNames = [
  "minimal-ink",
  "notebook",
  "noir",
  "cartoon",
  "whiteboard",
  "retro-tv",
  "neon",
  "paper-cut",
  "rooftop",
] as const;
export const looks = {
  rooftop: {
    colors: ["#da463c", "#146466"],
    caption: "karaoke",
    accent: "#ffdc78",
    style: "chibi",
  },
  "minimal-ink": {
    colors: ["#172538", "#aa3e31"],
    caption: "line",
    accent: "#ffcf7b",
    style: "classic",
  },
  notebook: {
    colors: ["#214392", "#b0324c"],
    caption: "comic",
    accent: "#fbc95a",
    style: "classic",
  },
  noir: {
    colors: ["#ffe3a2", "#e1e8f3"],
    caption: "line",
    accent: "#ffce76",
    style: "classic",
  },
  cartoon: {
    colors: ["#d34371", "#005fb5"],
    caption: "comic",
    accent: "#ffbd42",
    style: "thick",
  },
  whiteboard: {
    colors: ["#006452", "#923b76"],
    caption: "karaoke",
    accent: "#afffe1",
    style: "classic",
  },
  "retro-tv": {
    colors: ["#ffc964", "#61e7cb"],
    caption: "pop",
    accent: "#ffe696",
    style: "round",
  },
  neon: {
    colors: ["#63f6fc", "#ff83da"],
    caption: "karaoke",
    accent: "#68fff4",
    style: "robot",
  },
  "paper-cut": {
    colors: ["#743245", "#183c4d"],
    caption: "comic",
    accent: "#ffad71",
    style: "chibi",
  },
} as const;
