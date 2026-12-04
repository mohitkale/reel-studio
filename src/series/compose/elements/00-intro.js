/* COMPOSE element library: scene building blocks written as data.
   Each entry registers markup, CSS and a per-frame update for one element type:
     { absolute?, enter?, css(p), markup(e, p, h), setup(node, e, c) -> (t, vis) => void }
   `h` holds helpers (esc, color, icon); `c` is the scene context (T, tw, E, K, DUR, tIn,
   tOut, r, shake). Everything is a pure function of t, so frames render in any order.
   Loaded before runtime.js, which places, fades and times every element. */
