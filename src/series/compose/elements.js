/* COMPOSE element library: scene building blocks written as data.
   Each entry registers markup, CSS and a per-frame update for one element type:
     { absolute?, enter?, css(p), markup(e, p, h), setup(node, e, c) -> (t, vis) => void }
   `h` holds helpers (esc, color, icon); `c` is the scene context (T, tw, E, K, DUR, tIn,
   tOut, r, shake). Everything is a pure function of t, so frames render in any order.
   Loaded before runtime.js, which places, fades and times every element. */
(function () {
  const X = (window.COMPOSE_ELEMENTS = window.COMPOSE_ELEMENTS || {});
  const stagger = (c, i, step) => c.tIn + i * (step == null ? 0.12 : step);
  // Icons the series kit does not have, in its 24-unit stroke style (runtime's h.icon looks here first).
  window.COMPOSE_ICONS = Object.assign(window.COMPOSE_ICONS || {}, {
    // a phone with a pill-shaped camera cut-out
    iphone: `<rect x="6.5" y="2" width="11" height="20" rx="2.8"/><rect x="10" y="4" width="4" height="1.6" rx="0.8" fill="currentColor" stroke="none"/><path d="M10.5 19.2h3"/>`,
    // the robot head of the open-source mobile platform
    android: `<path d="M4.5 17a7.5 7.5 0 0 1 15 0Z"/><path d="M7.6 9.6 5.8 7M16.4 9.6 18.2 7"/><circle cx="9.3" cy="13.6" r="0.9" fill="currentColor" stroke="none"/><circle cx="14.7" cy="13.6" r="0.9" fill="currentColor" stroke="none"/>`,
    // code brackets for the web
    web: `<path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.6 4.5l-3.2 15"/>`,
    globe: `<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>`,
    laptop: `<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>`,
    // identity and sign-in props
    fingerprint: `<path d="M6.2 7.4A7.5 7.5 0 0 1 19.4 11"/><path d="M4.6 11.4a7.5 7.5 0 0 1 .5-2"/><path d="M8.6 20a11 11 0 0 1-2-6.6 5.4 5.4 0 0 1 10.8 0v.6"/><path d="M12 13.4c0 3.2.9 5.6 2.4 7.2"/><path d="M9.4 13.4a2.6 2.6 0 0 1 5.2 0c0 1.6.3 3 .9 4.2"/><path d="M19.6 14.6a14 14 0 0 1-.4 3.4"/>`,
    // a medical cross
    cross: `<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z"/>`,
    key: `<circle cx="7.5" cy="12" r="4.5"/><path d="M12 12h9M18 12v3.5M21 12v2.5"/>`,
    lock: `<rect x="5" y="10.5" width="14" height="10.5" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/><circle cx="12" cy="15.2" r="1.3" fill="currentColor" stroke="none"/><path d="M12 16.4v2"/>`,
    mail: `<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m3.6 6.5 8.4 6.6 8.4-6.6"/>`,
    faceid: `<path d="M3 8V5.5A2.5 2.5 0 0 1 5.5 3H8M16 3h2.5A2.5 2.5 0 0 1 21 5.5V8M21 16v2.5a2.5 2.5 0 0 1-2.5 2.5H16M8 21H5.5A2.5 2.5 0 0 1 3 18.5V16"/><path d="M9 9v1.5M15 9v1.5M12 9v4h-1M9 15.5a4.2 4.2 0 0 0 6 0"/>`,
    // a hand-cranked meat grinder: hopper, drum, crank, outlet
    grinder: `<path d="M6.5 3h9l-2.5 5h-4Z"/><rect x="5" y="8" width="13" height="6" rx="3"/><path d="M18 11h2.5v4M20.5 15h1.5M10 14v4M7 21h8l-1.5-3h-5Z"/>`,
    bell: `<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15Z"/><path d="M10 20.5a2 2 0 0 0 4 0M12 3v2"/>`,
    person: `<circle cx="12" cy="8" r="4"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/>`,
    // a face in glasses: a security lead
    "person-glasses": `<circle cx="12" cy="9" r="6.5"/><circle cx="9.2" cy="9" r="2.2"/><circle cx="14.8" cy="9" r="2.2"/><path d="M11.4 9h1.2M7 8.4 5.6 7.6M17 8.4l1.4-.8M10 13.2c1.2.8 2.8.8 4 0"/><path d="M4.5 22a7.5 7.5 0 0 1 15 0"/>`,
    // a hooded figure with a mask band: a thief or an attacker
    thief: `<path d="M5 21a7 7 0 0 1 14 0"/><path d="M6.5 11.5a5.5 5.5 0 0 1 11 0v1a5.5 5.5 0 0 1-11 0Z"/><path d="M6.8 10.6h10.4v2.6H6.8Z" fill="currentColor" stroke="none"/>`,
    // photo-pipeline props: clothes, a bike, a cinema ticket, a tap, a jar, a bin, a camera, a map pin, a suitcase, a film strip
    shirt: `<path d="M8.5 3.5 4 6l-2 4.5 3.2 1.6L6.5 10v10.5h11V10l1.3 2.1L22 10.5 20 6l-4.5-2.5a3.5 3.5 0 0 1-7 0Z"/>`,
    bike: `<circle cx="5.5" cy="16.5" r="3.8"/><circle cx="18.5" cy="16.5" r="3.8"/><path d="M5.5 16.5 9.5 8.5h6.5l2.5 8M9.5 8.5l3.5 8h-7.5M15 5.5h2.5"/>`,
    ticket: `<path d="M3 7.5V5h18v2.5a2.5 2.5 0 0 0 0 5V19H3v-6.5a2.5 2.5 0 0 0 0-5Z"/><path d="M15 5v14" stroke-dasharray="2 2.2"/>`,
    faucet: `<path d="M3 9.5h9a4 4 0 0 1 4 4V15"/><path d="M3 13h7.5a2 2 0 0 1 2 2"/><path d="M9 9.5V6M6.5 6h5"/><path d="M16 18.5v.5M16 21.5v.5"/>`,
    jar: `<rect x="7" y="2.5" width="10" height="3" rx="1"/><path d="M7.5 5.5c-2 1.5-2.5 3-2.5 5V19a2.5 2.5 0 0 0 2.5 2.5h9A2.5 2.5 0 0 0 19 19v-8.5c0-2-.5-3.5-2.5-5"/><circle cx="12" cy="15" r="2.5"/>`,
    trash: `<path d="M4 6.5h16M9.5 6.5V4h5v2.5"/><path d="M6 6.5l1 14h10l1-14"/><path d="M10 10.5v6.5M14 10.5v6.5"/>`,
    camera: `<path d="M3 8.5A1.5 1.5 0 0 1 4.5 7H7l1.6-2.5h6.8L17 7h2.5A1.5 1.5 0 0 1 21 8.5v10a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5Z"/><circle cx="12" cy="13.2" r="3.6"/>`,
    pin: `<path d="M12 21.5s-6.5-6.4-6.5-11.5a6.5 6.5 0 0 1 13 0c0 5.1-6.5 11.5-6.5 11.5Z"/><circle cx="12" cy="10" r="2.4"/>`,
    suitcase: `<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V4.5h6V7M3 12.5h18"/>`,
    film: `<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 8h4M3 12h4M3 16h4M17 8h4M17 12h4M17 16h4"/>`,
    // launch-day props: a trophy, a gift, a flag, a bulb, a funnel, a calendar, an eye, a star, switches, a clipboard, a brick wall, a gate, a moon, a bank, an update arrow
    trophy: `<path d="M8 4h8v5a4 4 0 0 1-8 0Z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4"/><path d="M12 13v4M9.5 17h5v3.5h-5Z"/>`,
    gift: `<rect x="3.5" y="9" width="17" height="4" rx="1"/><path d="M5 13v7.5h14V13M12 9v11.5"/><path d="M12 9c-1.5-3.5-5.5-4-5.5-1.5S10 9 12 9c2 0 5.5-.5 5.5-1.5S13.5 5.5 12 9Z"/>`,
    flag: `<path d="M5 21V4"/><path d="M5 4.5c4-2 7 2 13 0v9c-6 2-9-2-13 0"/>`,
    bulb: `<path d="M9 17.5h6M10 21h4"/><path d="M8.5 14.5a6 6 0 1 1 7 0c-.8.6-1 1.4-1 3h-5c0-1.6-.2-2.4-1-3Z"/>`,
    funnel: `<path d="M3.5 4.5h17l-6.5 8v6.5l-4 2v-8.5Z"/>`,
    calendar: `<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>`,
    eye: `<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>`,
    star: `<path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8Z"/>`,
    toggle: `<rect x="2" y="7" width="20" height="10" rx="5"/><circle cx="17" cy="12" r="3" fill="currentColor" stroke="none"/>`,
    "toggle-off": `<rect x="2" y="7" width="20" height="10" rx="5"/><circle cx="7" cy="12" r="3"/>`,
    clipboard: `<rect x="5" y="4.5" width="14" height="17" rx="2"/><path d="M9 4.5V3h6v1.5M8.5 10h7M8.5 13.5h7M8.5 17h4"/>`,
    wall: `<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 9.3h18M3 14.6h18M9 4v5.3M15 4v5.3M6 9.3v5.3M12 9.3v5.3M18 9.3v5.3M9 14.6V20M15 14.6V20"/>`,
    gate: `<path d="M3 21V8M21 21V8M3 8a9 9 0 0 1 18 0"/><path d="M7.5 21V5.2M12 21V3M16.5 21V5.2M3 21h18"/>`,
    moon: `<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/>`,
    bank: `<path d="M3 9.5 12 4l9 5.5Z"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20.5h18"/>`,
    update: `<path d="M20 11a8 8 0 0 0-14.6-4.5M4 13a8 8 0 0 0 14.6 4.5"/><path d="M5 3v4h4M19 21v-4h-4"/>`,
    // dispute props: the scales of justice, a judge's gavel, a case folder
    scales: `<path d="M12 3.5v17M7.5 20.5h9M4.5 7h15M12 3.5l-1 1.5h2Z"/><path d="M6.5 7 3.5 13.5a3 3 0 0 0 6 0Z"/><path d="M17.5 7l-3 6.5a3 3 0 0 0 6 0Z"/>`,
    gavel: `<path d="m13.5 4.5 6 6M10.5 7.5l6 6M12 6l5.5 5.5"/><path d="m11.2 9.8-7.7 7.7a1.6 1.6 0 0 0 2.3 2.3l7.7-7.7"/><path d="M13 20.5h8"/>`,
    check: `<circle cx="12" cy="12" r="9"/><path d="m7.8 12.4 3 3 5.4-6.2"/>`,
    folder: `<path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.8l2 2.5h8.2A1.5 1.5 0 0 1 21 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5Z"/><path d="M7 12.5h10M7 16h6"/>`,
    // incident props: a database cylinder, a fire, a toaster, a cloud (and a sad one: the error page)
    database: `<ellipse cx="12" cy="5.5" rx="7.5" ry="3"/><path d="M4.5 5.5v13c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-13"/><path d="M4.5 12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3"/>`,
    fire: `<path d="M12 21.5c-4 0-6.5-2.7-6.5-6.3 0-3.6 2.7-5.6 3.6-9.2 1.4 1.4 2 3 2 4.6 1-.9 1.7-2.4 1.6-4.4 3 2 5.8 5.4 5.8 9 0 3.6-2.5 6.3-6.5 6.3Z"/><path d="M12 21.5c-1.7 0-2.8-1.1-2.8-2.7 0-1.7 1.4-2.6 2.1-4.3 1.6 1 3.5 2.6 3.5 4.3 0 1.6-1.1 2.7-2.8 2.7Z"/>`,
    toaster: `<path d="M8 9V5.5A1.5 1.5 0 0 1 9.5 4 1.5 1.5 0 0 1 11 5.5V9M13 9V5.5A1.5 1.5 0 0 1 14.5 4 1.5 1.5 0 0 1 16 5.5V9"/><rect x="3" y="9" width="18" height="10" rx="3"/><path d="M21 13h1.5M6 21.5V19M18 21.5V19"/>`,
    cloud: `<path d="M7 18.5h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.3 4.6 4.6 0 0 0 7 18.5Z"/>`,
    "cloud-sad": `<path d="M7 18.5h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.3 4.6 4.6 0 0 0 7 18.5Z"/><circle cx="10" cy="13" r="0.8" fill="currentColor" stroke="none"/><circle cx="14.4" cy="13" r="0.8" fill="currentColor" stroke="none"/><path d="M10.4 16.4a2.8 2.8 0 0 1 3.6 0"/>`,
    // disaster-recovery props: a house, a safe, a spare tyre, a car, a monkey, an exit door, a stopwatch, a rocket, a tape cartridge
    house: `<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/>`,
    safe: `<rect x="3.5" y="3.5" width="17" height="16" rx="2"/><circle cx="12" cy="11.5" r="4"/><path d="M12 9v2.5l1.6 1.2M6 19.5v1.5M18 19.5v1.5M3.5 8h-1M3.5 15h-1"/>`,
    tyre: `<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/><path d="M12 3v4.5M12 16.5V21M3 12h4.5M16.5 12H21"/>`,
    car: `<path d="M3 16.5v-3.5l2-4.5a2 2 0 0 1 1.8-1.2h10.4a2 2 0 0 1 1.8 1.2l2 4.5v3.5Z"/><path d="M5 13h14"/><circle cx="7.5" cy="16.5" r="2"/><circle cx="16.5" cy="16.5" r="2"/>`,
    monkey: `<circle cx="12" cy="11" r="6.5"/><circle cx="4.5" cy="10" r="2.2"/><circle cx="19.5" cy="10" r="2.2"/><path d="M8.5 13.5c0-1.8 1.6-2.6 3.5-2.6s3.5.8 3.5 2.6-1.6 2.9-3.5 2.9-3.5-1.1-3.5-2.9Z"/><circle cx="10" cy="8.8" r="0.9" fill="currentColor" stroke="none"/><circle cx="14" cy="8.8" r="0.9" fill="currentColor" stroke="none"/><path d="M10.6 14.4a2 2 0 0 0 2.8 0M9 17.5l-1 4M15 17.5l1 4"/>`,
    exit: `<path d="M13 3.5H5.5v17H13"/><path d="M10 12h10.5M17 8.5l3.5 3.5-3.5 3.5"/>`,
    stopwatch: `<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9.5M10 2.5h4M12 2.5V6M18.2 7.3l1.5-1.5"/>`,
    rocket: `<path d="M12 2.5c3.5 2.5 5 6.5 4.5 11.5h-9C7 9 8.5 5 12 2.5Z"/><circle cx="12" cy="9" r="1.8"/><path d="M7.5 12.5 4.5 16v2.5l3.5-2M16.5 12.5l3 3.5v2.5l-3.5-2M10 17.5 12 21.5l2-4"/>`,
    tape: `<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="8" cy="12" r="2.6"/><circle cx="16" cy="12" r="2.6"/><path d="M8 14.6h8"/>`,
    // cloud-bill props: a plate, a chef, a moving box, a bus, a mini-fridge, a hotel keycard, a lease, a boarding pass, a price tag
    plate: `<ellipse cx="12" cy="16" rx="9.5" ry="4.5"/><ellipse cx="12" cy="15.4" rx="5.5" ry="2.2"/><path d="M9 4.5c-.8 1 .8 2 0 3.2M12 3.5c-.8 1 .8 2 0 3.2M15 4.5c-.8 1 .8 2 0 3.2"/>`,
    chef: `<path d="M7.5 11.5a3.5 3.5 0 0 1 .7-6.9 4 4 0 0 1 7.6 0 3.5 3.5 0 0 1 .7 6.9V13.5h-9Z"/><path d="M7.5 11h9"/><circle cx="12" cy="18" r="3.5"/>`,
    box: `<path d="M3 8l9-4 9 4v9l-9 4-9-4Z"/><path d="M3 8l9 4 9-4M12 12v9M7.5 6l9 4"/>`,
    bus: `<rect x="2.5" y="5" width="19" height="12" rx="2.5"/><path d="M5 7.5h3.5v3H5ZM10.2 7.5h3.5v3h-3.5ZM15.5 7.5h3.5v3h-3.5ZM2.5 13h19"/><circle cx="7" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>`,
    fridge: `<rect x="5" y="2.5" width="14" height="19" rx="2"/><path d="M5 9h14M8 5v2M8 11.5v3.5M7 21.5v1M17 21.5v1"/>`,
    keycard: `<rect x="5" y="2.5" width="14" height="19" rx="2"/><circle cx="12" cy="6.5" r="1.2"/><path d="M5 11h14M8 15h8M8 18h5"/>`,
    lease: `<path d="M6 2.5h9l4 4v15H6Z"/><path d="M15 2.5v4h4M9 9.5h7M9 12.5h7M9 18c1-1.5 2 1 3 0s1.5-1.5 2.5-.5"/>`,
    boarding: `<path d="M2.5 6.5h19v4a1.8 1.8 0 0 0 0 3.5v4h-19v-4a1.8 1.8 0 0 0 0-3.5Z"/><path d="M16 6.5v11.5" stroke-dasharray="1.5 2"/><path d="M5.5 14l3.4-1 2.2-2.8h1.1l-1 2.5 2.9-.8.6.9-7.2 2Z"/>`,
    "price-tag": `<path d="M3 12.5V3.5h9l9 9-8.5 8.5Z"/><circle cx="7.5" cy="8" r="1.6"/>`,
    // breach props: a blender, a smoothie, a vault door, a valve, a mop, a megaphone, an hourglass, an office building
    blender: `<path d="M7 3h10l-1.5 11h-7Z"/><path d="M8.5 14h7l1 3.5h-9Z"/><rect x="6.5" y="17.5" width="11" height="4" rx="1"/><path d="M17 5.5h2.5v5h-3.2"/>`,
    smoothie: `<path d="M6 7.5h12l-1.6 12.8a1.5 1.5 0 0 1-1.5 1.2H9.1a1.5 1.5 0 0 1-1.5-1.2Z"/><path d="M6.7 12.5h10.6M13 7.5l2.5-5h3"/>`,
    vault: `<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.6"/><path d="M12 9.4V5.5M9.8 13.3l-3.4 2M14.2 13.3l3.4 2"/>`,
    "pipe-valve": `<path d="M2.5 16.5h19M2.5 21h19M12 16.5V13"/><circle cx="12" cy="8" r="5"/><path d="M12 3v10M7 8h10"/>`,
    mop: `<path d="M15.5 2.5 11 14"/><path d="M6.5 14h8.5l1.5 3h-11.5Z"/><path d="M6 17l-1 4.5M8.5 17l-.5 4.5M11 17v4.5M13.5 17l.5 4.5"/>`,
    megaphone: `<path d="M3 9.5v5h3l9 5v-15l-9 5Z"/><path d="M18 9a4 4 0 0 1 0 6M7.5 14.5l1.2 5h2.6l-1.2-4.5"/>`,
    hourglass: `<path d="M6 2.5h12M6 21.5h12M7.5 2.5c0 5 9 5 9 9.5s-9 4.5-9 9.5M16.5 2.5c0 5-9 5-9 9.5s9 4.5 9 9.5"/>`,
    building: `<path d="M4 21.5v-18h10v18M14 8.5h6v13M2.5 21.5h19"/><path d="M7 7h1M10.5 7h1M7 10.5h1M10.5 10.5h1M7 14h1M10.5 14h1M17 12h.5M17 15.5h.5M8 21.5V18h2.5v3.5"/>`,
    // music props: a note, a vinyl disc, a page of sheet music
    music: `<path d="M9 18V5.5l11-2V16"/><circle cx="6.5" cy="18" r="2.6"/><circle cx="17.5" cy="16" r="2.6"/>`,
    disc: `<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.6" stroke-dasharray="2 2.4"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="12" r="0.6" fill="currentColor" stroke="none"/>`,
    sheet: `<rect x="4.5" y="3" width="15" height="18" rx="2"/><path d="M8 7.5h8M8 10.5h8M8 13.5h8M8 16.5h8"/><circle cx="10.5" cy="15" r="1.7" fill="currentColor" stroke="none"/><path d="M12.2 15V8.8l2.6.7"/>`,
  });

  // "#rrggbb" -> [r, g, b] (anything else is white), and a mix of two of them.
  const rgbOf = (hex) => {
    const m = /^#([0-9a-f]{6})$/i.exec(String(hex || ""));
    if (!m) return [255, 255, 255];
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const mixRgb = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const rgba = (c, a) =>
    `rgba(${c.map((v) => Math.round(v)).join(",")},${a == null ? 1 : +a.toFixed(3)})`;
  // A small seeded random source, so a drawn shape is the same every render.
  const seeded = (seed) => {
    let s = (seed | 0) ^ 0x9e3779b9;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // Rough continents as ellipses [lon, lat, rx, ry], shared by the world map and the globe.
  const WORLD_BL = [
    [-100, 45, 30, 14],
    [-115, 60, 26, 9],
    [-85, 33, 12, 9],
    [-42, 72, 12, 5],
    [-90, 17, 8, 5],
    [-103, 26, 9, 7],
    [-78, 50, 14, 8],
    [-60, -10, 15, 17],
    [-66, -33, 8, 15],
    [-72, 6, 8, 6],
    [15, 50, 17, 7],
    [25, 60, 13, 8],
    [-4, 40, 5, 4],
    [-2, 54, 3, 4],
    [20, 8, 22, 17],
    [26, -18, 11, 14],
    [8, 25, 21, 9],
    [90, 50, 44, 14],
    [102, 30, 24, 11],
    [78, 20, 7, 10],
    [46, 27, 12, 8],
    [105, 12, 7, 8],
    [138, 37, 3, 6],
    [115, -3, 14, 4],
    [130, 63, 30, 9],
    [134, -25, 17, 10],
    [172, -41, 3, 5],
  ];

  // Typed text (`typed` on text and title): the characters appear one by one, with a caret.
  // The layout is fixed from the start (untyped characters are hidden, not removed).
  const typer = (box, e, c) => {
    if (!box || !e.typed) return null;
    const o = e.typed === true ? {} : e.typed;
    const chars = [];
    const walk = (n) => {
      Array.from(n.childNodes).forEach((ch) => {
        if (ch.nodeType === 3) {
          const frag = document.createDocumentFragment();
          Array.from(ch.nodeValue).forEach((s) => {
            const sp = document.createElement("span");
            sp.textContent = s;
            sp.style.visibility = "hidden";
            frag.appendChild(sp);
            chars.push(sp);
          });
          ch.replaceWith(frag);
        } else if (ch.nodeType === 1 && ch.tagName !== "BR") walk(ch);
      });
    };
    walk(box);
    if (!chars.length) return null;
    if (getComputedStyle(box).position === "static")
      box.style.position = "relative";
    const caret = o.caret === false ? null : document.createElement("i");
    if (caret) {
      caret.style.cssText = `position:absolute;left:0;top:0;width:${Math.max(2, Math.round(parseFloat(getComputedStyle(box).fontSize) * 0.06))}px;height:1em;background:${c.color(e.caretColor || e.color, "#f2f3f7")};opacity:0`;
      box.appendChild(caret);
    }
    const start = c.T(o.at, c.tIn + 0.1);
    const cps = o.cps || 28;
    const done = start + chars.length / cps;
    return (t) => {
      const n = Math.max(
        0,
        Math.min(chars.length, Math.floor((t - start) * cps + 1e-6)),
      );
      chars.forEach(
        (sp, i) => (sp.style.visibility = i < n ? "visible" : "hidden"),
      );
      if (!caret) return;
      const last = chars[Math.max(0, n - 1)];
      const typing = t >= start - 0.3 && t < done + 0.9;
      const blink = t < done ? 1 : Math.floor((t - done) * 3) % 2 ? 0 : 1;
      caret.style.opacity = typing ? String(blink) : "0";
      if (typing) {
        caret.style.left = `${(n ? last.offsetLeft + last.offsetWidth : last.offsetLeft) + 2}px`;
        caret.style.top = `${last.offsetTop + last.offsetHeight * 0.08}px`;
        caret.style.height = `${(last.offsetHeight * 0.84).toFixed(1)}px`;
      }
    };
  };

  window.COMPOSE_TYPER = typer;

  // Big condensed heading; words can be highlighted or struck through.
  X.title = {
    css: (p) => `
      .${p}-title { line-height: 0.95; white-space: nowrap; }
      .${p}-title em { font-style: normal; }
      .${p}-title s { text-decoration: none; position: relative; }
      .${p}-title s i { position: absolute; left: -4%; top: 46%; width: 108%; height: 0.09em; border-radius: 0.05em; background: #ff4d5e; box-shadow: 0 0 18px rgba(255,77,94,0.7); transform-origin: 0 50%; }
      .${p}-tkick { font-size: 26px; letter-spacing: 0.3em; margin-bottom: 18px; }`,
    markup: (e, p, h) => {
      const hl = new Set((e.highlight || []).map((w) => w.toUpperCase()));
      const st = new Set((e.strike || []).map((w) => w.toUpperCase()));
      const words = String(e.text)
        .toUpperCase()
        .split(/(\s+)/)
        .map((w) => {
          const k = w.replace(/[^\p{L}\p{N}]/gu, "");
          if (st.has(k))
            return `<s style="color:${h.color(e.strikeColor, "#ff4d5e")}">${h.esc(w)}<i></i></s>`;
          if (hl.has(k))
            return `<em style="${h.ink(e.accent, "#ffc857")}">${h.esc(w)}</em>`;
          return h.esc(w);
        })
        .join("");
      return `<div style="width:${e.w || 1920}px;text-align:${e.align || "center"}">
        ${e.kicker ? `<div class="${p}-tkick mono" style="color:${h.color(e.kickerColor, "#ffc857")}">${h.esc(e.kicker)}</div>` : ""}
        <div class="${p}-title bebas" style="font-size:${e.size || 110}px;${h.ink(e.color, "#f2f3f7")}">${words.replace(/\n/g, "<br>")}</div></div>`;
    },
    setup: (node, e, c) => {
      const bars = Array.from(node.querySelectorAll("s i"));
      const at = c.T(e.strikeAt, c.tIn + 0.5);
      const typer = window.COMPOSE_TYPER(
        node.querySelector(`.${c.p}-title`),
        e,
        c,
      );
      return (t) => {
        bars.forEach((b, i) => {
          b.style.transform = `scaleX(${c.tw(t, at + i * 0.15, at + i * 0.15 + 0.3, c.E.out3).toFixed(3)})`;
        });
        if (typer) typer(t);
      };
    },
  };

  // A small letter-spaced label with an optional italic aside: "BUSINESS MODEL  how Glimpse pays".
  X.kicker = {
    enter: "left",
    css: (p) => `
      .${p}-kick { display: flex; align-items: baseline; gap: 22px; white-space: nowrap; }
      .${p}-kick b { font-size: 26px; letter-spacing: 0.32em; font-weight: 500; }
      .${p}-kick span { font-size: 40px; color: #c9ccd8; }`,
    markup: (e, p, h) =>
      `<div class="${p}-kick"><b class="mono" style="color:${h.color(e.color, "#ffc857")}">${h.esc(e.label)}</b>${e.text ? `<span class="serif">${h.esc(e.text)}</span>` : ""}</div>`,
  };

  // A speech bubble with a quote in it.
  X.quote = {
    enter: "pop",
    css: (p) => `
      .${p}-quote { position: relative; padding: 34px 56px 40px; border-radius: 40px; background: #f2f3f7; color: #10131d; font-size: 78px; line-height: 1.1; text-align: center; box-shadow: 0 40px 90px rgba(0,0,0,0.55); }
      .${p}-quote i { position: absolute; bottom: -30px; width: 0; height: 0; border-left: 26px solid transparent; border-right: 26px solid transparent; border-top: 34px solid #f2f3f7; }
      .${p}-qby { margin-top: 26px; font-size: 26px; letter-spacing: 0.2em; color: #a9aec0; text-align: center; }`,
    markup: (e, p, h) =>
      `<div style="width:${e.w || 900}px;text-align:center"><div class="${p}-quote serif" style="display:inline-block;${e.size ? `font-size:${e.size}px;` : ""}${String(e.text).length <= 34 ? "white-space:nowrap;" : ""}">${h.esc(e.text).replace(/\n/g, "<br>")}<i style="${e.tail === "right" ? "right:120px" : e.tail === "center" ? "left:calc(50% - 26px)" : "left:120px"}"></i></div>${e.by ? `<div class="${p}-qby mono">${h.esc(e.by)}</div>` : ""}</div>`,
  };

  // A phone with an app screen: a wordmark, a badge and a list of rows; one row can light up.
  X.phone = {
    enter: "rise",
    css: (p) => `
      .${p}-ph { position: relative; width: 340px; height: 640px; border-radius: 46px; border: 9px solid; box-shadow: 0 40px 90px rgba(0,0,0,0.6); overflow: hidden; }
      .${p}-ph .${p}-isl { position: absolute; left: 50%; top: 10px; width: 90px; height: 24px; margin-left: -45px; border-radius: 12px; background: #000; }
      .${p}-ph .${p}-wm { position: absolute; left: 22px; top: 44px; font-family: "Archivo Black", sans-serif; font-size: 32px; letter-spacing: -0.02em; white-space: nowrap; }
      .${p}-ph .${p}-bell { position: absolute; right: 22px; top: 48px; width: 34px; height: 34px; border-radius: 50%; background: #ff4d5e; color: #fff; font-size: 18px; font-weight: 700; display: flex; align-items: center; justify-content: center; }
      .${p}-row { position: absolute; left: 11px; width: 300px; height: 64px; border-radius: 16px; display: flex; align-items: center; gap: 14px; padding: 0 16px; border: 2px solid; opacity: 0; }
      .${p}-row i { width: 30px; height: 30px; border-radius: 9px; flex: none; }
      .${p}-row b { font-family: "Bebas Neue", sans-serif; font-weight: 400; font-size: 40px; padding-top: 4px; letter-spacing: 0.03em; white-space: nowrap; }
      .${p}-row u { margin-left: auto; text-decoration: none; height: 26px; min-width: 26px; padding: 0 7px; border-radius: 13px; background: #ff4d5e; color: #fff; font-size: 16px; font-weight: 700; display: flex; align-items: center; justify-content: center; }
      .${p}-plab { position: absolute; left: 0; top: -70px; width: 340px; text-align: center; font-size: 26px; white-space: nowrap; }`,
    markup: (e, p, h) => {
      const warm = e.theme !== "cool";
      const bg = warm
        ? "linear-gradient(180deg, #1d1712, #120d09)"
        : "linear-gradient(180deg, #141824, #0b0d14)";
      const frame = warm ? "#3a2f26" : "#20242f";
      const rowBg = warm ? "#2a2119" : "#1b2133";
      const rowBd = warm ? "#4a3b2e" : "#2f3650";
      const ink = warm ? "#f2e6d6" : "#f2f3f7";
      const step = e.rowGap || 74;
      return `${e.label ? `<div class="${p}-plab mono" style="color:${h.color(e.labelColor, "#ffcf9a")}">${h.esc(e.label)}</div>` : ""}
        <div class="${p}-ph" style="background:${bg};border-color:${frame}"><div class="${p}-isl"></div>
        <div class="${p}-wm" style="color:${h.color(e.color, warm ? "#ffb35c" : "#4f8cff")}">${h.esc(e.title || "")}</div>
        ${e.badge != null ? `<div class="${p}-bell">${h.esc(e.badge)}</div>` : ""}
        ${(e.items || []).map((it, i) => `<div class="${p}-row" data-i="${i}" style="top:${110 + i * step}px;background:${rowBg};border-color:${rowBd}"><i style="background:${h.color(it.color, "#4f8cff")}"></i><b style="color:${ink}">${h.esc(it.text)}</b>${it.count != null ? `<u>${h.esc(it.count)}</u>` : ""}</div>`).join("")}
        </div>`;
    },
    setup: (node, e, c) => {
      const rows = Array.from(node.querySelectorAll(`[data-i]`));
      const hi = e.highlight ? c.T(e.highlight.at, null) : null;
      const hiItem = e.highlight ? e.highlight.item : -1;
      const hiColor = c.color(e.highlight && e.highlight.color, "#ff5c8a");
      // each row arrives on its own cue, or in turn after the phone
      const rowT = (e.items || []).map((it, i) =>
        c.T(it.at, stagger(c, i, 0.1) + 0.2),
      );
      return (t) =>
        rows.forEach((row, i) => {
          const k = c.tw(t, rowT[i], rowT[i] + 0.4, c.E.outExpo);
          const h = hi != null ? c.tw(t, hi, hi + 0.35, c.E.out3) : 0;
          const lit = i === hiItem;
          row.style.opacity = (k * (lit ? 1 : 1 - 0.65 * h)).toFixed(3);
          row.style.transform = `translateX(${((1 - k) * -30).toFixed(1)}px) scale(${(lit ? 1 + 0.06 * h : 1).toFixed(3)})`;
          if (lit)
            row.style.boxShadow =
              h > 0
                ? `0 0 0 ${(3 * h).toFixed(2)}px ${hiColor}, 0 0 ${(40 * h).toFixed(0)}px ${hiColor}`
                : "";
        });
    },
  };

  // A bar chart: bars grow in turn and their values count up; one bar can be highlighted.
  X.bars = {
    css: (p) => `
      .${p}-bch { font-size: 26px; white-space: nowrap; }
      .${p}-bbase { position: absolute; height: 3px; }
      .${p}-bbar { position: absolute; border-radius: 12px 12px 0 0; transform-origin: 50% 100%; transform: scaleY(0); }
      .${p}-bv { position: absolute; text-align: center; font-size: 40px; color: #f2f3f7; white-space: nowrap; }
      .${p}-bl { position: absolute; text-align: center; font-size: 22px; font-weight: 700; color: #c9b8a4; letter-spacing: 0.02em; white-space: nowrap; }`,
    markup: (e, p, h) => {
      const W = e.w || 960,
        H = e.h || 500,
        n = e.items.length;
      const slot = W / n,
        bw = Math.min(e.barWidth || 96, slot * 0.7);
      const total = (it) =>
        it.segments ? it.segments.reduce((a, g) => a + g.value, 0) : it.value;
      const max = e.max || Math.max(...e.items.map(total), 1);
      return `${e.title ? `<div class="${p}-bch mono" style="color:${h.color(e.titleColor, "#ffcf9a")}">${h.esc(e.title)}</div>` : ""}
        <div class="${p}-bbase" style="left:0;top:${100 + H}px;width:${W}px;background:${e.baseColor || "#4a3b2e"}"></div>
        ${e.items
          .map((it, i) => {
            const bh = Math.max(4, (H * total(it)) / max),
              x = i * slot + (slot - bw) / 2;
            return `<div class="${p}-bbar" data-i="${i}" style="left:${x}px;top:${100 + H - bh}px;width:${bw}px;height:${bh}px;background:${it.segments ? "none" : h.color(it.color, "#4f8cff")};display:flex;flex-direction:column-reverse;overflow:hidden">${it.segments ? it.segments.map((g) => `<span style="display:block;flex:none;width:100%;border-radius:0;height:${((g.value / total(it)) * 100).toFixed(2)}%;background:${h.color(g.color, "#4f8cff")}"></span>`).join("") : ""}</div>
            <div class="${p}-bv bebas" data-v="${i}" style="left:${i * slot}px;top:${100 + H - bh - 52}px;width:${slot}px">0</div>
            <div class="${p}-bl mono" style="left:${i * slot}px;top:${100 + H + 16}px;width:${slot}px">${h.esc(it.label)}</div>`;
          })
          .join("")}`;
    },
    setup: (node, e, c) => {
      const bars = Array.from(node.querySelectorAll(`[data-i]`));
      const vals = Array.from(node.querySelectorAll(`[data-v]`));
      const hi = e.highlight ? c.T(e.highlight.at, null) : null;
      const unit = e.unit || "";
      return (t) =>
        bars.forEach((b, i) => {
          const s = stagger(c, i, e.step != null ? e.step : 0.12) + 0.2;
          const k = c.tw(t, s, s + 0.8, c.E.out3);
          b.style.transform = `scaleY(${k.toFixed(4)})`;
          const lit = e.highlight && e.highlight.item === i;
          const dim = hi != null && !lit ? 1 - 0.6 * c.tw(t, hi, hi + 0.4) : 1;
          b.style.opacity = dim.toFixed(3);
          vals[i].style.opacity = (
            e.showValues === false ? 0 : c.tw(t, s, s + 0.3) * dim
          ).toFixed(3);
          const v = e.items[i].segments
            ? e.items[i].segments.reduce((a, g) => a + g.value, 0)
            : e.items[i].value;
          vals[i].textContent =
            e.items[i].display != null && k >= 1
              ? e.items[i].display
              : `${Number.isInteger(v) ? Math.round(v * k) : (v * k).toFixed(1)}${unit}`;
          if (lit && hi != null)
            b.style.filter = `drop-shadow(0 0 ${(30 * c.tw(t, hi, hi + 0.4)).toFixed(0)}px ${c.color(e.items[i].color, "#ff5c8a")})`;
        });
    },
  };

  // A big number that counts up, with a label above and a note below.
  X.stat = {
    enter: "rise",
    css: (p) => `
      .${p}-stat { white-space: nowrap; }
      .${p}-sk { font-size: 26px; letter-spacing: 0.3em; margin-bottom: 14px; }
      .${p}-sn { line-height: 0.9; }
      .${p}-ss { margin-top: 16px; font-size: 40px; color: #c9ccd8; }`,
    markup: (e, p, h) =>
      `<div class="${p}-stat" style="text-align:${e.align || "left"}">${e.label ? `<div class="${p}-sk mono" style="color:${h.color(e.labelColor, "#ffc857")}">${h.esc(e.label)}</div>` : ""}<div class="${p}-sn bebas" style="font-size:${e.size || 200}px;${h.ink(e.color, "#f2f3f7")}">${h.esc(e.prefix || "")}<b style="font-weight:400">0</b>${h.esc(e.suffix || "")}</div>${e.note ? `<div class="${p}-ss serif">${h.esc(e.note)}</div>` : ""}</div>`,
    setup: (node, e, c) => {
      const b = node.querySelector("b");
      const dec = e.decimals || 0;
      return (t) => {
        const k = c.tw(t, c.tIn, c.tIn + (e.countDur || 1.4), c.E.out3);
        const v = (e.from || 0) + (e.value - (e.from || 0)) * k;
        b.textContent = dec ? v.toFixed(dec) : c.K.fmt(Math.round(v));
      };
    },
  };

  // Cards in a row or grid: pricing tiers, roles, options. Each card can arrive on its own cue.
  // A sparkline path filling w x h (values scaled to their own range), for a dashboard card.
  const spark = (vals, w, h, col) => {
    const lo = Math.min(...vals),
      hi = Math.max(...vals),
      d = vals
        .map(
          (v, i) =>
            `${i ? "L" : "M"}${((i / (vals.length - 1)) * w).toFixed(1)} ${(h - ((v - lo) / Math.max(1e-6, hi - lo)) * h).toFixed(1)}`,
        )
        .join(" ");
    return `<svg width="${w}" height="${h}" style="position:absolute;left:24px;bottom:26px;overflow:visible"><path data-spark d="${d}" fill="none" stroke="${col}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" style="filter:drop-shadow(0 0 6px ${col})"/></svg>`;
  };
  X.cards = {
    absolute: false,
    css: (p) => `
      .${p}-card { position: absolute; border-radius: 26px; background: linear-gradient(180deg, rgba(28,32,48,0.96), rgba(14,16,26,0.96)); border: 2px solid rgba(255,255,255,0.12); box-shadow: 0 30px 70px rgba(0,0,0,0.5); padding: 26px 28px; opacity: 0; overflow: hidden; }
      .${p}-card .${p}-ci { position: absolute; left: 24px; top: 26px; width: 64px; height: 64px; border-radius: 18px; display: flex; align-items: center; justify-content: center; font-family: "Bebas Neue", sans-serif; font-size: 42px; color: #fff; }
      .${p}-card .${p}-ct { font-size: 52px; line-height: 1; white-space: nowrap; padding-top: 4px; }
      .${p}-card .${p}-cs { margin-top: 8px; font-size: 26px; color: #e6e8f0; white-space: nowrap; }
      .${p}-card .${p}-cn { margin-top: 10px; font-size: 26px; color: #8a90a2; white-space: nowrap; }
      .${p}-card .${p}-ctag { position: absolute; right: 22px; top: 22px; height: 34px; padding: 0 14px; border-radius: 17px; font-size: 18px; display: flex; align-items: center; letter-spacing: 0.2em; }
      .${p}-card ul { list-style: none; margin-top: 18px; }
      .${p}-card li { display: flex; align-items: center; gap: 12px; font-size: 26px; color: #d9dbe5; margin-top: 10px; white-space: nowrap; }
      .${p}-card li i { width: 22px; height: 22px; border-radius: 50%; flex: none; }
      .${p}-card .${p}-cg { position: absolute; inset: -2px; border-radius: 26px; border: 3px solid; opacity: 0; }
      .${p}-cstp { position: absolute; padding: 8px 30px 0; border-radius: 16px; border: 6px solid; background: rgba(42,10,16,0.88); white-space: nowrap; line-height: 1.1; opacity: 0; box-shadow: 0 0 60px rgba(255,77,94,0.35); }`,
    markup: (e, p, h) => {
      const kickRow = e.items.some((it) => it.kicker);
      const cols = e.cols || e.items.length,
        w = e.w || 520,
        ch = e.h || 220,
        gap = e.gap || 40;
      const rows = Math.ceil(e.items.length / cols);
      const stamp = e.stamp
        ? (() => {
            const sc = h.color(e.stamp.color, "#ff4d5e");
            return `<div class="${p}-cstp bebas" data-stamp data-overlay style="left:${((cols * w + (cols - 1) * gap) / 2 + (e.stamp.dx || 0)).toFixed(0)}px;top:${((rows * ch + (rows - 1) * gap) / 2 + (e.stamp.dy || 0)).toFixed(0)}px;font-size:${e.stamp.size || 88}px;color:${sc};border-color:${sc}">${h.esc(e.stamp.text)}</div>`;
          })()
        : "";
      return (
        e.items
          .map((it, i) => {
            const col = i % cols,
              row = Math.floor(i / cols);
            const x = it.x != null ? it.x : col * (w + gap),
              y = it.y != null ? it.y : row * (ch + gap);
            const accent = h.color(it.color, "#ffc857");
            const pad = it.icon || it.letter ? (e.letterSize || 64) + 42 : 28;
            return `<div class="${p}-card" data-i="${i}" style="left:${x}px;top:${y}px;width:${w}px;min-height:${ch}px;padding-left:${pad}px">
          ${it.letter ? `<div class="${p}-ci" style="background:${accent}${e.letterSize ? `;width:${e.letterSize}px;height:${e.letterSize}px;font-size:${Math.round(e.letterSize * 0.66)}px;border-radius:${Math.round(e.letterSize * 0.28)}px` : ""}">${h.esc(it.letter)}</div>` : it.icon ? `<div class="${p}-ci" style="background:color-mix(in srgb, ${accent} 16%, transparent);color:${accent};border:2px solid ${accent}">${h.icon(it.icon, 36)}</div>` : ""}
          ${it.tag ? `<div class="${p}-ctag mono" style="color:${accent};border:1.5px solid ${accent}">${h.esc(it.tag)}</div>` : ""}
          ${kickRow ? `<div class="mono" style="font-size:20px;line-height:1.2;height:24px;color:#8a90a2;margin-bottom:10px;white-space:nowrap">${it.kicker ? h.esc(it.kicker) : ""}</div>` : ""}
          <div class="${p}-ct bebas" style="${h.ink(it.titleColor || e.titleColor || it.color, "#ffc857")}">${h.esc(it.title)}</div>
          ${it.sub ? `<div class="${p}-cs">${h.esc(it.sub)}</div>` : ""}
          ${it.bullets ? `<ul>${it.bullets.map((b) => `<li><i style="background:${accent}"></i>${h.esc(b)}</li>`).join("")}</ul>` : ""}
          ${it.note ? `<div class="${p}-cn serif">${h.esc(it.note)}</div>` : ""}${it.spark && it.spark.length > 1 ? spark(it.spark, w - 48, Math.round(Math.min(110, ch * 0.32)), accent) : ""}
          <div class="${p}-cg" style="border-color:${accent};box-shadow:0 0 50px ${accent}"></div></div>`;
          })
          .join("") + stamp
      );
    },
    setup: (node, e, c) => {
      const cards = Array.from(node.querySelectorAll(`.${c.p}-card`));
      const times = e.items.map((it, i) =>
        c.T(it.at, stagger(c, i, e.step != null ? e.step : 0.18)),
      );
      const hi = e.highlight ? c.T(e.highlight.at, null) : null;
      const stampEl = node.querySelector("[data-stamp]");
      const stampAt = e.stamp ? c.T(e.stamp.at, c.tIn + 1) : 0;
      if (stampEl) c.shake(stampAt);
      // tone: a card's accent (border, tint, icon, tag, title, glow) blends to a new colour on a beat
      const tones = (e.tone || [])
        .map((k) => ({
          t: c.T(k.at, c.tIn),
          col: rgbOf(c.color(k.color, "#ffc857")),
          item: k.item,
        }))
        .sort((a, b) => a.t - b.t);
      const toned = cards.map((card, i) => {
        const keys = tones.filter((k) => k.item == null || k.item === i);
        if (!keys.length) return null;
        const it = e.items[i];
        return {
          keys,
          from: rgbOf(c.color(it.color, "#ffc857")),
          title:
            !it.titleColor && !e.titleColor && it.color !== "gradient"
              ? card.querySelector(`.${c.p}-ct`)
              : null,
          ci: card.querySelector(`.${c.p}-ci`),
          letter: !!it.letter,
          tag: card.querySelector(`.${c.p}-ctag`),
          dots: Array.from(card.querySelectorAll("li i")),
          spark: card.querySelector("[data-spark]"),
          glow: card.lastElementChild,
        };
      });
      const tone = (card, z, t) => {
        let col = z.from,
          m = 0;
        z.keys.forEach((k) => {
          const q = c.tw(t, k.t, k.t + 0.5, c.E.io3);
          col = mixRgb(col, k.col, q);
          m = Math.max(m, q);
        });
        const bd = mixRgb([255, 255, 255], col, m);
        card.style.borderColor = rgba(bd, 0.12 + 0.5 * m);
        card.style.background = `linear-gradient(180deg, ${rgba(mixRgb([28, 32, 48], col, 0.22 * m), 0.96)}, ${rgba(mixRgb([14, 16, 26], col, 0.08 * m), 0.96)})`;
        const a = rgba(col);
        if (z.title) z.title.style.color = a;
        if (z.ci) {
          if (z.letter) z.ci.style.background = a;
          else {
            z.ci.style.color = a;
            z.ci.style.borderColor = a;
            z.ci.style.background = rgba(col, 0.16);
          }
        }
        if (z.tag) {
          z.tag.style.color = a;
          z.tag.style.borderColor = a;
        }
        z.dots.forEach((d) => (d.style.background = a));
        if (z.spark) z.spark.setAttribute("stroke", a);
        z.glow.style.borderColor = a;
        z.glow.style.boxShadow = `0 0 50px ${a}`;
      };
      // sparklines draw themselves just after their card lands
      const sparks = cards.map((card) => {
        const s = card.querySelector("[data-spark]");
        if (!s) return null;
        const L = s.getTotalLength ? s.getTotalLength() : 600;
        s.setAttribute("stroke-dasharray", `${L.toFixed(1)} ${L.toFixed(1)}`);
        return { s, L };
      });
      return (t) => {
        if (stampEl) {
          const q = c.tw(t, stampAt - 0.12, stampAt, c.E.in3);
          stampEl.style.opacity = q.toFixed(3);
          stampEl.style.transform = `translate(-50%,-50%) rotate(${e.stamp.rotate != null ? e.stamp.rotate : -8}deg) scale(${(2.3 - 1.3 * q).toFixed(3)})`;
        }
        cards.forEach((card, i) => {
          const k = c.tw(t, times[i], times[i] + 0.55, c.E.outExpo);
          if (sparks[i])
            sparks[i].s.setAttribute(
              "stroke-dashoffset",
              (
                sparks[i].L *
                (1 - c.tw(t, times[i] + 0.3, times[i] + 1.4, c.E.io3))
              ).toFixed(1),
            );
          const lit = e.highlight && e.highlight.item === i;
          const g = hi != null && lit ? c.tw(t, hi, hi + 0.4) : 0;
          const dim = hi != null && !lit ? 1 - 0.5 * c.tw(t, hi, hi + 0.4) : 1;
          card.style.opacity = (k * dim).toFixed(3);
          card.style.transform = `translateY(${((1 - k) * 40).toFixed(1)}px) scale(${(0.96 + 0.04 * k + 0.04 * g).toFixed(3)})`;
          card.lastElementChild.style.opacity = g.toFixed(3);
          if (toned[i]) tone(card, toned[i], t);
        });
      };
    },
  };

  // A board: chips start in a pool and are sorted into columns on cue (MoSCoW, kanban).
  X.board = {
    absolute: true,
    css: (p) => `
      .${p}-col { position: absolute; border-radius: 24px; background: linear-gradient(180deg, rgba(24,30,48,0.92), rgba(12,15,25,0.92)); border: 2px solid rgba(255,255,255,0.1); opacity: 0; }
      .${p}-colh { position: absolute; left: 24px; right: 24px; top: 20px; display: flex; justify-content: space-between; align-items: baseline; white-space: nowrap; }
      .${p}-colh b { font-size: 52px; font-weight: 400; line-height: 1; }
      .${p}-colh span { font-size: 20px; color: #a9aec0; letter-spacing: 0.16em; }
      .${p}-chip { position: absolute; left: 0; top: 0; height: 50px; padding: 0 18px; border-radius: 12px; background: #1b2133; border: 2px solid #2f3650; display: flex; align-items: center; gap: 10px; font-size: 25px; font-weight: 600; color: #e6e8f0; white-space: nowrap; opacity: 0; }
      .${p}-chip i { width: 10px; height: 10px; border-radius: 50%; flex: none; }
      .${p}-chip.${p}-card2 { height: auto; display: block; padding: 12px 18px 10px 26px; border-radius: 14px; background: #f6f1e4; border: none; color: #1c1f2a; box-shadow: 0 14px 34px rgba(0,0,0,0.45); overflow: hidden; }
      .${p}-chip.${p}-card2 i { position: absolute; left: 0; top: 0; bottom: 0; width: 9px; height: auto; border-radius: 0; }
      .${p}-chip.${p}-card2 small { display: block; margin-top: 4px; font-size: 17px; color: #8a8270; letter-spacing: 0.16em; font-weight: 500; }
      .${p}-colg { position: absolute; inset: -3px; border-radius: 26px; border: 3px solid; opacity: 0; }`,
    markup: (e, p, h) => {
      const cols = e.columns,
        n = cols.length;
      const L = e.x != null ? e.x : 130,
        top = e.y != null ? e.y : 470,
        W = e.w || 1660,
        H = e.h || 440,
        gap = 24;
      const cw = (W - gap * (n - 1)) / n;
      const pool = e.poolY != null ? e.poolY : 230;
      return (
        cols
          .map(
            (col, i) =>
              `<div class="${p}-col" data-c="${i}" style="left:${L + i * (cw + gap)}px;top:${top}px;width:${cw}px;height:${H}px"><div class="${p}-colh"><b class="bebas" style="color:${h.color(col.color, "#3ddc84")}">${h.esc(col.title)}</b><span class="mono">${h.esc(col.label || "")}</span></div><div class="${p}-colg" style="border-color:${h.color(col.color, "#3ddc84")};box-shadow:0 0 50px ${h.color(col.color, "#3ddc84")}"></div></div>`,
          )
          .join("") +
        e.chips
          .map(
            (ch, i) =>
              `<div class="${p}-chip${e.chipStyle === "card" ? ` ${p}-card2` : ""}" data-i="${i}" data-pool="${pool}"${e.chipStyle === "card" && e.chipW ? ` style="width:${e.chipW}px"` : ""}><i style="background:${h.color(ch.color, h.color((cols[ch.col] || {}).color, "#4f8cff"))}"></i>${h.esc(ch.text)}${ch.sub ? `<small class="mono">${h.esc(ch.sub)}</small>` : ""}</div>`,
          )
          .join("")
      );
    },
    setup: (node, e, c) => {
      const cols = e.columns,
        n = cols.length;
      const L = e.x != null ? e.x : 130,
        top = e.y != null ? e.y : 470,
        W = e.w || 1660,
        gap = 24;
      const cw = (W - gap * (n - 1)) / n;
      const pool = e.poolY != null ? e.poolY : 230;
      const colEls = Array.from(node.querySelectorAll(`[data-c]`));
      const chips = Array.from(node.querySelectorAll(`.${c.p}-chip`));
      // pool layout: rows centred across the frame, wrapped by measured width
      const widths = chips.map((ch) => ch.offsetWidth || 160);
      const poolPos = [];
      let row = [],
        rw = 0,
        y = pool;
      const flush = () => {
        let x = (1920 - rw + 16) / 2;
        row.forEach((i) => {
          poolPos[i] = [x, y];
          x += widths[i] + 16;
        });
        row = [];
        rw = 0;
        y += 66;
      };
      widths.forEach((w, i) => {
        if (rw + w + 16 > (e.poolW || 1660)) flush();
        row.push(i);
        rw += w + 16;
      });
      flush();
      // column slots, in the order chips are sorted
      const filled = cols.map(() => 0);
      const order = e.chips
        .map((ch, i) => ({
          i,
          t: c.T(ch.at, c.T(cols[ch.col] && cols[ch.col].at, null)),
        }))
        .filter((o) => o.t != null && e.chips[o.i].col != null)
        .sort((a, b) => a.t - b.t);
      const dest = [];
      order.forEach(({ i }) => {
        const ci = e.chips[i].col,
          k = filled[ci]++;
        dest[i] = [
          L + ci * (cw + gap) + 22,
          top + 92 + k * (e.chipStyle === "card" ? e.chipGap || 96 : 62),
        ];
      });
      const sortT = e.chips.map(
        (_, i) => (order.find((o) => o.i === i) || {}).t,
      );
      const colT = cols.map((col, i) => c.T(col.at, c.tIn + 0.4 + i * 0.12));
      const hiT = e.highlight ? c.T(e.highlight.at, null) : null;
      const glows = colEls.map((el) => el.querySelector(`.${c.p}-colg`));
      return (t) => {
        const hk = hiT != null ? c.tw(t, hiT, hiT + 0.4) : 0;
        colEls.forEach((el, i) => {
          const k = c.tw(t, colT[i], colT[i] + 0.5, c.E.outExpo);
          const lit = e.highlight && e.highlight.col === i;
          el.style.opacity = (
            k * (lit || !e.highlight ? 1 : 1 - 0.6 * hk)
          ).toFixed(3);
          if (glows[i]) glows[i].style.opacity = (lit ? hk : 0).toFixed(3);
          el.style.transform = `translateY(${((1 - k) * 40).toFixed(1)}px)`;
        });
        chips.forEach((ch, i) => {
          const a = c.tw(
            t,
            stagger(c, i, 0.05),
            stagger(c, i, 0.05) + 0.4,
            c.E.outExpo,
          );
          const st = sortT[i];
          const m = st != null ? c.tw(t, st, st + 0.6, c.E.io3) : 0;
          const [px, py] = poolPos[i] || [0, pool];
          const [dx, dy] = dest[i] || [px, py];
          const x = px + (dx - px) * m,
            yy = py + (dy - py) * m - Math.sin(Math.PI * m) * 60;
          // chips that never get a column fade out once sorting is done
          const gone =
            st == null && e.fadeUnsorted !== false && order.length
              ? c.tw(
                  t,
                  order[order.length - 1].t + 0.4,
                  order[order.length - 1].t + 1,
                )
              : 0;
          const dimC =
            e.highlight &&
            e.chips[i].col != null &&
            e.chips[i].col !== e.highlight.col
              ? 1 - 0.6 * hk
              : 1;
          ch.style.opacity = (a * (1 - 0.85 * gone) * dimC).toFixed(3);
          ch.style.transform = `translate(${x.toFixed(1)}px,${(yy + (1 - a) * -20).toFixed(1)}px)`;
        });
      };
    },
  };

  // An architecture diagram: boxes that appear on cue and links that draw between them.
  X.diagram = {
    absolute: true,
    css: (p) => `
      .${p}-dn { position: absolute; height: 64px; padding: 0 20px; border-radius: 8px; display: flex; align-items: center; justify-content: center; gap: 12px; font-size: 26px; white-space: nowrap; opacity: 0; }
      .${p}-dn small { display: block; font-size: 18px; opacity: 0.7; }
      .${p}-dsub { position: absolute; width: 260px; text-align: center; font-size: 24px; color: #9fdcf0; opacity: 0; }
      .${p}-dsvg { position: absolute; left: 0; top: 0; overflow: visible; }
      .${p}-dn > .${p}-dt { position: absolute; inset: -1px; border-radius: 8px; background: linear-gradient(135deg, #ff9f43, #ff5c8a 55%, #a78bff); opacity: 0; }
      .${p}-dn > .${p}-dx { position: relative; display: flex; align-items: center; gap: 12px; }
      .${p}-dn > .${p}-dl { position: absolute; right: -15px; top: -17px; width: 34px; height: 34px; border-radius: 50%; background: #061430; border: 2px solid #ffc857; display: flex; align-items: center; justify-content: center; opacity: 0; }
      .${p}-dfl { position: absolute; font-size: 20px; letter-spacing: 0.3em; color: #9beeff; white-space: nowrap; padding: 2px 14px; background: #061430; transform: translateX(-50%); opacity: 0; }
      .${p}-dcy { position: absolute; left: 0; top: 0; overflow: visible; }
      .${p}-dspot { position: absolute; opacity: 0; background: linear-gradient(180deg, rgba(255,236,214,0) 0%, rgba(255,236,214,0.07) 40%, rgba(255,236,214,0.2) 100%); clip-path: polygon(43% 0, 57% 0, 100% 100%, 0 100%); }
      .${p}-dpool { position: absolute; opacity: 0; border-radius: 50%; background: radial-gradient(ellipse, rgba(255,236,214,0.3), rgba(255,236,214,0) 70%); }`,
    markup: (e, p, h) => {
      const bp = e.style !== "dark";
      const lock = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ffc857" stroke-width="2.6" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path data-sh d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`;
      const box = frameBox(e);
      // a database cylinder drawn to fill the node's box: a body, two bands and a lit top
      const cyl = (n, W, H) => {
        const col = h.color(n.color, bp ? "#22d3ee" : "#ff4d5e");
        const ry = Math.round(Math.min(H * 0.14, W * 0.2)),
          rx = W / 2 - 1.5;
        const band = (y) =>
          `<path d="M1.5 ${y.toFixed(1)} A${rx} ${ry} 0 0 0 ${W - 1.5} ${y.toFixed(1)}" fill="none" stroke="${col}" stroke-width="2" stroke-opacity="0.6"/>`;
        return `<svg class="${p}-dcy" width="${W}" height="${H}" style="filter:drop-shadow(0 0 16px color-mix(in srgb, ${col} 55%, transparent))"><path d="M1.5 ${ry} V${H - ry} A${rx} ${ry} 0 0 0 ${W - 1.5} ${H - ry} V${ry}" fill="color-mix(in srgb, ${col} 16%, #0c1122)" stroke="${col}" stroke-width="3"/>${band(ry + (H - 2 * ry) / 3)}${band(ry + ((H - 2 * ry) * 2) / 3)}<ellipse cx="${W / 2}" cy="${ry}" rx="${rx}" ry="${ry}" fill="color-mix(in srgb, ${col} 30%, #141a30)" stroke="${col}" stroke-width="3"/></svg>`;
      };
      const size = (n) =>
        n.shape === "cylinder"
          ? [n.w || 160, n.h || 170]
          : [n.w || 200, n.h || 64];
      // a spotlight: a cone of light from above, and a pool of light under the box
      const spots = e.nodes
        .map((n, i) => {
          if (n.spot == null) return "";
          const [W, H] = size(n);
          const cw = Math.round(W * 1.9),
            top = Math.max(-200, n.y - 520);
          return `<div class="${p}-dspot" data-spot="${i}" style="left:${n.x + W / 2 - cw / 2}px;top:${top}px;width:${cw}px;height:${n.y + H * 0.92 - top}px"></div><div class="${p}-dpool" data-pool="${i}" style="left:${n.x + W / 2 - cw * 0.6}px;top:${n.y + H * 0.92 - 40}px;width:${cw * 1.2}px;height:80px"></div>`;
        })
        .join("");
      // packets: dots that travel along a link on a beat (one, or a train of `count`)
      const packets = (e.links || [])
        .map((l, i) =>
          (l.packets || [])
            .map((k, j) =>
              Array.from(
                { length: k.count || 1 },
                (_, m) =>
                  `<circle data-pk="${i}:${j}:${m}" r="${k.size || 7}" fill="${h.color(k.color, k.back ? "#3ddc84" : bp ? "#7ff0ff" : "#ffc857")}" opacity="0" style="filter:drop-shadow(0 0 8px ${h.color(k.color, k.back ? "#3ddc84" : bp ? "#7ff0ff" : "#ffc857")})"/>`,
              ).join(""),
            )
            .join(""),
        )
        .join("");
      return (
        spots +
        `<svg class="${p}-dsvg" width="1920" height="1080">${box ? `<rect data-frame x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="10" fill="none" stroke="rgba(155,238,255,0.55)" stroke-width="2" stroke-dasharray="10 9"/>` : ""}${(e.links || []).map((_, i) => `<path data-l="${i}" fill="none" stroke="${bp ? "rgba(34,211,238,0.75)" : "rgba(255,255,255,0.35)"}" stroke-width="3" stroke-linecap="round"/>`).join("")}${packets}</svg>` +
        (box && e.frame.label
          ? `<div class="${p}-dfl mono" style="left:${box.x + box.w / 2}px;top:${box.y + box.h - 14}px">${h.esc(e.frame.label)}</div>`
          : "") +
        e.nodes
          .map((n, i) => {
            const cy = n.shape === "cylinder";
            const [W, H] = size(n);
            const ry = Math.round(Math.min(H * 0.14, W * 0.2));
            const look = cy
              ? `width:${W}px;height:${H}px;padding:${ry * 2}px 8px 0;box-sizing:border-box;background:none;border:none;color:${bp ? "#e8fbff" : "#f2f3f7"};`
              : `${n.w ? `width:${n.w}px;` : ""}${n.h ? `height:${n.h}px;` : ""}`;
            const skin = cy
              ? ""
              : bp
                ? `background:rgba(6,20,48,0.88);border:2px solid ${h.color(n.color, "#22d3ee")};color:#e8fbff;box-shadow:0 0 24px rgba(34,211,238,0.25)`
                : `background:#151a28;border:2px solid ${h.color(n.color, "#2f3650")};color:#f2f3f7`;
            return `<div class="${p}-dn ${n.display ? "bebas" : n.mono === false ? "" : "mono"}" data-n="${i}" style="left:${n.x}px;top:${n.y}px;${look}${n.display ? `font-size:${n.size || 34}px;padding-top:${cy ? ry * 2 + 4 : 4}px;` : n.size ? `font-size:${n.size}px;` : ""}${skin}">${cy ? cyl(n, W, H) : ""}<i class="${p}-dt"${cy ? ' style="display:none"' : ""}></i><span class="${p}-dx"${n.icon && !n.text.trim() ? ` style="color:${h.color(n.color, bp ? "#22d3ee" : "#f2f3f7")}"` : ""}>${n.icon ? (n.text.trim() ? h.icon(n.icon, 28) : h.icon(n.icon, Math.round(Math.min(n.w || 64, n.h || 64) * 0.72), 1.5)) : ""}${n.text.trim() ? h.esc(n.text) : ""}</span>${e.locks ? `<b class="${p}-dl">${lock}</b>` : ""}</div>${n.sub ? `<div class="${p}-dsub serif" data-s="${i}" style="left:${n.x + (n.w || (cy ? W : 200)) / 2 - 130}px;top:${n.y + (cy ? H + 10 : 74)}px">${h.esc(n.sub)}</div>` : ""}`;
          })
          .join("")
      );
    },
    setup: (node, e, c) => {
      const nodes = Array.from(node.querySelectorAll(`[data-n]`));
      const subs = {};
      node.querySelectorAll(`[data-s]`).forEach((s) => (subs[s.dataset.s] = s));
      const byId = {};
      e.nodes.forEach((n, i) => (byId[n.id || n.text] = i));
      const nT = e.nodes.map((n, i) =>
        c.T(n.at, stagger(c, i, e.step != null ? e.step : 0.1)),
      );
      const paths = Array.from(node.querySelectorAll(`[data-l]`));
      const links = (e.links || []).map((l, i) => {
        const a = byId[l.from],
          b = byId[l.to];
        if (a == null || b == null)
          throw new Error(
            `COMPOSE diagram: link ${i} names a missing box (${l.from} -> ${l.to})`,
          );
        const A = nodes[a],
          B = nodes[b];
        const aw = A.offsetWidth || e.nodes[a].w || 200,
          bw = B.offsetWidth || e.nodes[b].w || 200;
        const ah = A.offsetHeight || e.nodes[a].h || 64,
          bh = B.offsetHeight || e.nodes[b].h || 64;
        const ax = e.nodes[a].x + aw / 2,
          ay = e.nodes[a].y + ah + (e.nodes[a].sub ? 48 : 0),
          bx = e.nodes[b].x + bw / 2,
          by = e.nodes[b].y;
        // side by side only when the two boxes share a row; otherwise a curve from bottom to top
        const flat = by < ay - 4 && e.nodes[b].y + bh > e.nodes[a].y + 4;
        const left = e.nodes[b].x < e.nodes[a].x;
        // "side": leave from the side facing the other box and arrive at its side, as an S-curve
        const sx = left ? e.nodes[a].x : e.nodes[a].x + aw,
          sy = e.nodes[a].y + ah / 2,
          tx = left ? e.nodes[b].x + bw : e.nodes[b].x,
          ty = e.nodes[b].y + bh / 2;
        const d =
          l.route === "side"
            ? `M${sx} ${sy} C${(sx + tx) / 2} ${sy} ${(sx + tx) / 2} ${ty} ${tx} ${ty}`
            : flat
              ? `M${left ? e.nodes[a].x : e.nodes[a].x + aw} ${e.nodes[a].y + ah / 2} L${left ? e.nodes[b].x + bw : e.nodes[b].x} ${e.nodes[b].y + bh / 2}`
              : `M${ax} ${ay} C${ax} ${(ay + by) / 2} ${bx} ${(ay + by) / 2} ${bx} ${by}`;
        paths[i].setAttribute("d", d);
        const len = paths[i].getTotalLength ? paths[i].getTotalLength() : 400;
        paths[i].setAttribute("stroke-dasharray", `${len}`);
        return { len, t: c.T(l.at, Math.max(nT[a], nT[b]) + 0.3) };
      });
      // frame, padlocks that snap on, then open one by one into the gradient
      const frame = node.querySelector("[data-frame]");
      const flab = node.querySelector(`.${c.p}-dfl`);
      let fLen = 0;
      if (frame) {
        fLen = frame.getTotalLength ? frame.getTotalLength() : 4000;
        frame.style.strokeDasharray = `${fLen}`;
      }
      const fT = e.frame ? c.T(e.frame.at, Math.max(...nT) + 0.4) : 0;
      const L = e.locks || null;
      const lockT = L ? c.T(L.at, Math.max(...nT) + 0.5) : 0;
      const openT = L && L.open != null ? c.T(L.open, null) : null;
      const step = L ? (L.step != null ? L.step : 0.085) : 0;
      const locks = nodes.map((n) => n.querySelector(`.${c.p}-dl`));
      // a box with its own `open` opens on that beat; with no diagram-wide `open` the rest stay locked
      const nOpen = e.nodes.map((n) =>
        n.open != null ? c.T(n.open, null) : null,
      );
      const tints = nodes.map((n) => n.querySelector(`.${c.p}-dt`));
      const spots = Array.from(node.querySelectorAll("[data-spot]")).map(
        (s) => ({
          s,
          pool: node.querySelector(`[data-pool="${s.dataset.spot}"]`),
          t: c.T(e.nodes[+s.dataset.spot].spot, c.tIn),
        }),
      );
      // packets: [link, spec, index in its train] -> a dot gliding along the link's path
      const pk = Array.from(node.querySelectorAll("[data-pk]")).map((el) => {
        const [i, j, m] = el.dataset.pk.split(":").map(Number);
        const k = e.links[i].packets[j];
        const dur = k.dur || 0.7;
        const t0 = c.T(k.at, links[i].t + 0.4) + m * (k.gap || 0.18);
        return {
          el,
          path: paths[i],
          len: links[i].len,
          t0,
          dur,
          back: !!k.back,
          stop: k.stop != null ? k.stop : 1,
          // a train that stops short queues up, each dot a little behind the one ahead
          queue: k.stop != null && k.stop < 1 ? m * 2.4 * (k.size || 7) : 0,
          hold: k.stop != null && k.stop < 1,
        };
      });
      return (t) => {
        spots.forEach(({ s, pool, t: st }) => {
          const k = c.tw(t, st, st + 0.6, c.E.out3);
          s.style.opacity = k.toFixed(3);
          if (pool) pool.style.opacity = k.toFixed(3);
        });
        pk.forEach((q) => {
          if (t < q.t0) {
            q.el.setAttribute("opacity", "0");
            return;
          }
          const u = c.tw(t, q.t0, q.t0 + q.dur, c.E.lin);
          const d = Math.max(0, q.len * q.stop * u - q.queue * u);
          const at = q.back ? q.len - d : d;
          const pt = q.path.getPointAtLength
            ? q.path.getPointAtLength(Math.max(0, Math.min(q.len, at)))
            : { x: 0, y: 0 };
          q.el.setAttribute("cx", pt.x.toFixed(1));
          q.el.setAttribute("cy", pt.y.toFixed(1));
          const fadeIn = c.tw(t, q.t0, q.t0 + 0.12);
          const fadeOut = q.hold
            ? 0
            : c.tw(t, q.t0 + q.dur, q.t0 + q.dur + 0.25);
          q.el.setAttribute("opacity", (fadeIn * (1 - fadeOut)).toFixed(3));
        });
        if (frame) {
          const k = c.tw(t, fT, fT + 1.2, c.E.io3);
          frame.style.strokeDashoffset = (fLen * (1 - k)).toFixed(1);
          if (k >= 1) frame.style.strokeDasharray = "10 9";
          else frame.style.strokeDasharray = `${fLen}`;
          if (flab) flab.style.opacity = c.tw(t, fT + 0.8, fT + 1.2).toFixed(3);
        }
        if (L)
          nodes.forEach((n, i) => {
            const on = c.tw(
              t,
              lockT + i * 0.04,
              lockT + i * 0.04 + 0.25,
              c.E.outBack,
            );
            const o0 =
              nOpen[i] != null
                ? nOpen[i]
                : openT != null
                  ? openT + i * step
                  : null;
            const op = o0 != null ? c.tw(t, o0, o0 + 0.35, c.E.out3) : 0;
            if (locks[i]) {
              locks[i].style.opacity = (Math.min(1, on) * (1 - op)).toFixed(3);
              locks[i].style.transform =
                `scale(${(1.6 - 0.6 * Math.min(1, on) + 0.4 * op).toFixed(3)}) rotate(${(op * 25).toFixed(1)}deg)`;
            }
            if (tints[i]) tints[i].style.opacity = op.toFixed(3);
          });
        nodes.forEach((n, i) => {
          const k = c.tw(t, nT[i], nT[i] + 0.45, c.E.outExpo);
          n.style.opacity = k.toFixed(3);
          n.style.transform = `translateY(${((1 - k) * 16).toFixed(1)}px) scale(${(0.92 + 0.08 * k).toFixed(3)})`;
          if (subs[i])
            subs[i].style.opacity = c
              .tw(t, nT[i] + 0.3, nT[i] + 0.8)
              .toFixed(3);
        });
        links.forEach((l, i) => {
          paths[i].setAttribute(
            "stroke-dashoffset",
            (l.len * (1 - c.tw(t, l.t, l.t + 0.6, c.E.out3))).toFixed(1),
          );
        });
      };
    },
  };

  // The box around every node of a diagram, padded, for its dashed frame.
  function frameBox(e) {
    if (!e.frame) return null;
    // an explicit rectangle wins: a frame meant to hold labels and notes as well as the boxes
    const f = e.frame;
    if (f.x != null && f.y != null && f.w != null && f.h != null)
      return { x: f.x, y: f.y, w: f.w, h: f.h };
    const pad = e.frame.pad != null ? e.frame.pad : 40;
    const xs = e.nodes.map((n) => n.x),
      ys = e.nodes.map((n) => n.y),
      xe = e.nodes.map((n) => n.x + (n.w || 200)),
      ye = e.nodes.map((n) => n.y + (n.h || 64));
    const x = Math.min(...xs) - pad,
      y = Math.min(...ys) - pad;
    return { x, y, w: Math.max(...xe) + pad - x, h: Math.max(...ye) + pad - y };
  }

  // A browser window with a simple landing page: logo, headline, line, email box and button.
  X.browser = {
    enter: "rise",
    css: (p) => `
      .${p}-br { position: relative; border-radius: 20px; background: #0d1018; border: 1.5px solid #2a3042; box-shadow: 0 40px 90px rgba(0,0,0,0.6); overflow: hidden; }
      .${p}-brb { height: 50px; display: flex; align-items: center; gap: 9px; padding: 0 20px; border-bottom: 1px solid #222838; }
      .${p}-brb i { width: 13px; height: 13px; border-radius: 50%; }
      .${p}-url { margin-left: 18px; height: 30px; padding: 0 16px; border-radius: 15px; background: #161b28; font-size: 18px; color: #8a90a2; display: flex; align-items: center; }
      .${p}-pg { height: calc(100% - 50px); box-sizing: border-box; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 24px 32px 36px; }
      .${p}-lg { width: 96px; height: 96px; border-radius: 26px; display: flex; align-items: center; justify-content: center; color: #fff; }
      .${p}-h1 { margin-top: 28px; font-family: "Archivo Black", sans-serif; font-size: 76px; color: #f2f3f7; letter-spacing: -0.02em; }
      .${p}-h2 { margin-top: 10px; font-size: 34px; color: #c9ccd8; }
      .${p}-fm { margin-top: 44px; display: flex; gap: 16px; }
      .${p}-in { width: 340px; height: 64px; border-radius: 32px; background: #161b28; border: 1.5px solid #2f3650; font-size: 22px; color: #6b7186; display: flex; align-items: center; padding: 0 26px; }
      .${p}-bt { height: 64px; padding: 0 34px; border-radius: 32px; background: linear-gradient(90deg, #ff9f43, #ff5c8a 55%, #a78bff); color: #fff; font-size: 24px; font-weight: 700; display: flex; align-items: center; white-space: nowrap; }`,
    markup: (e, p, h) =>
      `<div class="${p}-br" style="width:${e.w || 1200}px;height:${e.h || 640}px"><div class="${p}-brb"><i style="background:#ff5f57"></i><i style="background:#febc2e"></i><i style="background:#28c840"></i><span class="${p}-url code">${h.esc(e.url || "")}</span></div>
        <div class="${p}-pg"><div class="${p}-lg" style="background:${h.color(e.color, "linear-gradient(135deg, #ff9f43, #ff5c8a)")}">${h.icon(e.icon || "post", 56)}</div>
        <div class="${p}-h1">${h.esc(e.title || "")}</div>${e.text ? `<div class="${p}-h2">${h.esc(e.text)}</div>` : ""}
        ${e.button ? `<div class="${p}-fm">${e.input ? `<div class="${p}-in">${h.esc(e.input)}</div>` : ""}<div class="${p}-bt">${h.esc(e.button)}</div></div>` : ""}</div></div>`,
  };

  // Rows of name, explanation and tag: a stack, a feature list, a cost breakdown.
  X.list = {
    css: (p) => `
      .${p}-li { position: absolute; left: 0; height: 74px; border-radius: 12px; background: rgba(21,26,38,0.92); border: 1.5px solid rgba(255,255,255,0.08); display: flex; align-items: center; gap: 22px; padding: 0 24px; white-space: nowrap; opacity: 0; }
      .${p}-li > i { width: 8px; height: 40px; border-radius: 4px; flex: none; }
      .${p}-li b { font-size: 44px; font-weight: 400; padding-top: 4px; min-width: 300px; }
      .${p}-li span { font-size: 26px; color: #c9ccd8; }
      .${p}-li em { margin-left: auto; font-style: normal; font-size: 20px; }`,
    markup: (e, p, h) =>
      e.items
        .map(
          (it, i) =>
            `<div class="${p}-li" data-i="${i}" style="top:${i * (e.gap || 90)}px;width:${e.w || 1300}px"><i style="background:${h.color(it.color, "#4f8cff")}"></i><b class="bebas">${h.esc(it.title)}</b>${it.text ? `<span>${h.esc(it.text)}</span>` : ""}${it.tag ? `<em class="mono" style="color:${h.color(it.color, "#4f8cff")}">${h.esc(it.tag)}</em>` : ""}</div>`,
        )
        .join(""),
    setup: (node, e, c) => {
      const rows = Array.from(node.querySelectorAll(`[data-i]`));
      // a row never squeezes its tag against the edge: widen every row to the widest content
      const need = Math.max(
        ...rows.map((r) => {
          const w = r.style.width;
          r.style.width = "max-content";
          const m = r.offsetWidth;
          r.style.width = w;
          return m;
        }),
      );
      if (need > (e.w || 1300))
        rows.forEach((r) => (r.style.width = `${need + 8}px`));
      const times = e.items.map((it, i) =>
        c.T(it.at, stagger(c, i, e.step != null ? e.step : 0.2)),
      );
      return (t) =>
        rows.forEach((row, i) => {
          const k = c.tw(t, times[i], times[i] + 0.5, c.E.outExpo);
          row.style.opacity = k.toFixed(3);
          row.style.transform = `translateX(${((1 - k) * -40).toFixed(1)}px)`;
        });
    },
  };

  // ---------- second batch ----------

  // The series app's logo (the kit's gradient tile with its mark).
  X.logo = {
    enter: "pop",
    markup: (e) => (window.GLIMPSE ? window.GLIMPSE.logo(e.size || 120) : ""),
  };

  // A semicircle gauge: a red-to-green arc fills and the needle swings to the value.
  X.gauge = {
    css: (p) =>
      `.${p}-gval { position: absolute; font-size: 56px; color: #f2f3f7; white-space: nowrap; }`,
    markup: (e, p, h) => {
      const R = e.r || 310,
        cx = R + 40,
        cy = R + 40;
      const pt = (a, rad) => [
        cx + rad * Math.cos(Math.PI * (1 + a)),
        cy + rad * Math.sin(Math.PI * (1 + a)),
      ];
      const arc = (rad) => {
        const [x0, y0] = pt(0, rad),
          [x1, y1] = pt(1, rad);
        return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${rad} ${rad} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
      };
      const ticks = Array.from({ length: 21 }, (_, k) => {
        const a = Math.PI * (1 + k / 20),
          r0 = R - 50,
          r1 = R - (k % 5 ? 64 : 78);
        return `<line x1="${(cx + r0 * Math.cos(a)).toFixed(1)}" y1="${(cy + r0 * Math.sin(a)).toFixed(1)}" x2="${(cx + r1 * Math.cos(a)).toFixed(1)}" y2="${(cy + r1 * Math.sin(a)).toFixed(1)}" stroke="#4a5068" stroke-width="${k % 5 ? 2 : 4}"/>`;
      }).join("");
      const id = `${p}-gg${e.__i}`;
      const stops =
        e.scale === "risk"
          ? ["#3ddc84", "#ffc857", "#ff4d5e"]
          : ["#ff4d5e", "#ffc857", "#3ddc84"];
      // optional labels around the arc and a red limit line (e.g. a 1.5% threshold)
      const at = (v, rad) => pt(v / 100, rad).map((n) => n.toFixed(1));
      const labels = (e.ticks || [])
        .map((k) => {
          const [x, y] = at(k.value, R + 52);
          return `<text x="${x}" y="${y}" dy="8" text-anchor="middle" font-family="JetBrains Mono" font-size="24" fill="#9aa3b8">${h.esc(k.label)}</text>`;
        })
        .join("");
      const mark = e.mark
        ? (() => {
            const [x0, y0] = at(e.mark.value, R - 40),
              [x1, y1] = at(e.mark.value, R + 34),
              [lx, ly] = at(e.mark.value, R + 70);
            return `<g data-mark><line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" stroke="#ff4d5e" stroke-width="8" stroke-linecap="round" style="filter:drop-shadow(0 0 10px #ff4d5e)"/>${e.mark.label ? `<text x="${lx}" y="${ly}" dy="8" text-anchor="middle" font-family="JetBrains Mono" font-size="26" font-weight="700" fill="#ff6b78">${h.esc(e.mark.label)}</text>` : ""}</g>`;
          })()
        : "";
      const ls = e.labelSize || 40;
      const cap = e.label
        ? `<text x="${cx}" y="${cy + 100 + ls}" text-anchor="middle" font-family="Bebas Neue" font-size="${ls}" letter-spacing="2" fill="#f2f3f7">${h.esc(e.label)}</text>`
        : "";
      return `<svg width="${2 * cx}" height="${cy + 90 + (e.label ? ls + 30 : 0)}" style="overflow:visible"><defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="${stops[0]}"/><stop offset="0.5" stop-color="${stops[1]}"/><stop offset="1" stop-color="${stops[2]}"/></linearGradient></defs>
        <path d="${arc(R)}" fill="none" stroke="#1e2232" stroke-width="54" stroke-linecap="round"/>
        <path data-fill d="${arc(R)}" fill="none" stroke="url(#${id})" stroke-width="54" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>
        ${ticks}${labels}${mark}
        <text x="${cx - R}" y="${cy + 72}" text-anchor="middle" font-family="JetBrains Mono" font-size="22" fill="#8a90a2" letter-spacing="2">${h.esc(e.from || "NOISE")}</text>
        <text x="${cx + R}" y="${cy + 72}" text-anchor="middle" font-family="JetBrains Mono" font-size="22" fill="#8a90a2" letter-spacing="2">${h.esc(e.to || "PROOF")}</text>
        <g data-needle transform="translate(${cx} ${cy}) rotate(-90)"><path d="M-10 0 L0 -${R - 80} L10 0 Z" fill="#f2f3f7"/><circle r="22" fill="#f2f3f7"/><circle r="9" fill="#1e2232"/></g>${cap}</svg>
        ${
          e.showValue === false
            ? ""
            : (() => {
                // the value sits just outside the arc, where the needle lands
                const a = Math.PI * (1 + e.value / 100),
                  vr = R + 80;
                return `<div class="${p}-gval bebas" data-v style="left:${(cx + vr * Math.cos(a)).toFixed(0)}px;top:${(cy + vr * Math.sin(a)).toFixed(0)}px;transform:translate(-50%,-50%)">0%</div>`;
              })()
        }`;
    },
    setup: (node, e, c) => {
      const R = e.r || 310,
        cx = R + 40,
        cy = R + 40;
      const fill = node.querySelector("[data-fill]"),
        needle = node.querySelector("[data-needle]"),
        val = node.querySelector("[data-v]");
      const until = c.T(e.until, c.tIn + 1.6);
      const mark = node.querySelector("[data-mark]");
      const markAt = e.mark && e.mark.at ? c.T(e.mark.at, c.tIn) : null;
      const k0 = (e.start || 0) / 100;
      return (t) => {
        if (mark && markAt != null)
          mark.style.opacity = c.tw(t, markAt, markAt + 0.4).toFixed(3);
        const k =
          k0 +
          c.tw(t, c.tIn + 0.2, Math.max(c.tIn + 0.4, until), c.E.io3) *
            (e.value / 100 - k0);
        // a small settle wobble once it lands
        const after = Math.max(0, t - until);
        const wob =
          t > until ? Math.sin(after * 9) * Math.exp(-after * 4) * 0.02 : 0;
        fill.setAttribute("stroke-dashoffset", (100 - 100 * k).toFixed(2));
        needle.setAttribute(
          "transform",
          `translate(${cx} ${cy}) rotate(${(-90 + 180 * (k + wob)).toFixed(2)})`,
        );
        if (val) val.textContent = `${Math.round(100 * k)}%`;
      };
    },
  };

  // A grid of cartoon avatars (interviewees, users, a crowd), popping in one by one.
  const SKIN = [
    "#f1c27d",
    "#c68642",
    "#8d5524",
    "#e0ac69",
    "#ffdbac",
    "#a0674b",
  ];
  const HAIR = ["#2b1d14", "#5a3a1e", "#111", "#7a4a26", "#d9a441", "#3b2a20"];
  const SHIRT = [
    "#4f8cff",
    "#ff5c8a",
    "#3ddc84",
    "#a78bff",
    "#ff9f43",
    "#22d3ee",
    "#ffc857",
  ];
  const avatar = (p, i, mood, px) => {
    const sk = SKIN[i % 6],
      hr = HAIR[(i * 5 + 1) % 6],
      sh = SHIRT[(i * 3) % 7];
    const mouth =
      mood === "smile"
        ? `<path d="M41 58 Q50 67 59 58" fill="none" stroke="#3a2010" stroke-width="3" stroke-linecap="round"/>`
        : mood === "sad"
          ? `<path d="M41 63 Q50 55 59 63" fill="none" stroke="#3a2010" stroke-width="3" stroke-linecap="round"/>`
          : `<path d="M43 61 L57 61" stroke="#3a2010" stroke-width="3" stroke-linecap="round"/>`;
    const brow =
      mood === "smile"
        ? ""
        : `<path d="M36 40 L45 41 M55 41 L64 40" stroke="#3a2010" stroke-width="2.5" stroke-linecap="round"/>`;
    const cp = `${p}-av${i}${mood}${px}`;
    return `<svg width="${px}" height="${px}" viewBox="0 0 100 100"><circle cx="50" cy="50" r="49" fill="#1d2234"/><clipPath id="${cp}"><circle cx="50" cy="50" r="49"/></clipPath><g clip-path="url(#${cp})">
      <path d="M14 104 C14 78 30 70 50 70 C70 70 86 78 86 104 Z" fill="${sh}"/><circle cx="50" cy="47" r="21" fill="${sk}"/><path d="M28 44 C28 24 72 24 72 44 C66 34 40 32 28 44 Z" fill="${hr}"/>
      <circle cx="42" cy="48" r="2.6" fill="#2a1a10"/><circle cx="58" cy="48" r="2.6" fill="#2a1a10"/>${brow}${mouth}</g></svg>`;
  };
  X.people = {
    markup: (e, p) => {
      const cols = e.cols || 5,
        px = e.size || 108,
        gap = e.gap != null ? e.gap : 20;
      return Array.from({ length: e.count || 20 }, (_, i) => {
        const mood =
          (e.moods && e.moods[i % e.moods.length]) ||
          e.mood ||
          (i % 3 ? "neutral" : "smile");
        return `<div data-i="${i}" style="position:absolute;left:${(i % cols) * (px + gap)}px;top:${Math.floor(i / cols) * (px + gap)}px;opacity:0">${avatar(p, i + (e.seed || 6), mood, px)}</div>`;
      }).join("");
    },
    setup: (node, e, c) => {
      const items = Array.from(node.querySelectorAll(`[data-i]`));
      return (t) =>
        items.forEach((el, i) => {
          const s = stagger(c, i, e.step != null ? e.step : 0.05);
          const k = c.tw(t, s, s + 0.4, c.E.outBack);
          el.style.opacity = c.tw(t, s, s + 0.2).toFixed(3);
          el.style.transform = `scale(${(0.4 + 0.6 * k).toFixed(3)})`;
        });
    },
  };

  // Hand-written sticky notes, slapped on one after another.
  const NOTE_COLORS = ["#ffe58a", "#ffd0a8", "#c9f2a8", "#ffc2d6", "#c8dcff"];
  X.notes = {
    css: (p) => `
      .${p}-stk { position: absolute; width: 150px; min-height: 96px; border-radius: 4px; padding: 8px 10px; font-size: 30px; line-height: 0.95; color: #2a2210; display: flex; align-items: center; justify-content: center; text-align: center; box-shadow: 0 10px 18px rgba(0,0,0,0.45); opacity: 0; }`,
    markup: (e, p, h) =>
      e.items
        .map(
          (n, i) =>
            `<div class="${p}-stk hand" data-i="${i}" style="left:${n.x}px;top:${n.y}px;background:${h.color(n.color, NOTE_COLORS[i % 5])}">${h.esc(n.text)}</div>`,
        )
        .join(""),
    setup: (node, e, c) => {
      const els = Array.from(node.querySelectorAll(`[data-i]`));
      const rot = e.items.map((n) =>
        n.rotate != null ? n.rotate : (c.r() - 0.5) * 12,
      );
      const times = e.items.map((n, i) =>
        c.T(n.at, stagger(c, i, e.step != null ? e.step : 0.15)),
      );
      return (t) =>
        els.forEach((el, i) => {
          const k = c.tw(t, times[i], times[i] + 0.3, c.E.outBack);
          el.style.opacity = c.tw(t, times[i], times[i] + 0.12).toFixed(3);
          el.style.transform = `translateY(${((1 - k) * -40).toFixed(1)}px) rotate(${rot[i].toFixed(2)}deg) scale(${(1.25 - 0.25 * k).toFixed(3)})`;
        });
    },
  };

  // A line chart that draws itself, with a glowing head, axis labels and an optional area fill.
  X["line-chart"] = {
    css: (p) => `
      .${p}-lct { font-size: 26px; white-space: nowrap; }
      .${p}-lcx { position: absolute; font-size: 20px; color: #8a90a2; white-space: nowrap; transform: translateX(-50%); }`,
    markup: (e, p, h) => {
      const W = e.w || 900,
        H = e.h || 360,
        v = e.values,
        max = e.max || Math.max(...v),
        min = e.min != null ? e.min : 0;
      const pts = v.map((y, i) => [
        (i / (v.length - 1)) * W,
        60 + H - ((y - min) / (max - min || 1)) * H,
      ]);
      const d = pts
        .map((q, i) => `${i ? "L" : "M"}${q[0].toFixed(1)} ${q[1].toFixed(1)}`)
        .join(" ");
      const col = h.color(e.color, "#ff9f43");
      return `${e.title ? `<div class="${p}-lct mono" style="color:${h.color(e.titleColor, "#ffcf9a")}">${h.esc(e.title)}</div>` : ""}
        <svg width="${W}" height="${H + 80}" style="position:absolute;left:0;top:0;overflow:visible">
          <defs><linearGradient id="${p}-lg${e.__i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity="0.35"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient>
          <clipPath id="${p}-lc${e.__i}"><rect data-clip x="0" y="0" width="0" height="${H + 80}"/></clipPath></defs>
          <line x1="0" y1="${60 + H}" x2="${W}" y2="${60 + H}" stroke="rgba(255,255,255,0.15)" stroke-width="2"/>
          ${e.area === false ? "" : `<path d="${d} L${W} ${60 + H} L0 ${60 + H} Z" fill="url(#${p}-lg${e.__i})" clip-path="url(#${p}-lc${e.__i})"/>`}
          <path data-line d="${d}" fill="none" stroke="${col}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" style="filter:drop-shadow(0 0 10px ${col})"/>
          <circle data-head r="9" fill="#fff" stroke="${col}" stroke-width="4"/></svg>
        ${(e.labels || []).map((l, i, a) => `<div class="${p}-lcx mono" style="left:${(i / Math.max(1, a.length - 1)) * W}px;top:${H + 76}px">${h.esc(l)}</div>`).join("")}`;
    },
    setup: (node, e, c) => {
      const line = node.querySelector("[data-line]"),
        head = node.querySelector("[data-head]"),
        clip = node.querySelector("[data-clip]");
      const len = line.getTotalLength ? line.getTotalLength() : 1000;
      line.setAttribute("stroke-dasharray", `${len}`);
      const until = c.T(e.until, c.tIn + 2.4);
      return (t) => {
        const k = c.tw(t, c.tIn + 0.2, Math.max(c.tIn + 0.4, until), c.E.io3);
        line.setAttribute("stroke-dashoffset", (len * (1 - k)).toFixed(1));
        const q = line.getPointAtLength
          ? line.getPointAtLength(len * k)
          : { x: 0, y: 0 };
        head.setAttribute("cx", q.x.toFixed(1));
        head.setAttribute("cy", q.y.toFixed(1));
        head.style.opacity = k > 0 ? "1" : "0";
        if (clip) clip.setAttribute("width", q.x.toFixed(1));
      };
    },
  };

  // A matrix of dots that fills up: "11,195 signed up on day one".
  X.dots = {
    markup: (e) => {
      const cols = e.cols || 30,
        n = e.count || 300,
        s = e.size || 10,
        g = e.gap != null ? e.gap : 6;
      return `<svg width="${cols * (s + g)}" height="${Math.ceil(n / cols) * (s + g)}" style="overflow:visible">${Array.from({ length: n }, (_, i) => `<rect data-i="${i}" x="${(i % cols) * (s + g)}" y="${Math.floor(i / cols) * (s + g)}" width="${s}" height="${s}" rx="${s / 4}" fill="#2a3042"/>`).join("")}</svg>`;
    },
    setup: (node, e, c) => {
      const dots = Array.from(node.querySelectorAll(`[data-i]`));
      const on = c.color(e.color, "#ff5c8a");
      const fill = e.fill != null ? e.fill : 1;
      const until = c.T(e.until, c.tIn + 2);
      // colors: lit dots take each share's colour in turn (a waffle chart); off: lit dots switch
      // off one by one, in a fixed shuffled order, over offDur seconds from that beat
      const n = dots.length;
      const offAt = e.off != null ? c.T(e.off, null) : null;
      // a fixed shuffled order (seeded): the order lights go off, and where scattered colours fall
      const order = [];
      if (offAt != null || e.scatter) {
        const r = seeded(e.seed != null ? e.seed : 7);
        const idx = dots.map((_, i) => i);
        for (let i = idx.length - 1; i > 0; i--) {
          const j = Math.floor(r() * (i + 1));
          [idx[i], idx[j]] = [idx[j], idx[i]];
        }
        idx.forEach((d, k) => (order[d] = k));
      }
      const shades = e.colors
        ? dots.map((_, i) => {
            const k = e.scatter ? order[i] : i;
            let acc = 0;
            for (const s of e.colors) {
              acc += s.share;
              if (k < Math.round(acc * n)) return c.color(s.color, on);
            }
            return on;
          })
        : null;
      return (t) => {
        const lit = Math.floor(
          dots.length * fill * c.tw(t, c.tIn + 0.2, until, c.E.io3),
        );
        if (!shades && offAt == null) {
          dots.forEach((d, i) =>
            d.setAttribute("fill", i < lit ? on : "#2a3042"),
          );
          return;
        }
        const dark =
          offAt != null
            ? Math.floor(n * c.tw(t, offAt, offAt + (e.offDur || 2), c.E.lin))
            : 0;
        dots.forEach((d, i) =>
          d.setAttribute(
            "fill",
            i < lit && !(offAt != null && order[i] < dark)
              ? shades
                ? shades[i]
                : on
              : "#2a3042",
          ),
        );
      };
    },
  };

  // A time axis whose marker moves to each stop on cue: OCT 2010 -> DEC 2010 -> APR 2011.
  X.timeline = {
    css: (p) => `
      .${p}-tlx { position: absolute; top: 26px; font-size: 22px; color: #8a90a2; white-space: nowrap; transform: translateX(-50%); }`,
    markup: (e, p, h) => {
      const W = e.w || 1200,
        col = h.color(e.color, "#ff5c8a");
      return `<div style="position:absolute;left:0;top:0;width:${W}px;height:3px;background:#2a3042"></div>
        <div data-fill style="position:absolute;left:0;top:0;width:${W}px;height:3px;background:${col};transform-origin:0 50%;transform:scaleX(0)"></div>
        ${e.stops.map((s, i) => `<div style="position:absolute;left:${(s.pos != null ? s.pos : i / Math.max(1, e.stops.length - 1)) * W - 5}px;top:-4px;width:10px;height:10px;border-radius:50%;background:#2a3042"></div><div class="${p}-tlx mono" data-s="${i}" style="left:${(s.pos != null ? s.pos : i / Math.max(1, e.stops.length - 1)) * W}px">${h.esc(s.label)}</div>`).join("")}
        <div data-dot style="position:absolute;left:-9px;top:-8px;width:18px;height:18px;border-radius:50%;background:${col};box-shadow:0 0 18px ${col}"></div>`;
    },
    setup: (node, e, c) => {
      const W = e.w || 1200,
        n = e.stops.length;
      const pos = e.stops.map((s, i) =>
        s.pos != null ? s.pos : i / Math.max(1, n - 1),
      );
      const times = e.stops.map((s, i) => c.T(s.at, c.tIn + 0.3 + i * 0.8));
      const fill = node.querySelector("[data-fill]"),
        dot = node.querySelector("[data-dot]"),
        labs = Array.from(node.querySelectorAll("[data-s]"));
      return (t) => {
        let x = pos[0];
        for (let i = 1; i < n; i++)
          x +=
            (pos[i] - pos[i - 1]) * c.tw(t, times[i] - 0.5, times[i], c.E.io3);
        fill.style.transform = `scaleX(${x.toFixed(4)})`;
        dot.style.transform = `translateX(${(x * W).toFixed(1)}px)`;
        labs.forEach(
          (l, i) =>
            (l.style.color = t >= times[i] - 0.1 ? "#f2f3f7" : "#8a90a2"),
        );
      };
    },
  };

  // A printed receipt: a kicker, a headline, line items and a total, fed out of a printer slot.
  X.receipt = {
    enter: "fade",
    css: (p) => `
      .${p}-rc { position: relative; padding: 28px 34px 40px; background: #f4f1ea; color: #1a1c24; box-shadow: 0 30px 70px rgba(0,0,0,0.55);
        -webkit-mask-image: linear-gradient(#000, #000), conic-gradient(from -45deg at 50% 100%, #000 90deg, transparent 0); -webkit-mask-size: 100% calc(100% - 14px), 28px 14px; -webkit-mask-position: top, bottom; -webkit-mask-repeat: no-repeat, repeat-x; }
      .${p}-rck { text-align: center; font-size: 22px; letter-spacing: 0.16em; color: #6d6a62; }
      .${p}-ru { text-align: center; font-size: 76px; margin-top: 14px; }
      .${p}-rl { display: flex; justify-content: space-between; font-size: 26px; margin-top: 14px; white-space: nowrap; }
      .${p}-rt { display: flex; justify-content: space-between; margin-top: 22px; padding-top: 16px; border-top: 2px dashed #9a958a; font-size: 50px; }`,
    markup: (e, p, h) => {
      const rows = (e.items || [])
        .map(
          (it) =>
            `<div class="${p}-rl code"><span>${h.esc(it.label)}</span><span>${h.esc(it.value)}</span></div>`,
        )
        .join("");
      // scroll: the lines run upwards in a window `h` tall, looping, with a magnifier gliding over them
      const sc = e.scroll ? (e.scroll === true ? {} : e.scroll) : null;
      const lines = sc
        ? `<div style="position:relative"><div data-rv style="position:relative;height:${sc.h || 560}px;overflow:hidden;-webkit-mask-image:linear-gradient(transparent, #000 12%, #000 86%, transparent)"><div data-rlist>${rows}${rows}</div></div>
          ${e.lens ? `<svg data-lens width="210" height="210" viewBox="-105 -105 210 210" style="position:absolute;left:0;top:0;overflow:visible;opacity:0"><circle r="84" fill="rgba(200,240,255,0.16)" stroke="#5ee0ff" stroke-width="5"/><path d="M-48 -44 A64 64 0 0 1 -6 -66" fill="none" stroke="#fff" stroke-opacity="0.75" stroke-width="5" stroke-linecap="round"/><path d="M60 60 L104 104" stroke="#8a90a8" stroke-width="14" stroke-linecap="round"/></svg>` : ""}</div>`
        : rows;
      return `<div class="${p}-rc" style="width:${e.w || 460}px">${e.kicker ? `<div class="${p}-rck mono">${h.esc(e.kicker)}</div>` : ""}${e.title ? `<div class="${p}-ru bebas">${h.esc(e.title)}</div>` : ""}
        ${lines}
        ${e.total ? `<div class="${p}-rt bebas"><span>${h.esc(e.total.label)}</span><span style="color:${h.color(e.total.color, "#d62436")}">${h.esc(e.total.value)}</span></div>` : ""}</div>`;
    },
    setup: (node, e, c) => {
      const paper = node.firstElementChild;
      const list = node.querySelector("[data-rlist]"),
        view = node.querySelector("[data-rv]"),
        lens = node.querySelector("[data-lens]");
      const sc = e.scroll ? (e.scroll === true ? {} : e.scroll) : {};
      const speed = sc.speed != null ? sc.speed : 90;
      const loop = list ? list.offsetHeight / 2 : 0;
      const lensAt = e.lens
        ? c.T(e.lens === true ? null : e.lens.at, c.tIn + 0.6)
        : 0;
      const vw = view ? view.offsetWidth : 0,
        vh = view ? view.offsetHeight : 0;
      const rows = list
        ? Array.from(list.children).map((el) => ({
            el,
            top: el.offsetTop - list.offsetTop,
            h: el.offsetHeight,
          }))
        : [];
      return (t) => {
        const k = c.tw(t, c.tIn, c.tIn + (e.printDur || 1.6), c.E.out2);
        paper.style.clipPath = `inset(0 0 ${((1 - k) * 100).toFixed(2)}% 0)`;
        paper.style.transform = `translateY(${((1 - k) * -60).toFixed(1)}px)`;
        if (list && loop > 0) {
          const off = (Math.max(0, t - c.tIn) * speed) % loop;
          list.style.transform = `translateY(${(-off).toFixed(1)}px)`;
          // a line crossing the window's edge is faint (the mask fades it out anyway)
          rows.forEach((q) => {
            const y = q.top - off;
            q.el.style.opacity = y < 0 || y + q.h > vh ? "0.3" : "1";
          });
        }
        if (lens) {
          // glides over the lines on a slow figure of eight
          const s = Math.max(0, t - lensAt);
          lens.style.opacity = c.tw(t, lensAt, lensAt + 0.4).toFixed(3);
          lens.style.transform = `translate(${(vw * (0.55 + 0.2 * Math.sin(s * 0.9)) - 105).toFixed(1)}px, ${(vh * (0.5 + 0.22 * Math.sin(s * 1.5 + 0.6)) - 105).toFixed(1)}px)`;
        }
      };
    },
  };

  // A user-story ticket on lined paper; its lines type out on cue.
  X.ticket = {
    enter: "pop",
    css: (p) => `
      .${p}-tk { position: relative; border-radius: 18px; background: #f6f1e4; box-shadow: 0 40px 90px rgba(0,0,0,0.55); overflow: hidden; }
      .${p}-tk .${p}-tm { position: absolute; left: 96px; top: 0; bottom: 0; width: 2px; background: rgba(255,77,94,0.55); }
      .${p}-tk .${p}-tg { position: absolute; right: 26px; top: 16px; font-size: 22px; letter-spacing: 0.2em; color: #9a8f74; }
      .${p}-tk .${p}-tr { position: absolute; left: 122px; font-size: 46px; font-weight: 600; color: #1c1f2a; white-space: nowrap; line-height: 1; }
      .${p}-tk .${p}-tr u { text-decoration: none; color: #a39d8c; }`,
    markup: (e, p, h) => {
      const W = e.w || 1130,
        gap = e.gap || 84,
        H = e.h || 80 + gap * e.lines.length;
      return `<div class="${p}-tk" style="width:${W}px;height:${H}px;background-image:repeating-linear-gradient(0deg, transparent 0, transparent ${gap - 2}px, rgba(79,140,255,0.22) ${gap - 2}px, rgba(79,140,255,0.22) ${gap}px)">
        <div class="${p}-tm"></div>${e.tag ? `<div class="${p}-tg mono">${h.esc(e.tag)}</div>` : ""}
        ${e.lines.map((l, i) => `<div class="${p}-tr" data-i="${i}" style="top:${54 + i * gap}px">${l.pre ? `<u>${h.esc(l.pre)} </u>` : ""}<span></span></div>`).join("")}</div>`;
    },
    setup: (node, e, c) => {
      const rows = Array.from(node.querySelectorAll("[data-i] span"));
      const times = e.lines.map((l, i) => c.T(l.at, c.tIn + 0.4 + i * 1.2));
      return (t) =>
        rows.forEach((s, i) => {
          const text = e.lines[i].text;
          const n = Math.round(
            text.length *
              c.tw(
                t,
                times[i],
                times[i] + Math.max(0.4, text.length * 0.035),
                c.E.lin,
              ),
          );
          s.textContent = text.slice(0, n);
        });
    },
  };

  // A checklist whose boxes tick on cue.
  X.checklist = {
    css: (p) => `
      .${p}-ckh { font-size: 24px; letter-spacing: 0.3em; margin-bottom: 14px; white-space: nowrap; }
      .${p}-ck { height: 60px; border-radius: 14px; background: rgba(21,26,38,0.92); border: 1.5px solid rgba(47,209,197,0.25); display: flex; align-items: center; gap: 20px; padding: 0 22px; font-size: 32px; white-space: nowrap; margin-top: 12px; opacity: 0; color: #e6e8f0; }
      .${p}-ckb { width: 36px; height: 36px; border-radius: 9px; border: 2.5px solid #5b6275; flex: none; position: relative; }
      .${p}-ckb svg { position: absolute; left: -2px; top: -4px; width: 38px; height: 38px; overflow: visible; }`,
    markup: (e, p, h) => {
      const col = h.color(e.color, "#2fd1c5");
      return `<div style="width:${e.w || 1130}px">${e.title ? `<div class="${p}-ckh mono" style="color:${col}">${h.esc(e.title)}</div>` : ""}
        ${e.items.map((it, i) => `<div class="${p}-ck" data-i="${i}"><div class="${p}-ckb"><svg viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.5" fill="none" stroke="${col}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="26" stroke-dashoffset="26"/></svg></div>${h.esc(it.text)}</div>`).join("")}</div>`;
    },
    setup: (node, e, c) => {
      const rows = Array.from(node.querySelectorAll("[data-i]"));
      const times = e.items.map((it, i) =>
        c.T(it.at, stagger(c, i, e.step != null ? e.step : 0.5)),
      );
      return (t) =>
        rows.forEach((row, i) => {
          const k = c.tw(t, times[i] - 0.3, times[i] + 0.2, c.E.outExpo);
          row.style.opacity = k.toFixed(3);
          row.style.transform = `translateY(${((1 - k) * 20).toFixed(1)}px)`;
          row
            .querySelector("path")
            .setAttribute(
              "stroke-dashoffset",
              (
                26 *
                (1 - c.tw(t, times[i] + 0.2, times[i] + 0.5, c.E.out3))
              ).toFixed(1),
            );
        });
    },
  };

  // A pill, a round badge ("VS") or a gradient call-to-action button.
  X.badge = {
    enter: "pop",
    css: (p) => `
      .${p}-bd { display: inline-flex; align-items: center; justify-content: center; gap: 12px; white-space: nowrap; }
      .${p}-bdr { position: absolute; inset: 0; border-radius: 50%; box-sizing: border-box; }`,
    markup: (e, p, h) => {
      const col = h.color(e.color, "#ffc857");
      const size = e.size || 24;
      const blank = !String(e.text).trim();
      if (e.style === "ring") {
        // an outline ring (an alert ring); copies let expanding rings overlap when they repeat
        const x = e.expand || null;
        const n =
          x && x.every
            ? Math.min(6, Math.ceil((x.dur || 1.2) / x.every - 1e-6))
            : 1;
        const S = size * 4,
          bw = Math.max(2, Math.round(size / 8));
        const ring = `<div class="${p}-bdr" data-ring style="border:${bw}px solid ${col};box-shadow:0 0 ${size}px color-mix(in srgb, ${col} 70%, transparent), inset 0 0 ${Math.round(size * 0.7)}px color-mix(in srgb, ${col} 45%, transparent)"></div>`;
        return `<div style="position:relative;width:${S}px;height:${S}px">${ring.repeat(n)}${blank && !e.icon ? "" : `<div class="${p}-bd ${e.font === "sans" ? "" : "bebas"}" style="position:absolute;inset:0;color:${col};font-size:${size * 2}px;padding-top:${blank ? 0 : 6}px">${e.icon ? h.icon(e.icon, size * 2) : ""}${blank ? "" : h.esc(e.text)}</div>`}</div>`;
      }
      const tint = e.style === "circle" && e.color;
      const style =
        e.style === "circle"
          ? `box-sizing:border-box;width:${size * 4}px;height:${size * 4}px;border-radius:50%;background:${tint ? `color-mix(in srgb, ${col} 16%, #0e0c18)` : "#0e0c18"};border:2px solid ${tint ? `color-mix(in srgb, ${col} 70%, transparent)` : "rgba(255,255,255,0.25)"};font-size:${size * 2}px;font-family:'Bebas Neue',sans-serif;padding-top:${blank ? 0 : 6}px;color:${tint ? col : "#f2f3f7"}`
          : e.style === "cta"
            ? `height:${size * 2.7}px;padding:0 ${size * 1.2}px;border-radius:${size * 1.35}px;background:linear-gradient(90deg, #c2410c, #be185d 55%, #6d28d9);color:#fff;font-size:${size * 1.25}px;font-weight:700;box-shadow:0 0 40px rgba(190,24,93,0.45)`
            : `height:${size * 2.1}px;padding:0 ${size * 0.9}px;border-radius:${size * 1.05}px;background:color-mix(in srgb, ${col} 14%, transparent);border:2px solid color-mix(in srgb, ${col} 70%, transparent);color:${col};font-size:${size}px;letter-spacing:0.14em`;
      return `<div class="${p}-bd ${e.font === "sans" ? "" : e.style === "pill" || !e.style ? "mono" : ""}" style="${style}">${e.dot ? `<i style="width:10px;height:10px;border-radius:50%;background:${col};box-shadow:0 0 12px ${col}"></i>` : ""}${e.icon ? h.icon(e.icon, e.style === "circle" && blank ? size * 2 : size * 1.2) : ""}${blank && e.icon ? "" : h.esc(e.text)}</div>`;
    },
    setup: (node, e, c) => {
      if (e.style !== "ring" || !e.expand) return null;
      const rings = Array.from(node.querySelectorAll("[data-ring]"));
      const x = e.expand,
        to = x.to || 3,
        dur = x.dur || 1.2,
        every = x.every || 0;
      const until = x.until != null ? c.T(x.until, null) : null;
      const n = rings.length;
      const bw = Math.max(2, Math.round((e.size || 24) / 8));
      return (t) =>
        rings.forEach((ring, j) => {
          // ring j shows every n-th pulse: pulse k starts at tIn + k * every
          let k = every ? Math.floor((t - c.tIn) / every + 1e-6) : 0;
          if (every) k -= (((k - j) % n) + n) % n;
          const s = c.tIn + k * (every || 0);
          const u = (t - s) / dur;
          const live =
            k >= 0 && t >= s && u <= 1 && (until == null || s < until);
          const sc = 1 + (to - 1) * (live ? c.E.out3(u) : 0);
          ring.style.opacity = live ? Math.pow(1 - u, 1.3).toFixed(3) : "0";
          ring.style.transform = `scale(${sc.toFixed(4)})`;
          // the line stays a hairline as the ring grows (and thins as it fades)
          ring.style.borderWidth = `${((bw * (1.2 - 0.6 * Math.max(0, u))) / sc).toFixed(2)}px`;
        });
    },
  };

  // A framed photo of the series' procedural landscape: a polaroid, a bare image, a feed post or a
  // video frame. It can arrive chunk by chunk, start blurred and sharpen, wear a pixel grid, and
  // carry a label above and a size tag below.
  // A wedding photo: guests either side of a couple under a flowered arch; `hi` marks one guest
  // (0-4, left to right) with a red hat and a red outline.
  const wedding = (w, h, seed, hi) => {
    const BG = [
      "#f6d9c4",
      "#d5e2f0",
      "#f1e3c8",
      "#d8ecd6",
      "#f6d6de",
      "#e4dcf2",
    ];
    const SHIRTS = ["#4f8cff", "#3ddc84", "#a78bff", "#ff9f43", "#2f3a5c"];
    const r = seeded(seed + 3);
    const shirts = SHIRTS.slice();
    for (let i = shirts.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [shirts[i], shirts[j]] = [shirts[j], shirts[i]];
    }
    const u = Math.min(w, h * 1.4) / 100;
    const head = 3.4 * u,
      bw = 7 * u,
      bh = 0.3 * h,
      hy = 0.4 * h;
    const person = (x, body) =>
      `<circle cx="${x.toFixed(1)}" cy="${hy.toFixed(1)}" r="${head.toFixed(1)}" fill="#e9b98c"/>${body}`;
    const guestX = [0.12, 0.23, 0.69, 0.8, 0.91].map((f) => f * w);
    const guests = guestX
      .map((x, i) =>
        person(
          x,
          `<rect x="${(x - bw / 2).toFixed(1)}" y="${(hy + head * 1.3).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="${(bw * 0.4).toFixed(1)}" fill="${shirts[i]}"/>`,
        ),
      )
      .join("");
    const gx = 0.43 * w,
      bx = 0.57 * w;
    const couple =
      person(
        gx,
        `<rect x="${(gx - bw / 2).toFixed(1)}" y="${(hy + head * 1.3).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="${(bw * 0.4).toFixed(1)}" fill="#1c2030"/>`,
      ) +
      person(
        bx,
        `<path d="M${bx.toFixed(1)} ${(hy + head * 1.2).toFixed(1)} L${(bx + bw * 0.95).toFixed(1)} ${(hy + head * 1.3 + bh).toFixed(1)} L${(bx - bw * 0.95).toFixed(1)} ${(hy + head * 1.3 + bh).toFixed(1)} Z" fill="#fff" stroke="#d8d8e0" stroke-width="${(0.4 * u).toFixed(1)}"/>`,
      );
    const ax0 = 0.3 * w,
      ax1 = 0.7 * w,
      atop = 0.2 * h,
      afoot = 0.9 * h,
      aw = Math.max(2, 1.6 * u);
    const arch = `<path d="M${ax0} ${afoot} V${(atop + 0.14 * h).toFixed(1)} Q${ax0} ${atop} ${(w / 2).toFixed(1)} ${atop} Q${ax1} ${atop} ${ax1} ${(atop + 0.14 * h).toFixed(1)} V${afoot}" fill="none" stroke="#c8a46a" stroke-width="${aw.toFixed(1)}"/>${Array.from(
      { length: 7 },
      (_, k) => {
        const a = Math.PI * (1 - k / 6);
        const fx = w / 2 + Math.cos(a) * (ax1 - ax0) * 0.42,
          fy = atop + 0.05 * h - Math.sin(a) * 0.05 * h;
        return `<circle cx="${fx.toFixed(1)}" cy="${fy.toFixed(1)}" r="${(1.8 * u).toFixed(1)}" fill="${["#ff5c8a", "#fff", "#ffc857"][k % 3]}"/>`;
      },
    ).join("")}`;
    let mark = "";
    if (hi != null && guestX[hi] != null) {
      const x = guestX[hi];
      mark = `<g data-hl="translate(${x.toFixed(1)} ${(hy + bh / 2).toFixed(1)})" transform="translate(${x.toFixed(1)} ${(hy + bh / 2).toFixed(1)})" style="opacity:0"><rect x="${(-bw * 0.95).toFixed(1)}" y="${(-bh / 2 - head * 3.2).toFixed(1)}" width="${(bw * 1.9).toFixed(1)}" height="${(bh + head * 4.6).toFixed(1)}" rx="${(bw * 0.5).toFixed(1)}" fill="none" stroke="#ff4d5e" stroke-width="${Math.max(2, 0.9 * u).toFixed(1)}"/><path d="M${(-head * 1.5).toFixed(1)} ${(-bh / 2 - head * 1.1).toFixed(1)} h${(head * 3).toFixed(1)} M${(-head * 0.9).toFixed(1)} ${(-bh / 2 - head * 1.1).toFixed(1)} v${(-head * 1.4).toFixed(1)} h${(head * 1.8).toFixed(1)} v${(head * 1.4).toFixed(1)}" fill="#ff4d5e" stroke="#ff4d5e" stroke-width="${(head * 0.7).toFixed(1)}" stroke-linejoin="round"/></g>`;
    }
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block"><rect width="${w}" height="${h}" fill="${BG[seed % 6]}"/><rect y="${(0.88 * h).toFixed(1)}" width="${w}" height="${(0.12 * h).toFixed(1)}" fill="#000" fill-opacity="0.06"/>${arch}${guests}${couple}${mark}</svg>`;
  };
  X.photo = {
    enter: "pop",
    css: (p) => `
      .${p}-pho { display: flex; flex-direction: column; align-items: center; }
      .${p}-phl { font-size: 24px; letter-spacing: 0.3em; white-space: nowrap; margin-bottom: 16px; }
      .${p}-phf { position: relative; box-shadow: 0 24px 60px rgba(0,0,0,0.5); }
      .${p}-phi { position: relative; overflow: hidden; background: #0d0f16; }
      .${p}-phc { position: absolute; top: 0; bottom: 0; background: #0d0f16; }
      .${p}-phg { position: absolute; inset: 0; background-image: linear-gradient(rgba(255,255,255,0.13) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.13) 1px, transparent 1px); }
      .${p}-phh { display: flex; align-items: center; gap: 10px; height: 46px; padding: 0 4px; font-family: "DM Sans", sans-serif; font-size: 22px; color: #10131d; white-space: nowrap; }
      .${p}-phh i { width: 30px; height: 30px; border-radius: 50%; background: linear-gradient(135deg, #ff9f43, #ff5c8a); }
      .${p}-phh u { text-decoration: none; color: #8a8d98; font-weight: 400; }
      .${p}-phb { display: flex; align-items: center; gap: 14px; height: 50px; padding: 0 6px; color: #10131d; }
      .${p}-php { position: absolute; left: 50%; top: 50%; border-radius: 50%; background: rgba(10,12,20,0.55); border: 3px solid rgba(255,255,255,0.85); transform: translate(-50%,-50%); display: flex; align-items: center; justify-content: center; }
      .${p}-phr { position: absolute; left: 4%; right: 4%; bottom: 5%; height: 6px; border-radius: 3px; background: rgba(255,255,255,0.25); overflow: hidden; }
      .${p}-phr b { position: absolute; left: 0; top: 0; bottom: 0; width: 34%; background: #ff4d5e; }
      .${p}-phm { display: flex; justify-content: space-between; align-items: baseline; height: 70px; border-bottom: 3px solid #1a1c24; margin-bottom: 14px; color: #1a1c24; white-space: nowrap; }
      .${p}-phm b { font-size: 56px; font-weight: 400; letter-spacing: 0.04em; }
      .${p}-phm u { text-decoration: none; font-size: 18px; letter-spacing: 0.2em; color: #6d6a62; }
      .${p}-phk { height: 14px; border-radius: 7px; background: #c9c4b6; margin-top: 12px; }
      .${p}-pht { margin-top: 14px; padding: 4px 16px 0; border-radius: 10px; font-size: 40px; line-height: 1.15; white-space: nowrap; }`,
    markup: (e, p, h) => {
      const W = e.w || 280,
        H = e.h || W,
        fr = e.frame || "polaroid";
      const pad =
        fr === "polaroid"
          ? Math.max(4, Math.round(W * 0.035))
          : fr === "post"
            ? 16
            : fr === "video"
              ? 4
              : fr === "magazine"
                ? 26
                : 0;
      const iw = W - pad * 2,
        ih =
          fr === "post"
            ? H - pad - 46 - 50
            : fr === "magazine"
              ? H - pad * 2 - 84 - 92
              : H - pad * 2;
      const art =
        e.subject === "wedding"
          ? wedding(iw, ih, e.seed || 0, e.highlight)
          : window.GLIMPSE
            ? window.GLIMPSE.art(
                e.seed == null ? 5 : e.seed,
                iw,
                ih,
                `${p}p${e.__i}`,
              )
            : "";
      const n = e.chunks || 8;
      const chunks = e.fill
        ? Array.from(
            { length: n },
            (_, i) =>
              `<div class="${p}-phc" data-c="${i}" style="left:${((i / n) * 100).toFixed(3)}%;width:${(100 / n + 0.2).toFixed(3)}%"></div>`,
          ).join("")
        : "";
      const glow = e.glow
        ? `,0 0 0 3px ${h.color(e.glow)},0 0 46px ${h.color(e.glow)}`
        : "";
      const frame =
        fr === "post"
          ? `background:#f4f1ea;padding:0 ${pad}px;border-radius:16px`
          : fr === "magazine"
            ? `background:#f4f1ea;padding:${pad}px;border-radius:6px`
            : fr === "video"
              ? `background:#151826;padding:${pad}px;border-radius:14px;border:2px solid #3a4058`
              : fr === "polaroid"
                ? `background:#f4f1ea;padding:${pad}px;border-radius:${Math.max(3, pad * 0.5)}px`
                : `border-radius:10px;overflow:hidden`;
      const heart = `<svg width="26" height="26" viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.2 0 3.6 1.3 5.3 3.2 1.7-1.9 3.1-3.2 5.3-3.2 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z" fill="#ff5c8a"/></svg>`;
      const play = Math.round(Math.min(iw, ih) * 0.22);
      return `<div class="${p}-pho" style="width:${W}px">
        ${e.label ? `<div class="${p}-phl mono" style="color:${h.color(e.labelColor, "#e6e8f0")}">${h.esc(e.label)}</div>` : ""}
        <div class="${p}-phf" style="${frame};box-shadow:0 24px 60px rgba(0,0,0,0.5)${glow}">
          ${fr === "magazine" ? `<div class="${p}-phm"><b class="bebas">${h.esc(e.title || "MAGAZINE")}</b><u class="mono">${h.esc(e.kicker || "")}</u></div>` : ""}
          ${fr === "post" ? `<div class="${p}-phh"><i></i><b>${h.esc(e.user || "mira.lens")}</b><u>· just now</u></div>` : ""}
          <div class="${p}-phi" data-img style="width:${iw}px;height:${ih}px;border-radius:${fr === "none" ? 10 : fr === "video" ? 10 : 3}px">
            <div data-art>${art}</div>${e.grid ? `<div class="${p}-phg" style="background-size:${Math.max(6, Math.round(iw / 24))}px ${Math.max(6, Math.round(iw / 24))}px"></div>` : ""}${chunks}
            ${e.play ? `<div class="${p}-php" style="width:${play}px;height:${play}px"><svg width="${play * 0.42}" height="${play * 0.42}" viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5Z" fill="#fff"/></svg></div><div class="${p}-phr"><b></b></div>` : ""}
          </div>
          ${fr === "post" ? `<div class="${p}-phb">${heart}${h.icon("chat", 26, 1.8)}</div>` : ""}
          ${fr === "magazine" ? `<div style="padding-top:8px"><div class="${p}-phk" style="width:92%;background:#1a1c24;height:18px"></div><div class="${p}-phk" style="width:70%"></div><div class="${p}-phk" style="width:84%"></div></div>` : ""}
        </div>
        ${e.tag ? `<div class="${p}-pht bebas" data-tag style="color:${h.color(e.tagColor, "#ffc857")};border:2px solid ${h.color(e.tagColor, "#ffc857")};background:color-mix(in srgb, ${h.color(e.tagColor, "#ffc857")} 12%, #0e0c18)">${h.esc(e.tag)}</div>` : ""}
      </div>`;
    },
    setup: (node, e, c) => {
      const img = node.querySelector("[data-art]");
      const tag = node.querySelector("[data-tag]");
      const chunks = Array.from(node.querySelectorAll("[data-c]"));
      const n = chunks.length;
      const blurAt = e.blur != null ? c.T(e.blur, c.tIn + 1) : null;
      const blurPx = Math.max(6, (e.w || 280) * 0.06);
      const tagAt = c.T(e.tagAt, c.tIn + 0.3);
      const hl = node.querySelector("[data-hl]");
      const hlAt = c.T(e.highlightAt, c.tIn + 0.4);
      // fill keyframes: an anchor (fill completely by then) or [{ at, to }]
      const keys = e.fill
        ? (Array.isArray(e.fill) ? e.fill : [{ at: e.fill, to: 1 }]).map(
            (k) => ({
              t: c.T(k.at, c.tIn + 1),
              to: k.to == null ? 1 : k.to,
            }),
          )
        : [];
      const fillAt = (t) => {
        let v = 0,
          from = c.tIn;
        for (const k of keys) {
          // each level is reached on its beat, moving steadily from the previous beat
          v = v + (k.to - v) * c.tw(t, from, k.t, c.E.lin);
          from = k.t;
        }
        return v;
      };
      return (t) => {
        if (img && blurAt != null) {
          const b = blurPx * (1 - c.tw(t, blurAt - 0.2, blurAt + 0.5, c.E.io3));
          img.style.filter =
            b > 0.05 ? `blur(${b.toFixed(2)}px) saturate(1.15)` : "none";
          img.style.transform = `scale(${(1 + (b / blurPx) * 0.08).toFixed(3)})`;
        }
        if (n) {
          const k = fillAt(t) * n;
          chunks.forEach(
            (ch, i) =>
              (ch.style.opacity = (1 - Math.max(0, Math.min(1, k - i))).toFixed(
                3,
              )),
          );
        }
        if (tag) tag.style.opacity = c.tw(t, tagAt, tagAt + 0.3).toFixed(3);
        if (hl) {
          // the marked guest: a red hat drops on and a red outline pops around them
          const k = c.tw(t, hlAt, hlAt + 0.35, c.E.outBack);
          hl.style.opacity = Math.min(1, k * 1.5).toFixed(3);
          hl.setAttribute(
            "transform",
            `${hl.dataset.hl} scale(${(0.7 + 0.3 * Math.min(1.1, k)).toFixed(3)})`,
          );
        }
      };
    },
  };

  // A dotted world map with pins (a data centre, warehouses, people, dots), arcs that carry
  // packets between pins, and an optional wave of lit nodes spreading from the first pin.
  X["world-map"] = {
    enter: "fade",
    css: (p) => `
      .${p}-wmap { position: relative; }
      .${p}-wmap svg { position: absolute; left: 0; top: 0; overflow: visible; }
      .${p}-wmapl { position: absolute; transform: translate(-50%, 0); height: 34px; padding: 0 14px; border-radius: 8px; display: flex; align-items: center; font-size: 19px; letter-spacing: 0.2em; white-space: nowrap; }`,
    markup: (e, p, h) => {
      const W = e.w || 1600,
        H = e.h || 620,
        id = `${p}w${e.__i}`;
      const PX = (lon) => ((lon + 180) / 360) * W,
        PY = (lat) => ((75 - lat) / 130) * H;
      const BL = WORLD_BL;
      const land = (lon, lat) =>
        BL.some(
          ([a, b, rx, ry]) => ((lon - a) / rx) ** 2 + ((lat - b) / ry) ** 2 < 1,
        );
      const step = e.dot || Math.max(8, Math.round(W / 106));
      const dots = [];
      for (let y = step / 2; y < H; y += step)
        for (let x = step / 2; x < W; x += step) {
          const lon = (x / W) * 360 - 180,
            lat = 75 - (y / H) * 130;
          if (land(lon, lat)) dots.push([x, y]);
        }
      e.__dots = dots;
      const pins = (e.pins || []).map((q) => [PX(q.lon), PY(q.lat)]);
      e.__pins = pins;
      const dotCol = h.color(e.color, "#8f9bd8");
      const arcD = (a, b, lift) => {
        const mx = (a[0] + b[0]) / 2,
          my = (a[1] + b[1]) / 2 - lift;
        return {
          d: `M${a[0].toFixed(1)} ${a[1].toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`,
          c: [mx, my],
        };
      };
      e.__arcs = (e.arcs || []).map((a) => {
        const A = pins[a.from] || [0, 0],
          B = pins[a.to] || [0, 0];
        const near = a.style === "near";
        return {
          ...arcD(
            A,
            B,
            a.lift != null
              ? a.lift
              : near
                ? 0
                : 60 + Math.abs(B[0] - A[0]) * 0.12,
          ),
          A,
          B,
          near,
        };
      });
      const pin = (q, i) => {
        const [x, y] = pins[i];
        const col = h.color(
          q.color,
          q.kind === "datacenter"
            ? "#ff4d5e"
            : q.kind === "person"
              ? "#ffc857"
              : "#22d3ee",
        );
        let g = "";
        if (q.kind === "datacenter")
          g = `<circle r="66" fill="${col}" fill-opacity="0.16"/><rect x="-30" y="-32" width="60" height="64" rx="12" fill="#1a0c14" stroke="${col}" stroke-width="3"/>${[-22, -5, 12].map((yy) => `<rect x="-19" y="${yy}" width="38" height="11" rx="3" fill="${col}" fill-opacity="0.6"/>`).join("")}`;
        else if (q.kind === "warehouse")
          g = `<circle r="40" fill="${col}" fill-opacity="0.18"/><g transform="translate(-26 0)"><path d="M0 -18 L24 -36 L48 -18 L48 10 L0 10 Z" fill="#102a3a" stroke="${col}" stroke-width="3" stroke-linejoin="round"/><rect x="16" y="-6" width="16" height="16" fill="${col}" fill-opacity="0.5"/>
            <rect x="30" y="-58" width="40" height="50" rx="6" fill="#0d1022" stroke="#6f7690" stroke-width="2"/>${q.sign ? `<text x="50" y="-19" text-anchor="middle" font-family="Instrument Serif, serif" font-style="italic" font-size="40" fill="url(#${id}g)">${h.esc(q.sign)}</text>` : `<rect x="38" y="-46" width="24" height="5" rx="2.5" fill="${col}" fill-opacity="0.7"/><rect x="38" y="-36" width="16" height="5" rx="2.5" fill="${col}" fill-opacity="0.45"/><rect x="38" y="-26" width="20" height="5" rx="2.5" fill="${col}" fill-opacity="0.45"/>`}</g>`;
        else if (q.kind === "person")
          g = `<circle r="34" fill="${col}" fill-opacity="0.18"/><circle r="20" fill="#2a1c00" stroke="${col}" stroke-width="3"/><circle cy="-5" r="6" fill="${col}"/><path d="M-10 11 Q0 -1 10 11" fill="${col}"/>`;
        else
          g = `<circle r="18" fill="${col}" fill-opacity="0.2"/><circle r="7" fill="${col}"/>`;
        return `<g data-pin="${i}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" opacity="0">${g}</g>`;
      };
      const labels = (e.pins || [])
        .map((q, i) => {
          if (!q.label) return "";
          const col = h.color(
            q.labelColor,
            q.kind === "datacenter"
              ? "#ff4d5e"
              : q.kind === "person"
                ? "#ffc857"
                : "#22d3ee",
          );
          const [x, y] = pins[i];
          const dy =
            q.labelDy != null ? q.labelDy : q.kind === "datacenter" ? 46 : -84;
          return `<div class="${p}-wmapl mono" data-lab="${i}" style="left:${(x + (q.labelDx || 0)).toFixed(1)}px;top:${(y + dy).toFixed(1)}px;color:${col};border:2px solid color-mix(in srgb, ${col} 70%, transparent);background:color-mix(in srgb, ${col} 14%, #0b0d18);opacity:0">${h.esc(q.label)}</div>`;
        })
        .join("");
      return `<div class="${p}-wmap" style="width:${W}px;height:${H}px"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
        <defs><linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff9f43"/><stop offset="0.55" stop-color="#ff5c8a"/><stop offset="1" stop-color="#a78bff"/></linearGradient></defs>
        <g>${dots.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(step * 0.18).toFixed(2)}" fill="${dotCol}" fill-opacity="0.38"/>`).join("")}</g>
        <g data-lights></g>
        ${e.__arcs.map((a, i) => `<path data-arc="${i}" d="${a.d}" fill="none" stroke="${h.color((e.arcs[i] || {}).color, a.near ? "#3ddc84" : "#ff8a96")}" stroke-width="${a.near ? 5 : 3}" ${a.near ? 'stroke-linecap="round"' : 'stroke-dasharray="8 10"'} opacity="0"/><circle data-pk="${i}" r="7" fill="${h.color((e.arcs[i] || {}).color, a.near ? "#c9f7dc" : "#ff8a96")}" opacity="0"/>`).join("")}
        ${(e.pins || []).map(pin).join("")}
      </svg>${labels}</div>`;
    },
    setup: (node, e, c) => {
      const pins = Array.from(node.querySelectorAll("[data-pin]"));
      const labs = Array.from(node.querySelectorAll("[data-lab]"));
      const arcs = Array.from(node.querySelectorAll("[data-arc]"));
      const pks = Array.from(node.querySelectorAll("[data-pk]"));
      const pt = (e.pins || []).map((q, i) => c.T(q.at, c.tIn + 0.3 + i * 0.2));
      const at = (e.arcs || []).map((a, i) =>
        c.T(a.at, c.tIn + 0.6 + i * 0.25),
      );
      const out = (e.arcs || []).map((a) =>
        a.out != null ? c.T(a.out, 1e9) : 1e9,
      );
      const pout = (e.pins || []).map((q) =>
        q.out != null ? c.T(q.out, 1e9) : 1e9,
      );
      // the lights: a share of land dots, lit as a wave from the first pin
      const lg = node.querySelector("[data-lights]");
      const lightAt = e.lights != null ? c.T(e.lights, c.tIn + 1) : null;
      let lights = [];
      if (lightAt != null && lg) {
        const o = e.__pins[0] || [0, 0];
        const W = e.w || 1600;
        lights = e.__dots
          .filter(() => c.r() < 0.3)
          .map(([x, y]) => ({
            x,
            y,
            d: Math.hypot(x - o[0], y - o[1]) / (W / 3),
          }));
        lg.innerHTML = lights
          .map(
            (l) =>
              `<circle cx="${l.x.toFixed(1)}" cy="${l.y.toFixed(1)}" r="${Math.max(3, (W / 106) * 0.3).toFixed(1)}" fill="#7ff0ff" opacity="0"/>`,
          )
          .join("");
      }
      const lnodes = lg ? Array.from(lg.children) : [];
      const bez = (a, m, b, u) => [
        (1 - u) * (1 - u) * a[0] + 2 * (1 - u) * u * m[0] + u * u * b[0],
        (1 - u) * (1 - u) * a[1] + 2 * (1 - u) * u * m[1] + u * u * b[1],
      ];
      return (t) => {
        pins.forEach((g, i) => {
          const k =
            c.tw(t, pt[i], pt[i] + 0.45, c.E.outBack) *
            (1 - c.tw(t, pout[i], pout[i] + 0.4));
          g.setAttribute(
            "opacity",
            Math.max(0, Math.min(1, k * 1.4)).toFixed(3),
          );
          const [x, y] = e.__pins[i];
          g.setAttribute(
            "transform",
            `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(0.6 + 0.4 * Math.max(0, k)).toFixed(3)})`,
          );
        });
        labs.forEach((l) => {
          const i = +l.dataset.lab;
          const k =
            c.tw(t, pt[i] + 0.25, pt[i] + 0.6) *
            (1 - c.tw(t, pout[i], pout[i] + 0.4));
          l.style.opacity = k.toFixed(3);
        });
        arcs.forEach((a, i) => {
          const k =
            c.tw(t, at[i], at[i] + 0.5) * (1 - c.tw(t, out[i], out[i] + 0.4));
          a.setAttribute("opacity", (k * 0.9).toFixed(3));
          const A = e.__arcs[i];
          const u = t < at[i] ? 0 : ((t - at[i]) / (A.near ? 0.9 : 1.6)) % 1;
          const [x, y] = bez(A.A, A.c, A.B, u);
          pks[i].setAttribute("cx", x.toFixed(1));
          pks[i].setAttribute("cy", y.toFixed(1));
          pks[i].setAttribute(
            "opacity",
            (k * Math.sin(Math.PI * u)).toFixed(3),
          );
        });
        if (lightAt != null)
          lnodes.forEach((n, i) => {
            const k = c.tw(
              t,
              lightAt + lights[i].d,
              lightAt + lights[i].d + 0.35,
            );
            n.setAttribute(
              "opacity",
              (k * (0.55 + 0.35 * Math.sin(t * 2 + i))).toFixed(3),
            );
          });
      };
    },
  };

  // Kit wrappers: the series' own notification, phone screens, iceberg and skyline.
  X.notification = {
    enter: "drop",
    markup: (e) =>
      window.NOTIF
        ? window.NOTIF.html({
            app: e.app || "Glimpse",
            title: e.title,
            body: e.body,
            when: e.when,
            icon: e.icon,
            tone: e.tone,
          }).replace('class="nt', 'style="position:relative" class="nt')
        : "",
  };
  X["app-phone"] = {
    enter: "rise",
    markup: (e, p, h) => {
      if (!window.GLIMPSE) return "";
      const screen = window.GLIMPSE.phone(e.screen || "feed", {
        id: `${p}ph${e.__i}`,
        seed: e.seed,
        likes: e.likes,
        live: e.live,
        glitch: e.glitch,
        btn: e.button,
      });
      // a stalled download: the screen dims, a spinner turns and a size ("40 MB") sits under it
      const stall = e.stall
        ? `<div data-stall style="position:absolute;left:9px;top:9px;width:282px;height:602px;border-radius:36px;background:rgba(5,6,10,0.82);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;opacity:0;z-index:9"><svg width="96" height="96" viewBox="-48 -48 96 96"><circle r="38" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="8"/><path data-spin d="M0 -38 A38 38 0 0 1 38 0" fill="none" stroke="#ff9f43" stroke-width="8" stroke-linecap="round"/></svg><div class="bebas" style="font-size:64px;line-height:1;color:#fff">${h.esc(e.stall.text || "40 MB")}</div>${e.stall.label ? `<div class="mono" style="font-size:14px;color:#b9bdcc;letter-spacing:0.14em">${h.esc(e.stall.label)}</div>` : ""}</div>`
        : "";
      // an orange call-to-action button at the foot of the screen
      const cta = e.cta
        ? `<div data-cta style="position:absolute;left:30px;bottom:78px;width:240px;height:50px;border-radius:25px;background:linear-gradient(90deg,#ff9f43,#ff7a1a);color:#2a1200;font-weight:700;font-size:20px;display:flex;align-items:center;justify-content:center;box-shadow:0 10px 30px rgba(255,122,26,0.45);opacity:0;z-index:8">${h.esc(e.cta.text)}</div>`
        : "";
      // a singer on a lit stage over the screen: a handle and followers, side counts and a caption bar
      const sg = e.singer
        ? `<div data-sg style="position:absolute;left:9px;top:9px;width:282px;height:602px;border-radius:36px;overflow:hidden;background:linear-gradient(180deg,#1a1240,#0b0a1c 72%);z-index:7;opacity:0;font-family:'DM Sans',sans-serif;color:#fff">
          <div style="position:absolute;left:50%;top:70px;width:270px;height:540px;margin-left:-135px;background:linear-gradient(180deg,rgba(190,160,255,0.5),rgba(190,160,255,0) 88%);clip-path:polygon(40% 0,60% 0,100% 100%,0 100%)"></div>
          <svg viewBox="0 0 282 602" width="282" height="602" style="position:absolute;left:0;top:0"><defs><linearGradient id="${p}sgg${e.__i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9b7bff"/><stop offset="1" stop-color="#5b3fd0"/></linearGradient></defs>
            <circle cx="141" cy="236" r="48" fill="url(#${p}sgg${e.__i})"/><path d="M36 602 C 36 440, 88 366, 141 366 C 194 366, 246 440, 246 602 Z" fill="url(#${p}sgg${e.__i})"/>
            <path d="M141 322 V404" stroke="#1a1240" stroke-width="7" stroke-linecap="round"/><circle cx="141" cy="318" r="9" fill="#d8d3ee"/></svg>
          <div style="position:absolute;left:34px;top:48px;display:flex;align-items:center;gap:8px;font-weight:700;font-size:17px"><i style="width:22px;height:22px;border-radius:7px;background:linear-gradient(135deg,#ff9f43,#ff5c8a);display:block"></i>${h.esc(e.singer.handle || "@nova.sings")}<b style="width:17px;height:17px;border-radius:50%;background:#3b82f6;font-size:11px;line-height:17px;text-align:center">✓</b></div>
          <div style="position:absolute;left:34px;top:78px;font-family:'JetBrains Mono',monospace;font-size:12px;letter-spacing:0.14em;color:#c9c3ee">${h.esc(e.singer.followers || "48M FOLLOWERS")}</div>
          <div style="position:absolute;right:14px;top:210px;display:flex;flex-direction:column;gap:18px;align-items:center;font-size:13px;font-weight:700"><div>♥<br/>1.2K</div><div>▭<br/>340</div><div>➦<br/><span data-sgn>${h.esc(e.singer.shares ? "0" : "1")}</span></div></div>
          ${e.singer.caption ? `<div data-sgc style="position:absolute;left:18px;right:18px;bottom:64px;padding:10px 14px;border-radius:14px;background:rgba(10,8,28,0.9);border:1.5px solid rgba(255,255,255,0.18);font-size:19px;line-height:1.25;font-weight:600;opacity:0">${h.esc(e.singer.caption)}</div>` : ""}
        </div>`
        : "";
      return `<div style="position:relative;transform:scale(${e.scale || 1});transform-origin:0 0">${screen}${stall}${cta}${sg}</div>`;
    },
    setup: (node, e, c) => {
      const stall = node.querySelector("[data-stall]"),
        spin = node.querySelector("[data-spin]"),
        cta = node.querySelector("[data-cta]"),
        sgEl = node.querySelector("[data-sg]"),
        sgc = node.querySelector("[data-sgc]"),
        sgn = node.querySelector("[data-sgn]");
      const sgIn = e.singer ? c.tIn : 0,
        sgCap =
          e.singer && e.singer.captionAt ? c.T(e.singer.captionAt, null) : 0,
        shA =
          e.singer && e.singer.shares ? c.T(e.singer.shares.at, c.tIn + 1) : 0,
        shB =
          e.singer && e.singer.shares && e.singer.shares.until
            ? c.T(e.singer.shares.until, shA + 2)
            : shA + 2;
      const sAt = e.stall ? c.T(e.stall.at, c.tIn + 1) : 0,
        sOut = e.stall && e.stall.until ? c.T(e.stall.until, null) : null,
        cAt = e.cta ? c.T(e.cta.at, c.tIn + 1) : 0;
      return (t) => {
        if (sgEl) {
          sgEl.style.opacity = c.tw(t, sgIn, sgIn + 0.4).toFixed(3);
          if (sgc) sgc.style.opacity = c.tw(t, sgCap, sgCap + 0.4).toFixed(3);
          if (sgn && e.singer.shares) {
            const v = e.singer.shares.to * c.tw(t, shA, shB, c.E.out3);
            const txt =
              v >= 1e6
                ? `${(v / 1e6).toFixed(1)}M`
                : v >= 1e3
                  ? `${(v / 1e3).toFixed(1)}K`
                  : String(Math.round(v));
            if (sgn.textContent !== txt) sgn.textContent = txt;
          }
        }
        if (stall) {
          let a = c.tw(t, sAt, sAt + 0.3);
          if (sOut != null) a *= 1 - c.tw(t, sOut, sOut + 0.3);
          stall.style.opacity = a.toFixed(3);
          spin.setAttribute(
            "transform",
            `rotate(${((t * 400) % 360).toFixed(1)})`,
          );
        }
        if (cta) {
          const k = c.tw(t, cAt, cAt + 0.4, c.E.outBack);
          cta.style.opacity = Math.min(1, Math.max(0, k) * 2).toFixed(3);
          cta.style.transform = `scale(${(0.8 + 0.2 * Math.max(0, k)).toFixed(3)})`;
        }
      };
    },
  };
  // A round vault door (radius R, centred on 0 0), for the vault element and the iceberg's core:
  // a housing, an interior with shelves (seen while the door is open), a gold-rimmed door with
  // bolts, a three-spoke handle and a cyan dial, and an optional ring of cipher characters.
  const CIPHER = "x9$Kq2#vB7·mZ4!pR8&amp;tL1%wY6·Hc3@nF5*eJ0·";
  const vaultG = (q, R, ring) => {
    const f = (v) => (+v).toFixed(1);
    const bolts = Array.from({ length: 16 }, (_, k) => {
      const a = (k / 16) * Math.PI * 2;
      return `<circle cx="${f(Math.cos(a) * R * 0.83)}" cy="${f(Math.sin(a) * R * 0.83)}" r="${f(R * 0.03)}" fill="url(#${q}-vk)"/>`;
    }).join("");
    const ticks = Array.from({ length: 36 }, (_, k) => {
      const a = (k / 36) * Math.PI * 2,
        r0 = R * (k % 3 ? 0.27 : 0.22);
      return `<line x1="${f(Math.cos(a) * r0)}" y1="${f(Math.sin(a) * r0)}" x2="${f(Math.cos(a) * R * 0.3)}" y2="${f(Math.sin(a) * R * 0.3)}"/>`;
    }).join("");
    const spokes = [-90, 30, 150]
      .map((d) => {
        const a = (d * Math.PI) / 180,
          x = Math.cos(a) * R * 0.56,
          y = Math.sin(a) * R * 0.56;
        return `<line x1="0" y1="0" x2="${f(x)}" y2="${f(y)}" stroke="#c9ccd8" stroke-width="${f(R * 0.06)}"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(R * 0.075)}" fill="url(#${q}-vk)"/>`;
      })
      .join("");
    const shelf = (y) =>
      `<rect x="${f(-R * 0.52)}" y="${f(y)}" width="${f(R * 1.04)}" height="${f(R * 0.035)}" rx="${f(R * 0.017)}" fill="#24506a"/>`;
    const boxes = [-0.33, 0, 0.33]
      .flatMap((x) =>
        [-0.46, -0.18].map(
          (y) =>
            `<rect x="${f((x - 0.12) * R)}" y="${f(y * R)}" width="${f(R * 0.24)}" height="${f(R * 0.15)}" rx="${f(R * 0.03)}" fill="none" stroke="#22d3ee" stroke-width="${f(R * 0.014)}"/>`,
        ),
      )
      .join("");
    const rr = R * 1.22;
    const ringG = ring
      ? `<g data-vring><circle r="${f(R * 1.36)}" fill="none" stroke="#22d3ee" stroke-opacity="0.45" stroke-width="${f(Math.max(1.5, R * 0.008))}" stroke-dasharray="${f(R * 0.02)} ${f(R * 0.03)}"/><path id="${q}-vr" d="M0 ${f(-rr)} A${f(rr)} ${f(rr)} 0 1 1 -0.1 ${f(-rr)}" fill="none"/><text style="opacity:1;white-space:normal" font-family="JetBrains Mono" font-size="${f(R * 0.085)}" fill="#22d3ee" fill-opacity="0.85" letter-spacing="${f(R * 0.012)}"><textPath href="#${q}-vr">${CIPHER.repeat(5)}</textPath></text></g>`
      : "";
    return `<defs><linearGradient id="${q}-vg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset="0.5" stop-color="#d9a032"/><stop offset="1" stop-color="#f6c862"/></linearGradient><radialGradient id="${q}-vd" cx="0.38" cy="0.32" r="0.8"><stop offset="0" stop-color="#5a6284"/><stop offset="1" stop-color="#262b40"/></radialGradient><radialGradient id="${q}-vi" cx="0.5" cy="0.45" r="0.6"><stop offset="0" stop-color="#1b5563"/><stop offset="1" stop-color="#0b1d26"/></radialGradient><radialGradient id="${q}-vk" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#ffe7a0"/><stop offset="1" stop-color="#d49a2a"/></radialGradient></defs>
      ${ringG}<ellipse cx="0" cy="${f(R * 1.1)}" rx="${f(R * 0.85)}" ry="${f(R * 0.06)}" fill="#000" fill-opacity="0.35"/>
      <circle r="${f(R * 1.04)}" fill="#141826" stroke="#353c58" stroke-width="${f(R * 0.035)}"/>
      <circle r="${f(R * 0.86)}" fill="url(#${q}-vi)"/>${shelf(-R * 0.26)}${shelf(R * 0.02)}${shelf(R * 0.3)}${boxes}
      <rect x="${f(-R * 1.1)}" y="${f(-R * 0.38)}" width="${f(R * 0.14)}" height="${f(R * 0.2)}" rx="${f(R * 0.03)}" fill="#3a4260" stroke="#59628a" stroke-width="2"/><rect x="${f(-R * 1.1)}" y="${f(R * 0.18)}" width="${f(R * 0.14)}" height="${f(R * 0.2)}" rx="${f(R * 0.03)}" fill="#3a4260" stroke="#59628a" stroke-width="2"/>
      <g data-door><circle r="${f(R * 0.93)}" fill="url(#${q}-vd)" stroke="url(#${q}-vg)" stroke-width="${f(R * 0.075)}"/><circle r="${f(R * 0.72)}" fill="none" stroke="#fff" stroke-opacity="0.12" stroke-width="${f(Math.max(1, R * 0.006))}"/>${bolts}<g data-vhandle>${spokes}</g><circle r="${f(R * 0.33)}" fill="#0d1220" stroke="#22d3ee" stroke-width="${f(R * 0.025)}"/><g data-vdial stroke="#22d3ee" stroke-width="${f(Math.max(1, R * 0.012))}">${ticks}<path d="M0 ${f(R * 0.2)} l${f(-R * 0.04)} ${f(R * 0.07)} h${f(R * 0.08)} Z" fill="#22d3ee" stroke="none"/></g><circle r="${f(R * 0.1)}" fill="url(#${q}-vk)"/><circle r="${f(R * 0.035)}" fill="#0d1220"/></g>`;
  };
  // The vault's motion: from `closeAt` the door swings shut on its hinge, then the handle spins
  // and the dial turns; the cipher ring (if any) drifts round all the time.
  const vaultMotion = (node, R, closeAt, c) => {
    const door = node.querySelector("[data-door]"),
      handle = node.querySelector("[data-vhandle]"),
      dial = node.querySelector("[data-vdial]"),
      ring = node.querySelector("[data-vring]");
    return (t) => {
      let sx = 1,
        hr = 0,
        dr = 0;
      if (closeAt != null) {
        sx = 0.13 + 0.87 * c.tw(t, closeAt, closeAt + 0.8, c.E.io3);
        hr = 360 * c.tw(t, closeAt + 0.8, closeAt + 1.7, c.E.io3);
        dr = -240 * c.tw(t, closeAt + 0.9, closeAt + 1.9, c.E.io3);
      }
      door.setAttribute(
        "transform",
        `translate(${(-R * 0.93).toFixed(1)} 0) scale(${sx.toFixed(3)} 1) translate(${(R * 0.93).toFixed(1)} 0)`,
      );
      handle.setAttribute("transform", `rotate(${hr.toFixed(1)})`);
      dial.setAttribute("transform", `rotate(${dr.toFixed(1)})`);
      if (ring)
        ring.setAttribute("transform", `rotate(${((t * 9) % 360).toFixed(2)})`);
    };
  };
  // The berg's right edge (its own coordinates), for price tags beside it.
  const ICE_RIGHT = [
    [935, 150],
    [1010, 190],
    [1120, 215],
    [1215, 290],
    [1300, 330],
    [1390, 440],
    [1420, 560],
    [1385, 640],
    [1430, 760],
    [1350, 880],
    [1260, 930],
    [1180, 1010],
  ];
  const iceRight = (y) => {
    for (let i = 0; i < ICE_RIGHT.length - 1; i++) {
      const a = ICE_RIGHT[i],
        b = ICE_RIGHT[i + 1];
      if (y >= a[1] && y <= b[1])
        return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
    }
    return 1180;
  };
  // A small gauge face (radius r) with a green-to-red arc, a needle (data-gn) and a value, centred on 0 0.
  const gaugeG = (r, value, col) => {
    const arc = (rad, a0, a1) => {
      const pt = (a) => [
        Math.cos((a * Math.PI) / 180) * rad,
        Math.sin((a * Math.PI) / 180) * rad,
      ];
      const [x0, y0] = pt(a0),
        [x1, y1] = pt(a1);
      return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${rad} ${rad} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
    };
    const ticks = Array.from({ length: 7 }, (_, k) => {
      const a = ((-225 + 45 * k) * Math.PI) / 180;
      return `<line x1="${(Math.cos(a) * r * 0.62).toFixed(1)}" y1="${(Math.sin(a) * r * 0.62).toFixed(1)}" x2="${(Math.cos(a) * r * 0.72).toFixed(1)}" y2="${(Math.sin(a) * r * 0.72).toFixed(1)}"/>`;
    }).join("");
    return `<circle r="${r}" fill="#141a2a" stroke="#e8b44a" stroke-width="${(r * 0.1).toFixed(1)}"/><circle r="${(r * 1.06).toFixed(1)}" fill="none" stroke="#ffe08a" stroke-width="${(r * 0.03).toFixed(1)}" stroke-dasharray="2 4"/>
      <g fill="none" stroke-width="${(r * 0.07).toFixed(1)}"><path d="${arc(r * 0.8, -225, -135)}" stroke="#3ddc84"/><path d="${arc(r * 0.8, -135, -45)}" stroke="#ffc857" stroke-opacity="0.6"/><path d="${arc(r * 0.8, -45, 45)}" stroke="#ff4d5e"/></g>
      <g stroke="#c9ccd8" stroke-width="${(r * 0.025).toFixed(1)}">${ticks}</g>
      <line data-gn x1="0" y1="0" x2="0" y2="${(-r * 0.66).toFixed(1)}" stroke="#ffe7a0" stroke-width="${(r * 0.035).toFixed(1)}" stroke-linecap="round"/><circle r="${(r * 0.08).toFixed(1)}" fill="#e8b44a"/>
      ${value ? `<text y="${(r * 0.62).toFixed(1)}" text-anchor="middle" font-family="Bebas Neue" font-size="${(r * 0.5).toFixed(1)}" fill="${col}" style="opacity:1;white-space:normal">${value}</text>` : ""}`;
  };
  X.iceberg = {
    css: (p) =>
      `.${p}-ice text { opacity: 0; } .${p}-icegh [class$="-lab"] { display: none; }`,
    markup: (e, p, h) => {
      if (!window.ICE) return "";
      const keep = window.ICE.LABELS;
      if (e.labels)
        window.ICE.LABELS = e.labels
          .concat(keep.slice(e.labels.length))
          .slice(0, 5);
      const html = window.ICE.html(`${p}i${e.__i}`);
      window.ICE.LABELS = keep;
      // the armour plate shares the berg's viewBox (keel around y 1000-1090)
      const q = `${p}i${e.__i}`;
      const col = h.color(e.armour && e.armour.color, "#ff4d5e");
      const rivets = (y0, yc) =>
        Array.from({ length: 13 }, (_, k) => {
          const u = (k + 1) / 14,
            x = (1 - u) * (1 - u) * 330 + 2 * u * (1 - u) * 790 + u * u * 1250,
            y = (1 - u) * (1 - u) * y0 + 2 * u * (1 - u) * yc + u * u * y0;
          return `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="6" fill="#fff" fill-opacity="0.85"/>`;
        }).join("");
      const armour = e.armour
        ? `<svg class="${p}-icearm" data-arm viewBox="0 ${-120} 1600 1320" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible;opacity:0">
          <defs><linearGradient id="${q}-ag" x1="0" x2="1"><stop offset="0" stop-color="#ff9f43"/><stop offset="0.5" stop-color="${col}"/><stop offset="1" stop-color="#a78bff"/></linearGradient></defs>
          <g style="filter:drop-shadow(0 0 26px ${col})"><path d="M330 960 Q790 1060 1250 960 Q790 1230 330 960 Z" fill="url(#${q}-ag)" fill-opacity="0.92" stroke="#ffe3e6" stroke-width="5"/></g>
          ${rivets(975, 1068)}${rivets(985, 1150)}
          <g transform="translate(790 1062)"><path d="M0 -52 L44 -36 V2 C44 30 24 48 0 56 C-24 48 -44 30 -44 2 V-36 Z" fill="#14101c" stroke="#fff" stroke-width="6"/><path d="M-18 2 L-4 16 L20 -12" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`
        : "";
      // the twin: a green band under the keel, a tether, and a ghost of the berg beside it (a second region)
      const tc = h.color(e.twin && e.twin.color, "#3ddc97");
      // where the ghost berg sits, as a share of the berg's width from its left (default 0.92)
      const gx = +(
          ((e.twin && e.twin.x) != null ? e.twin.x : 0.92) * 100
        ).toFixed(2),
        gs = +((gx - 92) * 16).toFixed(1);
      const twin = e.twin
        ? `<svg class="${p}-icetw" data-twin viewBox="0 ${-120} 1600 1320" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible;opacity:0">
          <g data-twband style="filter:drop-shadow(0 0 22px ${tc})"><path d="M420 1120 Q790 1175 1160 1120 Q790 1250 420 1120 Z" fill="${tc}" fill-opacity="0.55" stroke="#e6fff3" stroke-width="5"/>${Array.from(
            { length: 11 },
            (_, k) => {
              const u = (k + 1) / 12,
                x = 420 + 740 * u,
                y = 1120 + 4 * u * (1 - u) * 46;
              return `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="6" fill="#fff" fill-opacity="0.85"/>`;
            },
          ).join("")}</g>
          <path data-twline data-gs="${gs}" d="M1120 1170 C${1300 + gs} 1300 ${1450 + gs} 1000 ${1560 + gs} 860" fill="none" stroke="${tc}" stroke-width="7" stroke-linecap="round" stroke-dasharray="1 0" style="filter:drop-shadow(0 0 12px ${tc})"/>
          <g transform="translate(1080 1166)"><circle r="52" fill="#0b1a16" stroke="${tc}" stroke-width="6"/><path d="M-30 18 L-12 -22 L6 18 Z M2 18 L18 -12 L34 18 Z" fill="none" stroke="#fff" stroke-width="6" stroke-linejoin="round"/></g></svg>
          <div class="${p}-icegh" data-ghost style="position:absolute;left:${gx}%;top:52%;width:46%;height:46%;opacity:0;filter:hue-rotate(-48deg) saturate(1.5) drop-shadow(0 0 24px ${tc})">${window.ICE.html(`${q}t`)}</div>
          ${e.twin.label ? `<div class="${p}-icetl mono" data-twlab style="position:absolute;left:${gx}%;top:${(52 + 46 * 0.92).toFixed(1)}%;width:46%;text-align:center;font-size:${Math.max(16, Math.round((e.w || 1100) / 46))}px;letter-spacing:0.22em;color:#d8fff0;white-space:nowrap;opacity:0">${h.esc(e.twin.label)}</div>` : ""}`
        : "";
      // later layers of armour: an eye band (watching), a core vault, and a meter (a gold orbit
      // round the middle, a small gauge and price tags down the right edge)
      const ec = h.color(e.eye && e.eye.color, "#22d3ee");
      const eye = e.eye
        ? `<g data-eye style="opacity:0"><g style="filter:drop-shadow(0 0 22px ${ec})"><path d="M255 347 L1351 347 L1415 434 L167 434 Z" fill="${ec}" fill-opacity="0.5" stroke="#e6fbff" stroke-width="5"/></g>${Array.from(
            { length: 22 },
            (_, k) =>
              `<circle cx="${(270 + k * 51).toFixed(0)}" cy="353" r="5" fill="#fff" fill-opacity="0.8"/><circle cx="${(185 + k * 59).toFixed(0)}" cy="428" r="5" fill="#fff" fill-opacity="0.8"/>`,
          ).join(
            "",
          )}<g transform="translate(791 391)"><circle r="40" fill="#0d1220" stroke="${ec}" stroke-width="5"/><path d="M-24 0 Q0 -22 24 0 Q0 22 -24 0 Z" fill="none" stroke="#fff" stroke-width="5"/><circle r="8" fill="${ec}"/></g></g>`
        : "";
      const core = e.core
        ? `<g data-core style="opacity:0" transform="translate(790 640)">${vaultG(`${q}v`, 170, e.core.ring)}</g>`
        : "";
      const mc = h.color(e.meter && e.meter.color, "#ffc857");
      const tags = (e.meter && e.meter.tags) || [];
      const meter = e.meter
        ? `<g data-meter style="opacity:0"><g transform="rotate(-4 790 470)" style="filter:drop-shadow(0 0 14px ${mc})"><ellipse data-orbit cx="790" cy="470" rx="900" ry="170" pathLength="1" fill="none" stroke="${mc}" stroke-width="9"/><ellipse data-oticks cx="790" cy="470" rx="935" ry="190" fill="none" stroke="${mc}" stroke-opacity="0.6" stroke-width="5" stroke-dasharray="4 46"/></g>
          ${e.meter.gauge === false ? "" : `<g data-mg transform="translate(800 620)">${gaugeG(130, h.esc(e.meter.value || ""), "#3ddc84")}</g>`}
          ${tags
            .map((tg, i) => {
              const y =
                tags.length > 1 ? 190 + (696 * i) / (tags.length - 1) : 470;
              const x0 = iceRight(y),
                x = x0 + 70;
              return `<line x1="${(x0 + 6).toFixed(0)}" y1="${y.toFixed(0)}" x2="${x.toFixed(0)}" y2="${y.toFixed(0)}" stroke="${mc}" stroke-width="4" data-tl="${i}"/><g data-tag="${i}" data-x="${(x + 92).toFixed(0)}" data-y="${y.toFixed(0)}"><rect x="-92" y="-38" width="184" height="76" rx="30" fill="#1a1408" stroke="${mc}" stroke-width="5"/><text data-tq style="white-space:normal" y="16" text-anchor="middle" font-family="Bebas Neue" font-size="50" fill="${mc}">$</text><text data-tv y="16" text-anchor="middle" font-family="Bebas Neue" font-size="50" fill="#ffe7a0" style="opacity:0;white-space:normal">${h.esc(tg.text)}</text></g>`;
            })
            .join("")}</g>`
        : "";
      // the passport: a lower orbit that draws round the berg, stamps landing along it one by one,
      // and a Glimpse passport booklet at its left end
      const pc = h.color(e.passport && e.passport.color, "#ffe7a8");
      const PS = [
        ["#ff9f43", "#ff9f43"],
        ["#3ddc84", "#3ddc84"],
        ["#ff4d5e", "#ff4d5e"],
        ["#22d3ee", "#22d3ee"],
      ];
      const passport = e.passport
        ? `<g data-pass style="opacity:0"><g transform="rotate(3 790 790)"><g style="filter:drop-shadow(0 0 12px ${pc})"><ellipse data-porbit cx="790" cy="790" rx="860" ry="150" pathLength="1" fill="none" stroke="${pc}" stroke-width="8"/></g>
          <ellipse cx="790" cy="790" rx="860" ry="150" fill="none" stroke="${pc}" stroke-opacity="0.55" stroke-width="4" stroke-dasharray="3 22"/>
          ${Array.from({ length: 9 }, (_, i) => {
            const a = Math.PI * (0.05 + (i / 8) * 0.95) + Math.PI * 0.0,
              x = 790 + 860 * Math.cos(a + Math.PI * 0.0),
              y = 790 + 150 * Math.sin(a);
            const [c1] = PS[i % PS.length];
            return `<g data-pst="${i}" data-x="${x.toFixed(0)}" data-y="${y.toFixed(0)}" style="opacity:0"><circle r="30" fill="#14101c" stroke="${c1}" stroke-width="6"/><circle r="17" fill="none" stroke="${c1}" stroke-width="3"/><path d="M0 -9 L3 -3 L9 -3 L4 1 L6 8 L0 4 L-6 8 L-4 1 L-9 -3 L-3 -3 Z" fill="${c1}"/></g>`;
          }).join("")}</g>
          <g data-pbook style="opacity:0"><g transform="translate(150 820) rotate(-9)"><rect x="-90" y="-120" width="180" height="240" rx="14" fill="url(#${q}-pbg)" stroke="#ffe3e6" stroke-width="4" style="filter:drop-shadow(0 12px 22px rgba(0,0,0,0.55))"/>
            <circle cy="-30" r="44" fill="none" stroke="#fff" stroke-opacity="0.85" stroke-width="5"/><path d="M0 -62 L8 -38 L32 -30 L8 -22 L0 2 L-8 -22 L-32 -30 L-8 -38 Z" fill="#fff" fill-opacity="0.9"/>
            <text y="62" text-anchor="middle" font-family="Bebas Neue" font-size="40" letter-spacing="3" fill="#fff" style="opacity:1;white-space:normal">GLIMPSE</text><rect x="-22" y="86" width="44" height="14" rx="4" fill="#fff" fill-opacity="0.6"/></g></g>
          <defs><linearGradient id="${q}-pbg" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#ff9f43"/><stop offset="0.55" stop-color="#ff5c8a"/><stop offset="1" stop-color="#a78bff"/></linearGradient></defs></g>`
        : "";
      // the lens: a glass prism ring round the peak with signal icons orbiting it, a FEED tag and a caption
      const isc = (e.w || 1100) / 1600,
        px = (n) => +(n / isc).toFixed(1);
      const LCX = 768,
        LCY = 40,
        LRR = px(96);
      const LPAL = ["#22d3ee", "#ff5c8a", "#ffc857", "#3ddc84", "#a78bff"];
      // The lens' captions stand outside its signal orbit (x 436 to 1100) in one column right of it:
      // caption, then the watchtower plate (when it has a label), then FEED, then the fine-print tag.
      // Each is a top-left [x, y] in the berg's 1600-wide units; `labelPos`, `captionPos`,
      // `tagPos` move one of them.
      const LCOLX = +(LCX + LRR * 1.95 + px(56)).toFixed(1);
      const lensCol = (() => {
        const o = {};
        if (!e.lens) return o;
        const gap = 22,
          fh = px(34),
          lh = px(38),
          tl = e.watchtower && e.watchtower.label;
        const capLen = (e.lens.caption || "").length;
        let y = LCY - px(48);
        if (capLen) {
          if (tl) y = -40 - fh - gap;
          o.cap = [LCOLX, y];
          y += fh + gap;
        }
        if (tl)
          y = Math.max(y, -40 + (String(tl).includes(" · ") ? 118 : 70) + gap);
        if (e.lens.label) {
          o.lab = [LCOLX, y];
          y += lh + gap;
        }
        o.tag = [LCOLX, y];
        return o;
      })();
      const lensG = e.lens
        ? (() => {
            const circ = 2 * Math.PI * LRR;
            const pt = (ang, rr) => [
              (LCX + Math.cos(ang) * rr).toFixed(1),
              (LCY + Math.sin(ang) * rr).toFixed(1),
            ];
            const fac = Array.from({ length: 16 }, (_, k) => {
              const a = (k / 16) * Math.PI * 2,
                ro = LRR + px(12),
                ri = LRR - px(12);
              const [x0, y0] = pt(a, ro),
                [x1, y1] = pt(a + Math.PI / 16, ri),
                [x2, y2] = pt(a + Math.PI / 8, ro);
              return `<path data-lfc="${k}" d="M${x0} ${y0} L${x1} ${y1} L${x2} ${y2} Z" fill="${k % 2 ? "rgba(34,211,238,0.55)" : "rgba(255,92,138,0.45)"}" opacity="0"/>`;
            }).join("");
            const sig = (e.lens.signals || [])
              .map((ic, i) => {
                const cc = LPAL[i % LPAL.length];
                return `<g data-lsg="${i}" style="opacity:0"><circle r="${px(26)}" fill="#0b1224" stroke="${cc}" stroke-width="${px(3)}"/><g transform="translate(${-px(15)} ${-px(15)})" color="${cc}">${h.icon(ic, px(30), 2)}</g></g>`;
              })
              .join("");
            const fs = px(16),
              cap = e.lens.caption || "",
              capW = cap.length * (fs * 0.62 + px(1)) + px(34);
            return `<defs><linearGradient id="${q}-lgr" x1="0" y1="0" x2="1" y2="0.4"><stop offset="0" stop-color="#ff9f43"/><stop offset="0.3" stop-color="#ff5c8a"/><stop offset="0.5" stop-color="#a78bff"/><stop offset="0.72" stop-color="#22d3ee"/><stop offset="1" stop-color="#bff4ff"/></linearGradient>
            <radialGradient id="${q}-lgl" cx="0.42" cy="0.38" r="0.7"><stop offset="0" stop-color="#bff4ff" stop-opacity="0.10"/><stop offset="0.75" stop-color="#22d3ee" stop-opacity="0.06"/><stop offset="1" stop-color="#22d3ee" stop-opacity="0.22"/></radialGradient></defs>
          <g data-lens>
            <circle data-lglass cx="${LCX}" cy="${LCY}" r="${LRR}" fill="url(#${q}-lgl)" opacity="0"/>
            <circle data-lglow cx="${LCX}" cy="${LCY}" r="${LRR}" fill="none" stroke="#22d3ee" stroke-width="${px(30)}" stroke-opacity="0" style="filter:blur(${px(10)}px)"/>
            <circle data-lring cx="${LCX}" cy="${LCY}" r="${LRR}" fill="none" stroke="url(#${q}-lgr)" stroke-width="${px(22)}" transform="rotate(-90 ${LCX} ${LCY})" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${circ.toFixed(1)}"/>
            ${fac}
            <circle data-lwave cx="${LCX}" cy="${LCY}" r="${LRR}" fill="none" stroke="#22d3ee" stroke-width="${px(3)}" opacity="0"/>
            <path data-lhl d="M${LCX - px(70)} ${LCY - px(34)} A ${px(76)} ${px(76)} 0 0 1 ${LCX - px(30)} ${LCY - px(72)}" fill="none" stroke="rgba(255,255,255,0.75)" stroke-width="${px(5)}" stroke-linecap="round" opacity="0"/>
            ${sig}
            ${
              e.lens.label
                ? (() => {
                    const [lx, ly] = e.lens.labelPos || lensCol.lab;
                    const lw = Math.max(
                      px(104),
                      e.lens.label.length * (px(20) * 0.62 + px(1)) + px(34),
                    );
                    return `<g data-llab style="opacity:0"><rect x="${lx}" y="${ly}" width="${lw}" height="${px(38)}" rx="${px(19)}" fill="rgba(6,10,20,0.95)" stroke="#22d3ee" stroke-width="${px(2)}"/><text x="${lx + lw / 2}" y="${ly + px(27)}" text-anchor="middle" font-family="JetBrains Mono" font-size="${px(20)}" fill="#bff4ff" style="opacity:1">${h.esc(e.lens.label)}</text></g>`;
                  })()
                : ""
            }
            ${
              cap
                ? (() => {
                    const [cx0, cy0] = e.lens.captionPos || lensCol.cap;
                    return `<g data-lcap style="opacity:0"><rect x="${cx0}" y="${cy0}" width="${capW}" height="${px(34)}" rx="${px(17)}" fill="rgba(6,10,20,0.95)" stroke="rgba(255,200,87,0.55)" stroke-width="${px(2)}"/><text x="${cx0 + px(17)}" y="${cy0 + px(23)}" font-family="JetBrains Mono" font-size="${fs}" letter-spacing="${px(1)}" fill="#ffe2a0" style="opacity:1">${h.esc(cap)}</text></g>`;
                  })()
                : ""
            }
          </g>`;
          })()
        : "";
      // the fine print: a parchment band round the tip, a red wax seal on its front and a name plate
      const FPT = [
        [600, 150],
        [645, 92],
        [688, 58],
        [728, -8],
        [775, -60],
        [808, -4],
        [852, 40],
        [893, 98],
        [935, 150],
      ];
      const spanT = (y) => {
        const xs = [];
        for (let i = 0; i < FPT.length - 1; i++) {
          const a = FPT[i],
            b = FPT[i + 1];
          if ((y >= a[1] && y < b[1]) || (y >= b[1] && y < a[1]))
            xs.push(a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]));
        }
        return [Math.min(...xs), Math.max(...xs)];
      };
      const printG = e.print
        ? (() => {
            const y0 = 44,
              y1 = 132,
              PADV = 40,
              BUL = 10,
              N = 28;
            const [l0, r0] = spanT(y0),
              [l1, r1] = spanT(y1);
            const top = [],
              bot = [];
            for (let k = 0; k <= N; k++) {
              const u = k / N,
                b = BUL * Math.sin(Math.PI * u);
              top.push([l0 - PADV + (r0 - l0 + 2 * PADV) * u, y0 + b]);
              bot.push([l1 - PADV + (r1 - l1 + 2 * PADV) * u, y1 + b]);
            }
            const pl = (a) =>
              a
                .map(
                  (v, i) =>
                    `${i ? "L" : "M"}${v[0].toFixed(1)} ${v[1].toFixed(1)}`,
                )
                .join(" ");
            const d = `${pl(top)} ${bot
              .slice()
              .reverse()
              .map((v) => `L${v[0].toFixed(1)} ${v[1].toFixed(1)}`)
              .join(" ")} Z`;
            const X0 = Math.min(top[0][0], bot[0][0]),
              X1 = Math.max(top[N][0], bot[N][0]);
            const CX = (X0 + X1) / 2,
              CY = (y0 + y1) / 2 + BUL;
            let lines = "";
            for (let j = 0; j < 6; j++)
              for (let x = X0 - 10, n = 0; x < X1 + 10; n++) {
                lines += `<rect x="${x.toFixed(1)}" y="${(y0 + 8 + j * 12).toFixed(1)}" width="${(10 + ((n * 5 + j * 3) % 9)).toFixed(0)}" height="4" rx="2" fill="#8a7448" opacity="0.7"/>`;
                x += 22 + ((j * 7 + n * 3) % 11);
              }
            const R = px(32);
            let wax = "";
            for (let k = 0; k < 18; k++) {
              const a = (k / 18) * Math.PI * 2;
              wax += `<circle cx="${(Math.cos(a) * R).toFixed(1)}" cy="${(Math.sin(a) * R).toFixed(1)}" r="${(R * 0.22).toFixed(1)}" fill="#b3122a"/>`;
            }
            wax += `<circle r="${R}" fill="#c8102e"/><circle r="${(R * 0.78).toFixed(1)}" fill="none" stroke="#7a0a1c" stroke-width="${px(2)}"/><circle r="${(R * 0.52).toFixed(1)}" fill="#2a0a10"/><circle r="${(R * 0.36).toFixed(1)}" fill="none" stroke="rgba(255,200,200,0.3)" stroke-width="${px(1.2)}"/><circle r="${(R * 0.18).toFixed(1)}" fill="#ff8a96"/><path d="M${(-R * 0.6).toFixed(1)} ${(-R * 0.45).toFixed(1)} A ${(R * 0.75).toFixed(1)} ${(R * 0.75).toFixed(1)} 0 0 1 ${(-R * 0.1).toFixed(1)} ${(-R * 0.72).toFixed(1)}" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="${px(2.5)}" stroke-linecap="round"/>`;
            const tag = e.print.tag === "" ? "" : e.print.tag || "GLIMPSE ✓";
            const PW = px(176),
              PH = px(40),
              [PX, PY] = e.print.tagPos || (e.lens ? lensCol.tag : [560, 196]);
            return `<defs><linearGradient id="${q}-fpg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fbf1d6"/><stop offset="1" stop-color="#e2cd98"/></linearGradient>
            <clipPath id="${q}-fpc"><path d="${d}"/></clipPath><clipPath id="${q}-fpr"><rect data-fprr x="${(X0 - 40).toFixed(1)}" y="${y0 - 40}" width="0" height="${y1 - y0 + 100}"/></clipPath></defs>
          <g data-print data-cx="${CX.toFixed(1)}" data-cy="${CY.toFixed(1)}" data-w="${(X1 - X0 + 80).toFixed(1)}">
            <g clip-path="url(#${q}-fpr)">
              <path data-fpglow d="${d}" fill="none" stroke="#fff0cc" stroke-width="${px(22)}" stroke-opacity="0.3" style="filter:blur(${px(9)}px)"/>
              <path d="${d}" fill="url(#${q}-fpg)"/>
              <g clip-path="url(#${q}-fpc)">${lines}</g>
              <path d="${d}" fill="none" stroke="#b9a06a" stroke-width="${px(3)}" stroke-linejoin="round"/>
            </g>
            <g data-seal style="opacity:0"><g data-sealg>${wax}</g></g>
            <circle data-sring cx="${CX.toFixed(1)}" cy="${CY.toFixed(1)}" r="${px(40)}" fill="none" stroke="#ff4d5e" stroke-width="${px(3)}" opacity="0"/>
            ${tag ? `<g data-plate style="opacity:0"><rect x="${PX}" y="${PY}" width="${PW + px(30)}" height="${PH}" rx="${px(8)}" fill="#0b0f1c" stroke="#ffc857" stroke-width="${px(2.5)}"/><text x="${PX + px(14)}" y="${PY + px(28)}" font-family="Bebas Neue" font-size="${px(30)}" fill="#fff4d6" letter-spacing="${px(2)}" style="opacity:1">${h.esc(tag)}</text></g>` : ""}
          </g>`;
          })()
        : "";
      // the halo: a small glowing AI core ringed by two guard rails (posts and a front and back rail) with a green glow
      const HX = 790,
        HY = 640,
        HRX = 250,
        HRY = 58;
      const haloG = e.halo
        ? (() => {
            const hc = h.color(e.halo.color, "#3ddc84");
            const hpt = (th, dy) => [
              HX + HRX * Math.cos(th),
              HY + HRY * Math.sin(th) + (dy || 0),
            ];
            const harc = (a0, a1, dy) => {
              let d = "";
              for (let k = 0; k <= 48; k++) {
                const [x, y] = hpt(a0 + ((a1 - a0) * k) / 48, dy);
                d += `${k ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
              }
              return d;
            };
            const rail = (sd, a0, a1) =>
              `<path data-hr="${sd}g" d="${harc(a0, a1, -2)}" pathLength="100" fill="none" stroke="${hc}" stroke-width="40" stroke-opacity="0.25" style="filter:blur(10px)"/>
              <path data-hr="${sd}lo" d="${harc(a0, a1, 12)}" pathLength="100" fill="none" stroke="#7d8ea6" stroke-width="7" stroke-linecap="round"/>
              <path data-hr="${sd}hi" d="${harc(a0, a1, -16)}" pathLength="100" fill="none" stroke="#e8f4f8" stroke-width="10" stroke-linecap="round"/>
              <path data-hr="${sd}st" d="${harc(a0, a1, -16)}" pathLength="100" fill="none" stroke="${hc}" stroke-width="4" stroke-dasharray="1 5" stroke-linecap="round"/>`;
            const posts = (front) =>
              Array.from({ length: 24 }, (_, k) => {
                const th = (k / 24) * Math.PI * 2;
                if (Math.sin(th) > 0 !== front) return "";
                const [x0, y0] = hpt(th, -26),
                  [x1, y1] = hpt(th, 30);
                return `<g data-hp="${k}" style="opacity:0"><line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="#5f6f86" stroke-width="7" stroke-linecap="round"/><circle cx="${x0.toFixed(1)}" cy="${(y0 + 5).toFixed(1)}" r="5" fill="#9ff5c3"/></g>`;
              }).join("");
            return `<defs><radialGradient id="${q}-hog" cx="0.38" cy="0.34" r="0.75"><stop offset="0" stop-color="#ffe0b8"/><stop offset="0.35" stop-color="#ff9f43"/><stop offset="0.7" stop-color="#ff5c8a"/><stop offset="1" stop-color="#a78bff"/></radialGradient>
              <radialGradient id="${q}-hoh"><stop offset="0" stop-color="#ff8fb0" stop-opacity="0.6"/><stop offset="0.5" stop-color="#a78bff" stop-opacity="0.2"/><stop offset="1" stop-color="#a78bff" stop-opacity="0"/></radialGradient></defs>
            <g data-halo style="opacity:0">
              <ellipse data-hfl cx="${HX}" cy="${HY}" rx="${HRX}" ry="${HRY}" fill="${hc}" fill-opacity="0.08" opacity="0"/>
              ${rail("b", Math.PI, Math.PI * 2)}${posts(false)}
              <g data-aic style="opacity:0"><circle data-aiw cx="${HX}" cy="${HY - 8}" r="110" fill="url(#${q}-hoh)"/>
                <circle cx="${HX}" cy="${HY - 8}" r="46" fill="url(#${q}-hog)" stroke="rgba(255,240,230,0.75)" stroke-width="4"/>
                <path data-aisp d="M0 -22 L5 -5 L22 0 L5 5 L0 22 L-5 5 L-22 0 L-5 -5 Z" fill="#fff" transform="translate(${HX} ${HY - 8})"/></g>
              ${rail("f", 0, Math.PI)}${posts(true)}
              ${[0, 1].map((k) => `<ellipse data-hw="${k}" cx="${HX}" cy="${HY}" rx="${HRX}" ry="${HRY}" fill="none" stroke="${hc}" stroke-width="${6 - 2 * k}" opacity="0"/>`).join("")}
            </g>`;
          })()
        : "";
      // the watchtower: a small lit lifeguard tower on the left of the crest, a lamp, and a beam that sweeps the water
      const TWX = 640,
        TWY = 95,
        TWS = 2;
      const TWL = [TWX, TWY - 88 * TWS];
      const towerG = e.watchtower
        ? (() => {
            const wc = h.color(e.watchtower.color, "#22d3ee");
            const toks = String(e.watchtower.label || "").split(" · ");
            const half = Math.ceil(toks.length / 2);
            // right of the crest, or in the lens' caption column when there is a lens
            const [TLX, TLY] = e.watchtower.labelPos || [
              e.lens ? LCOLX : 900,
              -40,
            ];
            const l1 = toks.slice(0, half).join(" · "),
              l2 = toks.slice(half).join(" · ");
            return `<defs><radialGradient id="${q}-tlg"><stop offset="0" stop-color="#ffffff" stop-opacity="0.95"/><stop offset="0.35" stop-color="#bff4ff" stop-opacity="0.6"/><stop offset="1" stop-color="${wc}" stop-opacity="0"/></radialGradient>
              <radialGradient id="${q}-tpl"><stop offset="0" stop-color="#e6fbff" stop-opacity="0.7"/><stop offset="0.5" stop-color="${wc}" stop-opacity="0.25"/><stop offset="1" stop-color="${wc}" stop-opacity="0"/></radialGradient></defs>
            <g data-tower style="opacity:0">
              <g data-tbeam opacity="0" style="mix-blend-mode:screen"><path data-bm d="" fill="rgba(160,236,255,0.16)" style="filter:blur(3px)"/><path data-bm2 d="" fill="rgba(230,251,255,0.26)"/><ellipse data-bpool cx="0" cy="0" rx="80" ry="18" fill="url(#${q}-tpl)"/></g>
              <g data-twr><g transform="translate(${TWX} ${TWY}) scale(${TWS}) translate(-680.5 -188)">
                <path d="M654 188 L668 118 M707 188 L693 118 M658 166 L700 146 M703 166 L661 146 M661 146 L700 146" stroke="#8fa3bb" stroke-width="4" stroke-linecap="round" fill="none"/>
                <rect x="652" y="112" width="57" height="8" rx="3" fill="#2a3450" stroke="#bff4ff" stroke-width="2"/>
                <rect x="664" y="88" width="33" height="24" rx="4" fill="#06141c" stroke="${wc}" stroke-width="2.5"/>
                <rect data-tgl x="667" y="91" width="27" height="18" rx="2" fill="${wc}" opacity="0.2"/>
                <path d="M658 89 L680.5 72 L703 89 Z" fill="#1a2238" stroke="#bff4ff" stroke-width="2" stroke-linejoin="round"/>
                <circle cx="680.5" cy="70" r="3" fill="#ff4d5e"/></g></g>
              <circle data-tlamp cx="${TWL[0]}" cy="${TWL[1]}" r="40" fill="url(#${q}-tlg)" opacity="0"/>
              ${[0, 1].map((k) => `<circle data-tring="${k}" cx="${TWL[0]}" cy="${TWL[1]}" r="20" fill="none" stroke="${k ? "#3ddc84" : "#bff4ff"}" stroke-width="${5 - 2 * k}" opacity="0"/>`).join("")}
              ${
                e.watchtower.label
                  ? `<g data-tlab style="opacity:0"><rect x="${TLX}" y="${TLY}" width="640" height="${l2 ? 118 : 70}" rx="22" fill="rgba(6,14,24,0.88)" stroke="${wc}" stroke-width="3"/>
                <text x="${TLX + 320}" y="${TLY + 48}" text-anchor="middle" font-family="JetBrains Mono" font-size="29" letter-spacing="2" fill="#bff4ff" style="opacity:1;white-space:normal">${h.esc(l1)}</text>
                ${l2 ? `<text x="${TLX + 320}" y="${TLY + 96}" text-anchor="middle" font-family="JetBrains Mono" font-size="29" letter-spacing="2" fill="#bff4ff" style="opacity:1;white-space:normal">${h.esc(l2)}</text>` : ""}</g>`
                  : ""
              }</g>`;
          })()
        : "";
      // the circuit breaker: a steel panel with hazard stripes, four small breakers and a big main switch on the left flank
      const BKP = [95, 470],
        BKW = 210,
        BKH = 236,
        BKS = 1.25;
      const breakerG = e.breaker
        ? (() => {
            const HZ = Array.from(
              { length: 12 },
              (_, i) =>
                `<path d="M${-BKW / 2 + i * 22 - 20} ${-BKH / 2 + 30} L${-BKW / 2 + i * 22} ${-BKH / 2} L${-BKW / 2 + i * 22 + 11} ${-BKH / 2} L${-BKW / 2 + i * 22 - 9} ${-BKH / 2 + 30} Z" fill="#14161c"/>`,
            ).join("");
            return `<defs><linearGradient id="${q}-stl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9fb0c4"/><stop offset="0.45" stop-color="#5d6b80"/><stop offset="1" stop-color="#323b4c"/></linearGradient>
              <clipPath id="${q}-bkc"><rect x="${-BKW / 2}" y="${-BKH / 2}" width="${BKW}" height="${BKH}" rx="16"/></clipPath></defs>
            <g data-brk style="opacity:0"><g data-bkw transform="translate(${BKP[0]} ${BKP[1]}) scale(${BKS})">
              <rect data-bkg x="${-BKW / 2 - 8}" y="${-BKH / 2 - 8}" width="${BKW + 16}" height="${BKH + 16}" rx="22" fill="none" stroke="#3ddc84" stroke-width="14" stroke-opacity="0.3" style="filter:blur(8px)"/>
              <rect x="${-BKW / 2}" y="${-BKH / 2}" width="${BKW}" height="${BKH}" rx="16" fill="url(#${q}-stl)" stroke="#d6e0ec" stroke-width="3"/>
              <g clip-path="url(#${q}-bkc)"><rect x="${-BKW / 2}" y="${-BKH / 2}" width="${BKW}" height="30" fill="#ffc857"/>${HZ}
                <rect data-bksh x="-200" y="${-BKH / 2}" width="60" height="${BKH}" fill="rgba(255,255,255,0.35)" transform="skewX(-20)"/></g>
              <rect x="${-BKW / 2 + 12}" y="${-BKH / 2 + 38}" width="${BKW - 24}" height="34" rx="6" fill="#151a26" stroke="rgba(255,255,255,0.25)" stroke-width="1.5"/>
              <text x="0" y="${-BKH / 2 + 65}" text-anchor="middle" font-family="Bebas Neue" font-size="28" fill="#f2f3f7" letter-spacing="1" style="opacity:1;white-space:normal">${h.esc(e.breaker.label || "CIRCUIT BREAKER")}</text>
              ${[0, 1, 2, 3].map((k) => `<g transform="translate(${-BKW / 2 + 22} ${-BKH / 2 + 88 + k * 34})"><rect width="44" height="26" rx="5" fill="#151a26" stroke="rgba(255,255,255,0.3)" stroke-width="1.5"/><rect data-bt="${k}" x="4" y="4" width="18" height="18" rx="4" fill="#5d6b80"/><circle data-bl="${k}" cx="56" cy="13" r="6" fill="#2a3040"/></g>`).join("")}
              <rect x="18" y="${-BKH / 2 + 84}" width="62" height="128" rx="12" fill="#0e1119" stroke="rgba(255,255,255,0.35)" stroke-width="2"/>
              <text x="49" y="${-BKH / 2 + 104}" text-anchor="middle" font-family="JetBrains Mono" font-size="14" fill="#9fe8b8" style="opacity:1;white-space:normal">ON</text>
              <text x="49" y="${-BKH / 2 + 204}" text-anchor="middle" font-family="JetBrains Mono" font-size="14" fill="#ffb3bb" style="opacity:1;white-space:normal">OFF</text>
              <g data-lev transform="translate(49 ${-BKH / 2 + 148})"><rect x="-6" y="-44" width="12" height="44" rx="5" fill="#c9d3e0" stroke="#5d6b80" stroke-width="1.5"/><rect x="-24" y="-60" width="48" height="24" rx="10" fill="#ff4d5e" stroke="#ffd6da" stroke-width="2.5"/><rect x="-24" y="-60" width="48" height="8" rx="4" fill="rgba(255,255,255,0.35)"/></g>
              <circle cx="49" cy="${-BKH / 2 + 148}" r="9" fill="#323b4c" stroke="#d6e0ec" stroke-width="2"/>
              <circle data-bon cx="${BKW / 2 - 16}" cy="${-BKH / 2 + 46}" r="0" fill="#3ddc84"/>
              ${[
                [-1, -1],
                [1, -1],
                [-1, 1],
                [1, 1],
              ]
                .map(
                  ([a, b], k) =>
                    `<g data-bb="${k}" opacity="0" transform="translate(${a * (BKW / 2 - 12)} ${b * (BKH / 2 - 12) + (b < 0 ? 26 : 0)})"><circle r="6.5" fill="#d6e0ec" stroke="#323b4c" stroke-width="2"/><path d="M-4 0 H4" stroke="#323b4c" stroke-width="2"/></g>`,
                )
                .join("")}
              <rect data-bkf x="${-BKW / 2}" y="${-BKH / 2}" width="${BKW}" height="${BKH}" rx="16" fill="#fff" opacity="0"/></g>
              ${[0, 1].map((k) => `<rect data-bkr="${k}" x="0" y="0" width="10" height="10" rx="20" fill="none" stroke="${k ? "#ff4d5e" : "#3ddc84"}" stroke-width="5" opacity="0"/>`).join("")}</g>`;
          })()
        : "";
      const ext =
        eye ||
        core ||
        meter ||
        passport ||
        lensG ||
        printG ||
        haloG ||
        towerG ||
        breakerG
          ? `<svg data-ext viewBox="0 ${-120} 1600 1320" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible">${eye}${core}${meter}${passport}${printG}${lensG}${haloG}${breakerG}${towerG}</svg>`
          : "";
      // a clear water line across the berg (its waterline sits at 20.5% of the box) with a cool wash below it
      const water = e.water
        ? `<div data-layout-ignore style="position:absolute;left:-35%;width:170%;top:20.45%;height:79.5%;pointer-events:none;background:linear-gradient(180deg, rgba(60,160,230,0.22), rgba(6,14,34,0) 90%);-webkit-mask-image:linear-gradient(90deg, transparent, #000 22%, #000 78%, transparent);mask-image:linear-gradient(90deg, transparent, #000 22%, #000 78%, transparent)"></div>
          <div data-layout-ignore style="position:absolute;left:-35%;width:170%;top:20.45%;height:4px;margin-top:-2px;background:linear-gradient(90deg, rgba(155,238,255,0), rgba(155,238,255,0.95) 18%, rgba(155,238,255,0.95) 82%, rgba(155,238,255,0));box-shadow:0 0 18px rgba(155,238,255,0.7)"></div>`
        : "";
      return `<div class="${p}-ice" style="position:relative;width:${e.w || 1100}px;height:${((e.w || 1100) * 1320) / 1600}px">${html}${water}${ext}${armour}${twin}</div>`;
    },
    setup: (node, e, c) => {
      const q = `${c.p}i${e.__i}`;
      const labs = Array.from(node.querySelectorAll(`.${q}-lab`));
      const nodes = Array.from(node.querySelectorAll(`.${q}-node`));
      const sweep = node.querySelector(`#${q}-sweep`);
      const n = (e.labels || window.ICE.LABELS).length;
      const arm = node.querySelector("[data-arm]");
      const armAt = e.armour ? c.T(e.armour.at, c.tIn + 1) : 0;
      const twin = node.querySelector("[data-twin]"),
        twLine = node.querySelector("[data-twline]"),
        ghost = node.querySelector("[data-ghost]"),
        twLab = node.querySelector("[data-twlab]");
      const twinAt = e.twin ? c.T(e.twin.at, c.tIn + 1.5) : 0;
      const eyeG = node.querySelector("[data-eye]"),
        eyeAt = e.eye ? c.T(e.eye.at, c.tIn + 0.5) : 0;
      const coreG = node.querySelector("[data-core]"),
        coreAt = e.core ? c.T(e.core.at, c.tIn + 0.5) : 0,
        coreMove = coreG
          ? vaultMotion(
              coreG,
              170,
              e.core.close != null ? c.T(e.core.close, null) : null,
              c,
            )
          : null;
      const meterG = node.querySelector("[data-meter]"),
        meterAt = e.meter ? c.T(e.meter.at, c.tIn + 0.5) : 0,
        orbit = node.querySelector("[data-orbit]"),
        oticks = node.querySelector("[data-oticks]"),
        mg = node.querySelector("[data-mg]"),
        needle = node.querySelector("[data-gn]");
      const mtags = Array.from(node.querySelectorAll("[data-tag]")).map(
        (g, i) => ({
          g,
          line: node.querySelector(`[data-tl="${i}"]`),
          q: g.querySelector("[data-tq]"),
          v: g.querySelector("[data-tv]"),
          x: +g.dataset.x,
          y: +g.dataset.y,
          in: meterAt + 0.5 + i * 0.08,
          flip: c.T(e.meter.tags[i].at, meterAt + 1 + i * 0.2),
        }),
      );
      const lensG = node.querySelector("[data-lens]"),
        lensAt = e.lens ? c.T(e.lens.at, c.tIn + 0.5) : 0,
        lring = node.querySelector("[data-lring]"),
        lglass = node.querySelector("[data-lglass]"),
        lglow = node.querySelector("[data-lglow]"),
        lwave = node.querySelector("[data-lwave]"),
        lhl = node.querySelector("[data-lhl]"),
        llab = node.querySelector("[data-llab]"),
        lcap = node.querySelector("[data-lcap]"),
        lfac = Array.from(node.querySelectorAll("[data-lfc]")),
        lsig = Array.from(node.querySelectorAll("[data-lsg]"));
      const printG = node.querySelector("[data-print]"),
        printAt = e.print ? c.T(e.print.at, c.tIn + 0.5) : 0,
        fprr = node.querySelector("[data-fprr]"),
        fpglow = node.querySelector("[data-fpglow]"),
        seal = node.querySelector("[data-seal]"),
        sealg = node.querySelector("[data-sealg]"),
        sring = node.querySelector("[data-sring]"),
        plate = node.querySelector("[data-plate]");
      const passG = node.querySelector("[data-pass]"),
        passAt = e.passport ? c.T(e.passport.at, c.tIn + 0.5) : 0,
        porbit = node.querySelector("[data-porbit]"),
        pbook = node.querySelector("[data-pbook]"),
        pstamps = Array.from(node.querySelectorAll("[data-pst]"));
      const haloEl = node.querySelector("[data-halo]"),
        haloAt = e.halo ? c.T(e.halo.at, c.tIn + 0.5) : 0,
        hrails = Array.from(node.querySelectorAll("[data-hr]")),
        hposts = Array.from(node.querySelectorAll("[data-hp]")),
        haic = node.querySelector("[data-aic]"),
        haiw = node.querySelector("[data-aiw]"),
        haisp = node.querySelector("[data-aisp]"),
        hfl = node.querySelector("[data-hfl]"),
        hws = Array.from(node.querySelectorAll("[data-hw]"));
      const BKC = ["#22d3ee", "#a78bff", "#ffc857", "#3ddc84"];
      const wtEl = node.querySelector("[data-tower]"),
        wtAt = e.watchtower ? c.T(e.watchtower.at, c.tIn + 0.5) : 0,
        wtr = node.querySelector("[data-twr]"),
        wtLamp = node.querySelector("[data-tlamp]"),
        wtGl = node.querySelector("[data-tgl]"),
        wtBm = node.querySelector("[data-bm]"),
        wtBm2 = node.querySelector("[data-bm2]"),
        wtPool = node.querySelector("[data-bpool]"),
        wtBeam = node.querySelector("[data-tbeam]"),
        wtLab = node.querySelector("[data-tlab]"),
        wtRings = Array.from(node.querySelectorAll("[data-tring]"));
      const brEl = node.querySelector("[data-brk]"),
        brAt = e.breaker ? c.T(e.breaker.at, c.tIn + 0.5) : 0,
        brFlip = e.breaker ? c.T(e.breaker.flip, brAt + 1.2) : 0,
        brOff =
          e.breaker && e.breaker.off != null ? c.T(e.breaker.off, null) : null,
        brLights = e.breaker
          ? (e.breaker.lights || []).map((a) => c.T(a, null))
          : [],
        brW = node.querySelector("[data-bkw]"),
        brLev = node.querySelector("[data-lev]"),
        brOn = node.querySelector("[data-bon]"),
        brGlow = node.querySelector("[data-bkg]"),
        brSh = node.querySelector("[data-bksh]"),
        brFl = node.querySelector("[data-bkf]"),
        brBolts = Array.from(node.querySelectorAll("[data-bb]")),
        brBt = Array.from(node.querySelectorAll("[data-bt]")),
        brBl = Array.from(node.querySelectorAll("[data-bl]")),
        brRings = Array.from(node.querySelectorAll("[data-bkr]"));
      const times = labs.map((_, i) =>
        c.T(e.reveal && e.reveal[i], c.tIn + 0.8 + i * 0.6),
      );
      return (t) => {
        if (wtEl) {
          const tp = (t0, k) => (t > t0 ? Math.exp(-(t - t0) * k) : 0);
          const rise = c.tw(t, wtAt - 0.9, wtAt - 0.05, c.E.outBack),
            lit = c.tw(t, wtAt, wtAt + 0.25),
            flick =
              t > wtAt && t < wtAt + 0.3
                ? Math.floor((t - wtAt) * 30) % 3
                  ? 1
                  : 0.3
                : 1;
          wtEl.style.opacity = c.tw(t, wtAt - 0.9, wtAt - 0.6).toFixed(3);
          wtr.setAttribute(
            "transform",
            `translate(0 ${((1 - Math.min(1.05, rise)) * 130).toFixed(1)})`,
          );
          wtLamp.setAttribute(
            "opacity",
            (lit * flick * (0.85 + 0.15 * Math.sin(t * 5))).toFixed(3),
          );
          wtLamp.setAttribute("r", (40 + 36 * tp(wtAt, 3)).toFixed(1));
          wtGl.setAttribute("opacity", (0.2 + 0.7 * lit * flick).toFixed(3));
          wtRings.forEach((r, k) => {
            const t0 = wtAt + k * 0.9,
              u = Math.min(1, Math.max(0, (t - t0) / 1));
            r.setAttribute("r", (20 + 200 * c.E.out3(u)).toFixed(1));
            r.setAttribute(
              "opacity",
              (u > 0 && u < 1 ? (1 - u) * 0.85 : 0).toFixed(3),
            );
          });
          const LX = 640,
            LY = 95 - 88 * 2;
          const ph = 0.4 + (t - wtAt) * 1.15,
            ex = 775 + 760 * Math.cos(ph),
            ey = 235 + 60 * Math.sin(ph);
          const dx = ex - LX,
            dy = ey - LY,
            len = Math.max(1, Math.hypot(dx, dy)),
            nx = -dy / len,
            ny = dx / len,
            h0 = 8,
            h1 = 30 + len * 0.07,
            h2 = h1 * 0.35;
          const qq = (s, hh) =>
              `${(LX + nx * hh * s).toFixed(1)} ${(LY + ny * hh * s).toFixed(1)}`,
            ee = (s, hh) =>
              `${(ex + nx * hh * s).toFixed(1)} ${(ey + ny * hh * s).toFixed(1)}`;
          wtBm.setAttribute(
            "d",
            `M${qq(1, h0)} L${ee(1, h1)} L${ee(-1, h1)} L${qq(-1, h0)} Z`,
          );
          wtBm2.setAttribute(
            "d",
            `M${qq(1, 3)} L${ee(1, h2)} L${ee(-1, h2)} L${qq(-1, 3)} Z`,
          );
          wtPool.setAttribute("cx", ex.toFixed(1));
          wtPool.setAttribute("cy", ey.toFixed(1));
          wtPool.setAttribute("rx", (60 + len * 0.06).toFixed(1));
          const back = 0.55 + 0.45 * Math.max(0, Math.sin(ph));
          wtBeam.setAttribute(
            "opacity",
            (lit * flick * back * (0.9 + 0.1 * Math.sin(t * 7))).toFixed(3),
          );
          const al = c.tw(t, wtAt + 0.8, wtAt + 1.3, c.E.outExpo);
          if (wtLab) wtLab.style.opacity = al.toFixed(3);
          if (wtLab)
            wtLab.setAttribute(
              "transform",
              `translate(0 ${((1 - al) * -16).toFixed(1)})`,
            );
        }
        if (brEl) {
          const bp = (t0, k) => (t > t0 ? Math.exp(-(t - t0) * k) : 0);
          const sl = c.tw(t, brAt - 0.5, brAt + 0.05, c.E.outBack),
            sm = Math.min(1, sl),
            land = bp(brAt + 0.05, 6);
          brEl.style.opacity = Math.min(1, Math.max(0, sl) * 2).toFixed(3);
          brW.setAttribute(
            "transform",
            `translate(${(95 - (1 - sm) * 260).toFixed(1)} ${(470 - (1 - sm) * 60 + 6 * land).toFixed(1)}) rotate(${((1 - sm) * -14).toFixed(2)}) scale(${((0.7 + 0.3 * Math.min(1.05, sl)) * 1.25).toFixed(3)})`,
          );
          brBolts.forEach((b, k) => {
            const u = c.tw(
              t,
              brAt + 0.05 + k * 0.06,
              brAt + 0.2 + k * 0.06,
              c.E.outBack,
            );
            b.setAttribute(
              "opacity",
              Math.min(1, Math.max(0, u) * 2).toFixed(3),
            );
          });
          brFl.setAttribute("opacity", (0.5 * bp(brAt + 0.05, 5)).toFixed(3));
          const up =
            c.tw(t, brFlip - 0.12, brFlip + 0.06, c.E.in3) *
            (brOff != null
              ? 1 - c.tw(t, brOff - 0.1, brOff + 0.08, c.E.in3)
              : 1);
          brLev.setAttribute(
            "transform",
            `translate(49 ${(-236 / 2 + 148).toFixed(1)}) scale(1 ${(-1 + 2 * up).toFixed(3)})`,
          );
          const on = up > 0.5,
            isOff = brOff != null && t > brOff,
            armed = t > brFlip;
          brOn.setAttribute("r", armed ? "7" : "0");
          brOn.setAttribute("fill", on ? "#3ddc84" : "#ff4d5e");
          brOn.style.filter = `drop-shadow(0 0 ${(6 + 10 * Math.max(bp(brFlip, 2), brOff != null ? bp(brOff, 2) : 0)).toFixed(0)}px ${on ? "#3ddc84" : "#ff4d5e"})`;
          brBt.forEach((b, k) => {
            const lk = brLights[k] != null && t > brLights[k] && !isOff;
            b.setAttribute("x", armed && !isOff ? "22" : "4");
            b.setAttribute(
              "fill",
              lk ? BKC[k] : armed && !isOff ? "#9fb0c4" : "#5d6b80",
            );
            brBl[k].setAttribute(
              "fill",
              isOff ? "#2a3040" : lk ? BKC[k] : armed ? "#2f6a48" : "#2a3040",
            );
          });
          const gl = 0.25 + 0.1 * Math.sin(t * 2.6) + 0.6 * bp(brFlip, 1.6);
          brGlow.setAttribute("stroke", isOff ? "#ff4d5e" : "#3ddc84");
          brGlow.setAttribute(
            "stroke-opacity",
            (isOff ? 0.3 + 0.5 * bp(brOff, 1.2) : gl).toFixed(3),
          );
          brSh.setAttribute(
            "x",
            (-200 + (((t - brAt) * 260) % 700)).toFixed(1),
          );
          [
            [0, brFlip],
            [1, brOff != null ? brOff + 0.05 : 1e9],
          ].forEach(([k, t0]) => {
            const u = Math.min(1, Math.max(0, (t - t0) / 0.9)),
              r = brRings[k],
              w = 210 * 1.25 + 260 * c.E.out3(u),
              hh = 236 * 1.25 + 200 * c.E.out3(u);
            r.setAttribute("x", (95 - w / 2).toFixed(1));
            r.setAttribute("y", (470 - hh / 2).toFixed(1));
            r.setAttribute("width", w.toFixed(1));
            r.setAttribute("height", hh.toFixed(1));
            r.setAttribute(
              "opacity",
              (u > 0 && u < 1 ? (1 - u) * 0.85 : 0).toFixed(3),
            );
          });
        }
        if (haloEl) {
          const hp = (t0, k) => (t > t0 ? Math.exp(-(t - t0) * k) : 0);
          const hd = c.tw(t, haloAt, haloAt + 1.2, c.E.io3),
            hb = Math.min(1, hd * 2),
            hf = Math.max(0, Math.min(1, hd * 2 - 1)),
            lock = haloAt + 1.3,
            lk = t >= lock;
          haloEl.style.opacity = c.tw(t, haloAt - 0.1, haloAt + 0.2).toFixed(3);
          const ac = c.tw(t, haloAt, haloAt + 0.5, c.E.outBack);
          haic.style.opacity = Math.min(1, Math.max(0, ac) * 1.4).toFixed(3);
          haiw.setAttribute(
            "r",
            (110 + 10 * Math.sin(t * 3) + 50 * hp(lock, 2)).toFixed(1),
          );
          haisp.setAttribute(
            "transform",
            `translate(790 632) rotate(${((t * 40) % 360).toFixed(1)}) scale(${(Math.max(0, ac) * (1 + 0.2 * hp(lock, 3))).toFixed(3)})`,
          );
          const glow =
            (lk ? 0.3 + 0.1 * Math.sin(t * 2.6) : 0.2 * hd) +
            0.6 * hp(lock, 1.8);
          hrails.forEach((r) => {
            const sd = r.dataset.hr,
              u = sd[0] === "b" ? hb : hf;
            if (sd.endsWith("g")) {
              r.setAttribute(
                "stroke-opacity",
                (glow * (sd[0] === "b" ? 0.6 : 1)).toFixed(3),
              );
              r.style.strokeDasharray = "100 100";
              r.style.strokeDashoffset = (100 * (1 - u)).toFixed(2);
            } else if (sd.endsWith("st") && hd >= 1) {
              r.style.strokeDasharray = "1 5";
              r.style.strokeDashoffset = (-t * 8).toFixed(1);
            } else {
              r.style.strokeDasharray = "100 100";
              r.style.strokeDashoffset = (100 * (1 - u)).toFixed(2);
            }
          });
          hposts.forEach((g, k) => {
            const u = k / 24,
              a = c.tw(
                t,
                haloAt + u * 1.3,
                haloAt + 0.3 + u * 1.3,
                c.E.outBack,
              ),
              kk = Math.min(1, Math.max(0, a));
            g.style.opacity = Math.min(1, kk * 2).toFixed(3);
            g.setAttribute(
              "transform",
              `translate(0 ${((1 - kk) * -28).toFixed(1)})`,
            );
          });
          hfl.setAttribute(
            "opacity",
            c.tw(t, lock - 0.3, lock + 0.3).toFixed(3),
          );
          hws.forEach((w, k) => {
            const u = Math.max(0, Math.min(1, (t - lock - k * 0.16) / 1));
            w.setAttribute("rx", (250 + 190 * c.E.out3(u)).toFixed(1));
            w.setAttribute("ry", (58 + 44 * c.E.out3(u)).toFixed(1));
            w.setAttribute(
              "opacity",
              (u > 0 && u < 1 ? (1 - u) * 0.85 : 0).toFixed(3),
            );
          });
        }
        if (printG) {
          const cx = +printG.dataset.cx,
            cy = +printG.dataset.cy;
          const fu = c.tw(t, printAt, printAt + 0.9, c.E.io3);
          fprr.setAttribute("width", (+printG.dataset.w * fu).toFixed(1));
          const lockT = printAt + 1,
            pulse = Math.max(0, 1 - Math.abs(t - lockT) / 1.2);
          fpglow.setAttribute(
            "stroke-opacity",
            (0.25 + 0.1 * Math.sin(t * 2.4) + 0.5 * pulse).toFixed(3),
          );
          const se = c.tw(t, lockT - 0.2, lockT, c.E.in3);
          seal.style.opacity = se.toFixed(3);
          sealg.setAttribute(
            "transform",
            `translate(${cx} ${cy}) rotate(-14) scale(${(t < lockT ? 2 - se : 1 + 0.04 * Math.sin((t - lockT) * 3) * (t - lockT < 3 ? 1 : 0)).toFixed(3)})`,
          );
          const u = Math.max(0, Math.min(1, (t - lockT) / 0.9));
          sring.setAttribute(
            "opacity",
            (u > 0 && u < 1 ? (1 - u) * 0.8 : 0).toFixed(3),
          );
          sring.setAttribute(
            "transform",
            `translate(${cx} ${cy}) scale(${(1 + 1.2 * c.E.out3(u)).toFixed(3)}) translate(${-cx} ${-cy})`,
          );
          if (plate)
            plate.style.opacity = c.tw(t, lockT + 0.2, lockT + 0.6).toFixed(3);
        }
        if (lensG) {
          const lf = c.tw(t, lensAt, lensAt + 0.9, c.E.io3),
            lock = lensAt + 1,
            lk = t >= lock,
            pop = Math.max(0, 1 - Math.abs(t - lock) / 1.2);
          lring.setAttribute(
            "stroke-dashoffset",
            ((1 - lf) * 2 * Math.PI * +lring.getAttribute("r")).toFixed(1),
          );
          lglass.setAttribute(
            "opacity",
            (
              c.tw(t, lensAt, lock, c.E.out3) *
              (0.9 + 0.1 * Math.sin(t * 2))
            ).toFixed(3),
          );
          lfac.forEach((f, k) => {
            const a = c.tw(t, lensAt + k * 0.05, lensAt + 0.25 + k * 0.05);
            f.setAttribute(
              "opacity",
              (
                a *
                (0.55 + 0.35 * Math.sin(t * 3 + k * 0.8)) *
                (1 + 0.6 * pop)
              ).toFixed(3),
            );
          });
          lhl.setAttribute("opacity", c.tw(t, lock - 0.3, lock).toFixed(3));
          lglow.setAttribute(
            "stroke-opacity",
            (
              (lk ? 0.22 + 0.08 * Math.sin(t * 2.6) : 0.12 * lf) +
              0.6 * pop
            ).toFixed(3),
          );
          const u = Math.max(0, Math.min(1, (t - lock) / 1));
          lwave.setAttribute(
            "r",
            (+lring.getAttribute("r") * (1 + 0.8 * c.E.out3(u))).toFixed(1),
          );
          lwave.setAttribute(
            "opacity",
            (u > 0 && u < 1 ? (1 - u) * 0.85 : 0).toFixed(3),
          );
          if (llab) llab.style.opacity = c.tw(t, lock, lock + 0.4).toFixed(3);
          if (lcap)
            lcap.style.opacity = c.tw(t, lock + 0.1, lock + 0.5).toFixed(3);
          const R = +lring.getAttribute("r");
          lsig.forEach((g, i) => {
            const a = c.tw(
              t,
              lock + 0.2 + i * 0.12,
              lock + 0.5 + i * 0.12,
              c.E.outBack,
            );
            const ang =
              (i / lsig.length) * Math.PI * 2 + t * 0.45 - Math.PI / 2;
            g.style.opacity = Math.min(1, Math.max(0, a) * 1.6).toFixed(3);
            g.setAttribute(
              "transform",
              `translate(${(768 + Math.cos(ang) * R * 1.95).toFixed(1)} ${(40 + Math.sin(ang) * R * 1.25).toFixed(1)}) scale(${Math.max(0.001, a).toFixed(3)})`,
            );
          });
        }
        if (passG) {
          passG.style.opacity = c.tw(t, passAt, passAt + 0.3).toFixed(3);
          porbit.setAttribute(
            "stroke-dasharray",
            `${c.tw(t, passAt, passAt + 1.2, c.E.io3).toFixed(4)} 1`,
          );
          const kb = c.tw(t, passAt + 0.2, passAt + 0.8, c.E.outBack);
          pbook.style.opacity = Math.min(1, kb * 1.5).toFixed(3);
          pbook.setAttribute(
            "transform",
            `translate(0 ${((1 - kb) * 50).toFixed(1)})`,
          );
          pstamps.forEach((g, i) => {
            const a = passAt + 0.7 + i * 0.16,
              k = c.tw(t, a, a + 0.25, c.E.outBack);
            g.style.opacity = Math.min(1, k * 2).toFixed(3);
            g.setAttribute(
              "transform",
              `translate(${g.dataset.x} ${g.dataset.y}) scale(${Math.max(0.001, k * (1 + 0.15 * Math.max(0, 1 - (t - a) * 4))).toFixed(3)})`,
            );
          });
        }
        labs.forEach((l, i) => {
          const k = i < n ? c.tw(t, times[i], times[i] + 0.4) : 0;
          l.style.opacity = k.toFixed(3);
          const tx = l.querySelector("text");
          if (tx) tx.style.opacity = k.toFixed(3);
          if (nodes[i]) nodes[i].style.opacity = (0.3 + 0.7 * k).toFixed(3);
        });
        if (sweep)
          sweep.setAttribute("y", (1300 - ((t * 260) % 1700)).toFixed(0));
        if (twin) {
          // band first, then the tether draws out, then the ghost berg surfaces beside it
          const kb = c.tw(t, twinAt, twinAt + 0.6, c.E.out3);
          twin.style.opacity = kb.toFixed(3);
          twin.style.transform = `translateY(${((1 - kb) * 50).toFixed(1)}px)`;
          const kl = c.tw(t, twinAt + 0.3, twinAt + 1.2, c.E.out3);
          if (twLine) {
            twLine.setAttribute(
              "stroke-dasharray",
              `${(kl * (700 + 1.2 * +(twLine.dataset.gs || 0))).toFixed(1)} 4000`,
            );
          }
          const kg = c.tw(t, twinAt + 0.9, twinAt + 1.8, c.E.out3);
          if (ghost) {
            ghost.style.opacity = (0.75 * kg).toFixed(3);
            ghost.style.transform = `translateY(${((1 - kg) * 40 + Math.sin(t * 1.3) * 4).toFixed(1)}px)`;
          }
          if (twLab)
            twLab.style.opacity = c
              .tw(t, twinAt + 1.6, twinAt + 2.1)
              .toFixed(3);
        }
        if (eyeG) {
          // the band unfolds from its middle line
          const k = c.tw(t, eyeAt, eyeAt + 0.6, c.E.out3);
          eyeG.style.opacity = k.toFixed(3);
          eyeG.setAttribute(
            "transform",
            `translate(0 ${(390 * (1 - k)).toFixed(1)}) scale(1 ${Math.max(0.001, k).toFixed(3)})`,
          );
        }
        if (coreG) {
          const k = c.tw(t, coreAt, coreAt + 0.6, c.E.outBack);
          coreG.style.opacity = Math.min(1, k * 1.6).toFixed(3);
          coreG.setAttribute(
            "transform",
            `translate(790 640) scale(${Math.max(0.001, 0.4 + 0.6 * k).toFixed(3)})`,
          );
          coreMove(t);
        }
        if (meterG) {
          // the orbit draws round, its ticks drift; the gauge needle settles; each tag flips $ -> its price
          meterG.style.opacity = c.tw(t, meterAt, meterAt + 0.3).toFixed(3);
          const ko = c.tw(t, meterAt, meterAt + 1, c.E.io3);
          orbit.setAttribute("stroke-dasharray", `${ko.toFixed(4)} 1`);
          oticks.setAttribute("stroke-dashoffset", (-t * 60).toFixed(1));
          oticks.style.opacity = ko.toFixed(3);
          if (mg) {
            const kg = c.tw(t, meterAt + 0.3, meterAt + 0.8, c.E.outBack);
            // when the core vault arrives it takes the gauge's place
            const gone = coreG ? 1 - c.tw(t, coreAt - 0.3, coreAt + 0.1) : 1;
            mg.style.opacity = (Math.min(1, kg * 1.5) * gone).toFixed(3);
            mg.setAttribute(
              "transform",
              `translate(800 620) scale(${Math.max(0.001, 0.5 + 0.5 * kg).toFixed(3)})`,
            );
            const nv = e.meter.needle != null ? e.meter.needle : 0.3;
            const a =
              -135 +
              270 * nv * c.tw(t, meterAt + 0.5, meterAt + 1.6, c.E.outBack);
            needle.setAttribute("transform", `rotate(${a.toFixed(1)})`);
          }
          mtags.forEach((m) => {
            const k = c.tw(t, m.in, m.in + 0.35, c.E.out3);
            const f = c.tw(t, m.flip - 0.15, m.flip + 0.15, c.E.lin);
            const sy = Math.abs(Math.cos(Math.PI * f));
            m.g.setAttribute(
              "transform",
              `translate(${(m.x + (1 - k) * 40).toFixed(1)} ${m.y}) scale(1 ${Math.max(0.02, sy).toFixed(3)})`,
            );
            m.g.style.opacity = k.toFixed(3);
            if (m.line) m.line.style.opacity = k.toFixed(3);
            m.q.style.opacity = f < 0.5 ? "1" : "0";
            m.v.style.opacity = f < 0.5 ? "0" : "1";
          });
        }
        if (arm) {
          // rises up from below, then settles under the keel with a soft glow pulse
          const k = c.tw(t, armAt, armAt + 0.7, c.E.out3);
          arm.style.opacity = k.toFixed(3);
          arm.style.transform = `translateY(${((1 - k) * 60).toFixed(1)}px) scale(${(0.9 + 0.1 * k).toFixed(3)})`;
          arm.style.transformOrigin = "50% 85%";
        }
      };
    },
  };
  X.skyline = {
    absolute: true,
    markup: (e, p) =>
      window.SKY
        ? `<div style="position:absolute;left:0;top:${e.y != null ? e.y : 560}px">${window.SKY.html(`${p}k${e.__i}`, e.seed || 7)}</div>`
        : "",
    setup: (node, e, c) => {
      const wins = Array.from(node.querySelectorAll(`.${c.p}k${e.__i}-win`));
      const base = wins.map((w) => +w.getAttribute("opacity"));
      const ph = wins.map(() => c.r() * 6.28);
      return (t) =>
        wins.forEach((w, i) => {
          w.setAttribute(
            "opacity",
            (base[i] * (0.75 + 0.25 * Math.sin(t * 1.3 + ph[i]))).toFixed(2),
          );
        });
    },
  };

  // A shopfront on a street: a fascia sign, an awning, a window and a door with a hanging sign.
  // "lit" (default) glows warm; "dim" is a dark neighbour. The window shows app screenshots
  // ("photos") or two paned windows either side of the door ("panes", a restaurant). The door
  // can swing open on a beat as its sign flips (CLOSED -> OPEN); a small letter can hide on the fascia.
  X.shopfront = {
    enter: "rise",
    css: (p) => `
      .${p}-sfo { position: relative; }
      .${p}-sfrb { position: absolute; left: 50%; top: 0; transform: translateX(-50%); height: 66px; padding: 4px 56px 0; border-radius: 10px 10px 40px 40px / 10px 10px 18px 18px; background: linear-gradient(90deg, #ff9f43, #ff5c8a 55%, #a78bff); color: #fff; font-size: 48px; letter-spacing: 0.04em; white-space: nowrap; display: flex; align-items: center; box-shadow: 0 10px 30px rgba(0,0,0,0.35); }
      .${p}-sfbd { position: absolute; left: 0; right: 0; bottom: 0; background: linear-gradient(180deg, #1d1a46, #17143a); border: 3px solid #3a3580; border-bottom: none; }
      .${p}-sffa { position: absolute; display: flex; align-items: center; gap: 16px; padding: 0 26px; border-radius: 16px; white-space: nowrap; overflow: hidden; box-sizing: border-box; }
      .${p}-sfnm { font-family: "DM Sans", sans-serif; font-weight: 800; color: #fff; letter-spacing: -0.01em; }
      .${p}-sfsb { font-size: 22px; letter-spacing: 0.16em; color: #ffc857; padding-top: 6px; }
      .${p}-sflt { margin-left: auto; line-height: 1.1; opacity: 0.85; }
      .${p}-sfaw { position: absolute; }
      .${p}-sfwn { position: absolute; border-radius: 10px; overflow: hidden; box-sizing: border-box; border: 8px solid #2c2860; background: #2c2760; }
      .${p}-sfwl { position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 30%, #ffdca3 0%, #ffb067 45%, #b9573a 100%); }
      .${p}-sfph { position: absolute; border-radius: 12px; overflow: hidden; border: 3px solid #1a1840; box-shadow: 0 10px 20px rgba(0,0,0,0.35); }
      .${p}-sfpn { position: absolute; inset: 0; background: linear-gradient(#2c2860, #2c2860) 50% 0 / 6px 100% no-repeat, linear-gradient(#2c2860, #2c2860) 0 50% / 100% 6px no-repeat; }
      .${p}-sfdf { position: absolute; bottom: 0; background: #2a1d3a; border: 4px solid #3a3580; border-bottom: none; border-radius: 6px 6px 0 0; box-sizing: border-box; perspective: 900px; }
      .${p}-sfdr { position: absolute; inset: 4px 4px 0 4px; background: #4a2e3e; border-radius: 4px 4px 0 0; transform-origin: 0 50%; }
      .${p}-sfdg { position: absolute; left: 12%; right: 12%; top: 6%; height: 44%; border-radius: 6px; background: rgba(255,207,138,0.5); }
      .${p}-sfdk { position: absolute; right: 10%; top: 56%; width: 14px; height: 14px; border-radius: 50%; background: #ffc857; }
      .${p}-sfds { position: absolute; left: 50%; top: 64%; transform: translateX(-50%); padding: 6px 12px 3px; border-radius: 6px; background: #1a0f20; border: 2px solid #ffc857; color: #ffc857; font-size: 22px; letter-spacing: 0.12em; white-space: nowrap; }
      .${p}-sfgl { position: absolute; left: 4%; right: 4%; height: 48px; border-radius: 50%; background: #ffb067; filter: blur(14px); }`,
    markup: (e, p, h) => {
      const W = e.w || 760,
        H = e.h || 520,
        dim = e.style === "dim";
      const top = e.banner ? 96 : 0;
      const body = H - top;
      const faH = Math.round(Math.max(64, Math.min(110, body * 0.18)));
      const faY = top + 28;
      const awY = faY + faH + 18;
      const awning = dim ? "none" : e.awning || "gradient";
      const awH = awning === "none" ? 0 : 50;
      const winY = awY + awH + (awning === "none" ? 6 : 34);
      const winH = Math.max(80, H - winY - 40);
      const panes = e.window === "panes" || dim;
      const doorW = Math.round(Math.max(90, W * 0.2));
      const doorH = Math.max(120, H - awY - awH - 26);
      const doorX =
        panes && !dim ? Math.round((W - doorW) / 2) : W - doorW - 36;
      const id = `${p}s${e.__i}`;
      const col = h.color(e.color, dim ? "#4f8cff" : "#ffc857");
      // the awning: a sloped band (the series gradient, or candy stripes), then a row of scallops
      const nS = Math.max(6, Math.round((W - 60) / 70));
      const sw = (W - 60) / nS;
      const stripes = awning === "stripes";
      const stripe = (k) => (k % 2 ? "#ffffff" : "#ff5c8a");
      const band = stripes
        ? Array.from(
            { length: nS },
            (_, k) =>
              `<path d="M${(20 + (k * (W - 40)) / nS).toFixed(1)} 0 H${(20 + ((k + 1) * (W - 40)) / nS).toFixed(1)} L${(30 + (k + 1) * sw).toFixed(1)} ${awH} H${(30 + k * sw).toFixed(1)} Z" fill="${stripe(k)}"/>`,
          ).join("")
        : `<path d="M20 0 H${W - 20} L${W - 30} ${awH} H30 Z" fill="url(#${id}g)"/>`;
      const scallops = Array.from(
        { length: nS },
        (_, k) =>
          `<path d="M${(30 + k * sw).toFixed(1)} ${awH} q${(sw / 2).toFixed(1)} 26 ${sw.toFixed(1)} 0" fill="${stripes ? stripe(k) : k % 2 ? "#ff5c8a" : "#ff9f43"}"/>`,
      ).join("");
      const aw =
        awning === "none"
          ? ""
          : `<svg class="${p}-sfaw" style="left:0;top:${awY}px" width="${W}" height="${awH + 28}" viewBox="0 0 ${W} ${awH + 28}"><defs><linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff9f43"/><stop offset="0.55" stop-color="#ff5c8a"/><stop offset="1" stop-color="#a78bff"/></linearGradient></defs>${band}${scallops}</svg>`;
      // the window(s): warm light inside a lit shop, dull panes in a dim one
      const win = (x, w, inner) =>
        `<div class="${p}-sfwn" style="left:${x}px;top:${winY}px;width:${w}px;height:${winH}px">${dim ? "" : `<div class="${p}-sfwl" data-light></div>`}${inner}</div>`;
      let windows = "";
      if (dim) {
        const ww = (W - 100) / 3;
        windows = [0, 1, 2]
          .map((k) =>
            win(Math.round(40 + k * (ww + 10)), Math.round(ww - 10), ""),
          )
          .join("");
      } else if (panes) {
        const ww = Math.round(doorX - 70);
        windows =
          win(36, ww, `<div class="${p}-sfpn"></div>`) +
          win(doorX + doorW + 34, ww, `<div class="${p}-sfpn"></div>`);
      } else {
        const ww = doorX - 36 - 30;
        const n = 5,
          gap = Math.round(ww * 0.035),
          tw = Math.floor((ww - 16 - gap * (n + 1)) / n),
          th = Math.round(Math.min(winH - 16 - 50, tw * 1.95));
        const tiles = Array.from(
          { length: n },
          (_, k) =>
            `<div class="${p}-sfph" style="left:${gap + k * (tw + gap)}px;top:${Math.round((winH - 16 - th) / 2)}px;width:${tw}px;height:${th}px">${window.GLIMPSE ? window.GLIMPSE.art([1, 2, 3, 0, 5][k], tw, th, `${id}a${k}`) : ""}</div>`,
        ).join("");
        windows = win(36, ww, tiles);
      }
      const door = dim
        ? ""
        : `<div class="${p}-sfdf" style="left:${doorX}px;width:${doorW}px;height:${doorH}px"><div class="${p}-sfdr" data-door><div class="${p}-sfdg"></div><div class="${p}-sfdk"></div>${e.door ? `<div class="${p}-sfds mono" data-sign>${h.esc(e.door)}</div><div class="${p}-sfds mono" data-sign2 style="opacity:0;color:#3ddc84;border-color:#3ddc84">${h.esc(e.openText || "OPEN")}</div>` : ""}</div></div>`;
      const fascia = dim
        ? `<div class="${p}-sffa" style="left:30px;top:${faY}px;width:${W - 60}px;height:${Math.round(faH * 0.7)}px;justify-content:center;background:#0e0c26;border:2px solid color-mix(in srgb, ${col} 50%, transparent)"><span class="mono" style="font-size:22px;letter-spacing:0.2em;color:${col};opacity:0.8">${h.esc(e.name || "")}</span></div>`
        : `<div class="${p}-sffa" style="left:40px;top:${faY}px;width:${W - 80}px;height:${faH}px;background:linear-gradient(180deg, #1e1b48, #120f30);border:3px solid rgba(255,200,87,0.6);box-shadow:0 0 40px rgba(255,159,67,0.35)"><span class="${p}-sfnm" style="font-size:${Math.round(faH * 0.48)}px">${h.esc(e.name || "")}</span>${e.sub ? `<span class="${p}-sfsb mono">${h.esc(e.sub)}</span>` : ""}${e.letter ? `<span class="${p}-sflt serif" style="font-size:${Math.round(faH * 0.42)}px;${h.ink("gradient")}">${h.esc(e.letter)}</span>` : ""}</div>`;
      return `<div class="${p}-sfo" style="width:${W}px;height:${H}px">
        ${dim ? "" : `<div class="${p}-sfgl" data-glow style="top:${H - 26}px"></div>`}
        <div class="${p}-sfbd" style="top:${top}px"></div>
        ${e.banner ? `<div class="${p}-sfrb bebas">${h.esc(e.banner)}</div>` : ""}
        ${fascia}${aw}${windows}${door}
      </div>`;
    },
    setup: (node, e, c) => {
      const lights = Array.from(node.querySelectorAll("[data-light]"));
      const glow = node.querySelector("[data-glow]");
      const door = node.querySelector("[data-door]");
      const s1 = node.querySelector("[data-sign]");
      const s2 = node.querySelector("[data-sign2]");
      const lightAt = e.light != null ? c.T(e.light, c.tIn) : null;
      const openAt = e.open != null ? c.T(e.open, c.tIn + 1) : null;
      return (t) => {
        const k = lightAt == null ? 1 : c.tw(t, lightAt, lightAt + 0.6);
        lights.forEach((l) => (l.style.opacity = k.toFixed(3)));
        if (glow) glow.style.opacity = (0.18 * k).toFixed(3);
        if (openAt != null) {
          const o = c.tw(t, openAt, openAt + 0.7, c.E.io3);
          if (door)
            door.style.transform = `rotateY(${(-62 * o).toFixed(2)}deg)`;
          const f = c.tw(t, openAt - 0.1, openAt + 0.2);
          if (s1) s1.style.opacity = (1 - f).toFixed(3);
          if (s2) s2.style.opacity = f.toFixed(3);
        }
      };
    },
  };

  // A crack: a jagged hairline that shoots out from (x, y) along `angle` on a beat, with a few
  // branches. Seeded, so the same every render.
  X.crack = {
    enter: "fade",
    markup: (e, p, h) => {
      const r = seeded(e.seed != null ? e.seed : 11);
      const L = e.length || 900,
        a0 = ((e.angle || 0) * Math.PI) / 180,
        jag = e.jag != null ? e.jag : 40,
        w = e.width || 3;
      const col = h.color(e.color, "#ff4d5e");
      const line = (x0, y0, ang, len, amp) => {
        const n = Math.max(3, Math.round(len / 70));
        const pts = [[x0, y0]];
        const nx = -Math.sin(ang),
          ny = Math.cos(ang);
        for (let k = 1; k <= n; k++) {
          const d = (len * k) / n,
            off = k < n ? (r() - 0.5) * amp : (r() - 0.5) * amp * 0.5;
          pts.push([
            x0 + Math.cos(ang) * d + nx * off,
            y0 + Math.sin(ang) * d + ny * off,
          ]);
        }
        return pts;
      };
      const main = line(0, 0, a0, L, jag);
      const parts = [{ pts: main, w, k0: 0, share: 1 }];
      const nb = e.branches != null ? e.branches : 3;
      for (let b = 0; b < nb; b++) {
        const at = 0.2 + r() * 0.65;
        const i = Math.max(
          1,
          Math.min(main.length - 2, Math.round(at * (main.length - 1))),
        );
        const side = b % 2 ? 1 : -1;
        const ang = a0 + side * (0.5 + r() * 0.6);
        parts.push({
          pts: line(
            main[i][0],
            main[i][1],
            ang,
            L * (0.14 + r() * 0.2),
            jag * 0.7,
          ),
          w: Math.max(1, w * 0.62),
          k0: i / (main.length - 1),
          share: 0.45,
        });
      }
      e.__crack = parts.map((q) => ({ k0: q.k0, share: q.share }));
      const d = (pts) =>
        "M" +
        pts.map((q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(" L");
      return `<svg width="2" height="2" style="position:absolute;left:0;top:0;overflow:visible;filter:drop-shadow(0 0 6px ${col})">${parts
        .map(
          (q, i) =>
            `<path data-ck="${i}" d="${d(q.pts)}" fill="none" stroke="${col}" stroke-width="${q.w.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`,
        )
        .join("")}</svg>`;
    },
    setup: (node, e, c) => {
      const paths = Array.from(node.querySelectorAll("[data-ck]"));
      const at = c.T(e.at, c.tIn);
      const dur = e.dur || 0.16;
      const meta = e.__crack || [];
      const lens = paths.map((q) =>
        q.getTotalLength ? q.getTotalLength() : 1000,
      );
      paths.forEach((q, i) => q.setAttribute("stroke-dasharray", `${lens[i]}`));
      return (t) =>
        paths.forEach((q, i) => {
          const m = meta[i] || { k0: 0, share: 1 };
          const s = at + m.k0 * dur;
          const k = c.tw(t, s, s + dur * m.share, c.E.out2);
          q.setAttribute("stroke-dashoffset", (lens[i] * (1 - k)).toFixed(1));
          q.style.opacity = k > 0 ? "1" : "0";
        });
    },
  };

  // A labelled switch that slides on or off on beats: a settings row, or a row on a card.
  X.toggle = {
    enter: "rise",
    css: (p) => `
      .${p}-tgo { display: flex; align-items: center; gap: 22px; white-space: nowrap; box-sizing: border-box; }
      .${p}-tgo.${p}-tgc { justify-content: space-between; padding: 18px 26px; border-radius: 18px; background: rgba(21,26,38,0.92); border: 1.5px solid rgba(255,255,255,0.1); }
      .${p}-tgk { position: relative; flex: none; width: 88px; height: 48px; border-radius: 24px; background: #2a3042; }
      .${p}-tgk i { position: absolute; left: 5px; top: 5px; width: 38px; height: 38px; border-radius: 50%; background: #c9ccd8; box-shadow: 0 3px 8px rgba(0,0,0,0.4); }
      .${p}-tgl b { position: relative; display: inline-block; font-size: 32px; font-weight: 600; color: #f2f3f7; }
      .${p}-tgl b u { position: absolute; left: -2px; right: -2px; top: 52%; height: 3px; border-radius: 2px; background: #8a90a2; transform-origin: 0 50%; transform: scaleX(0); }
      .${p}-tgl small { display: block; margin-top: 4px; font-size: 18px; color: #8a90a2; }`,
    markup: (e, p, h) => {
      const card = e.style === "card";
      // `size` (the label's pixels, default 32) scales the switch with it
      const z = e.size ? e.size / 32 : 1;
      const sw = `<div class="${p}-tgk" data-track${e.size ? ` style="width:${Math.round(88 * z)}px;height:${Math.round(48 * z)}px;border-radius:${Math.round(24 * z)}px"` : ""}><i data-knob${e.size ? ` style="left:${Math.round(5 * z)}px;top:${Math.round(5 * z)}px;width:${Math.round(38 * z)}px;height:${Math.round(38 * z)}px"` : ""}></i></div>`;
      const lab = `<div class="${p}-tgl"><b${e.size ? ` style="font-size:${e.size}px"` : ""}>${h.esc(e.label || "")}<u data-strike></u></b>${e.sub ? `<small class="mono">${h.esc(e.sub)}</small>` : ""}</div>`;
      return `<div class="${p}-tgo${card ? ` ${p}-tgc` : ""}" style="${e.w ? `width:${e.w}px;` : ""}">${card ? lab + sw : sw + lab}</div>`;
    },
    setup: (node, e, c) => {
      const track = node.querySelector("[data-track]"),
        knob = node.querySelector("[data-knob]"),
        strike = node.querySelector("[data-strike]"),
        label = node.querySelector(`.${c.p}-tgl b`);
      const on = rgbOf(c.color(e.color, "#3ddc84"));
      const z = e.size ? e.size / 32 : 1;
      const flips = (e.flips || [])
        .map((a) => c.T(a, null))
        .filter((v) => v != null)
        .sort((a, b) => a - b);
      return (t) => {
        // each flip slides the switch to the other side, from wherever it is
        let v = e.on ? 1 : 0;
        flips.forEach((f) => {
          const target = v > 0.5 ? 0 : 1;
          v += (target - v) * c.tw(t, f, f + 0.28, c.E.io3);
        });
        knob.style.transform = `translateX(${(40 * z * v).toFixed(1)}px)`;
        knob.style.background = rgba(
          mixRgb([201, 204, 216], [255, 255, 255], v),
        );
        track.style.background = rgba(mixRgb([42, 48, 66], on, v));
        track.style.boxShadow =
          v > 0.01 ? `0 0 ${(22 * v).toFixed(0)}px ${rgba(on, 0.5 * v)}` : "";
        if (e.strike) {
          strike.style.transform = `scaleX(${(1 - v).toFixed(3)})`;
          label.style.color = rgba(mixRgb([138, 144, 162], [242, 243, 247], v));
        }
      };
    },
  };

  // A heart-monitor trace that sweeps left to right: a beat at `bpm` (rising to `bpmTo`), big
  // spikes on given beats, and an optional flatline from a beat.
  X.ekg = {
    css: (p) => `
      .${p}-ekgg { position: absolute; inset: 0; background-image: linear-gradient(rgba(255,77,94,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(255,77,94,0.07) 1px, transparent 1px); background-size: 40px 40px; }`,
    markup: (e, p, h) => {
      const W = e.w || 1600,
        H = e.h || 260;
      const col = h.color(e.color, "#ff4d5e");
      const sw = e.width || 4;
      return `<div style="position:relative;width:${W}px;height:${H}px">${e.grid ? `<div class="${p}-ekgg"></div>` : ""}<svg width="${W}" height="${H}" style="position:absolute;left:0;top:0;overflow:visible"><g style="filter:drop-shadow(0 0 8px ${col})"><path data-ea fill="none" stroke="${col}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"/><path data-eb fill="none" stroke="${col}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"/></g><circle data-eh r="7" fill="#fff" style="filter:drop-shadow(0 0 10px ${col})"/></svg></div>`;
    },
    setup: (node, e, c) => {
      const W = e.w || 1600,
        H = e.h || 260;
      const A = node.querySelector("[data-ea]"),
        B = node.querySelector("[data-eb]"),
        head = node.querySelector("[data-eh]");
      const t0 = c.tIn,
        end = Math.min(c.DUR, c.tOut);
      const sweep = e.sweep || 3;
      const b0 = e.bpm != null ? e.bpm : 72,
        b1 = e.bpmTo != null ? e.bpmTo : b0;
      const flat = e.flat != null ? c.T(e.flat, null) : null;
      // the beats, laid out once: the rate moves from bpm to bpmTo across the element's life
      const beats = [];
      if (b0 > 0)
        for (let s = t0 + 0.25; s < end + 0.5 && beats.length < 2000;) {
          beats.push({ t: s, a: 1 });
          const q = Math.max(
            0,
            Math.min(1, (s - t0) / Math.max(0.1, end - t0)),
          );
          s += 60 / Math.max(20, b0 + (b1 - b0) * q);
        }
      (e.spikes || []).forEach((a) => {
        const s = c.T(a, null);
        if (s != null) beats.push({ t: s, a: e.spikeSize || 1.7 });
      });
      const g = (x, m, s) => Math.exp(-(((x - m) / s) ** 2));
      // one beat: P wave, Q dip, R spike, S dip, T wave (seconds from the R peak)
      const shape = (d) =>
        0.12 * g(d, -0.17, 0.03) -
        0.12 * g(d, -0.025, 0.008) +
        g(d, 0, 0.011) -
        0.32 * g(d, 0.024, 0.01) +
        0.24 * g(d, 0.2, 0.045);
      const sig = (s) => {
        if (flat != null && s >= flat) return 0;
        let v = 0;
        for (const b of beats)
          if (Math.abs(s - b.t) < 0.4 && (flat == null || b.t < flat))
            v += b.a * shape(s - b.t);
        return v;
      };
      const Y = (v) => (H / 2 - v * H * 0.42).toFixed(1);
      const gap = Math.max(24, W * 0.03);
      return (t) => {
        const run = t - t0;
        if (run <= 0) {
          A.setAttribute("d", "");
          B.setAttribute("d", "");
          head.setAttribute("opacity", "0");
          return;
        }
        const hx = ((run % sweep) / sweep) * W;
        // left of the head: this sweep; right of the gap: what the last sweep wrote
        const seg = (x0, x1, back) => {
          let d = "";
          for (let x = x0; x <= x1; x += 2) {
            const s = t - ((back ? hx + W - x : hx - x) / W) * sweep;
            if (s < t0) continue;
            d += `${d ? " L" : "M"}${x.toFixed(0)} ${Y(sig(s))}`;
          }
          return d;
        };
        A.setAttribute("d", seg(0, hx, false));
        B.setAttribute("d", hx + gap < W ? seg(hx + gap, W, true) : "");
        head.setAttribute("cx", hx.toFixed(1));
        head.setAttribute("cy", Y(sig(t)));
        head.setAttribute("opacity", "1");
      };
    },
  };

  // A rotating dotted globe: land as dots, a light graticule, and regions (glowing clusters with
  // labels) that can go dark on beats, one after another as a wave.
  X.globe = {
    enter: "fade",
    css: (p) => `
      .${p}-glb { position: relative; }
      .${p}-glb svg { position: absolute; left: 0; top: 0; overflow: visible; }
      .${p}-glbl { position: absolute; left: 0; top: 0; height: 34px; padding: 0 14px; border-radius: 17px; display: flex; align-items: center; gap: 8px; font-size: 19px; letter-spacing: 0.18em; white-space: nowrap; background: rgba(8,12,26,0.85); opacity: 0; }
      .${p}-glbl i { width: 9px; height: 9px; border-radius: 50%; flex: none; }
      .${p}-glba { position: absolute; left: 0; top: 0; opacity: 0; }`,
    markup: (e, p, h) => {
      const R = e.r || 260,
        S = 2 * R + 80,
        cx = S / 2;
      const col = h.color(e.color, "#22d3ee");
      const id = `${p}g${e.__i}`;
      const land = (lon, lat) =>
        WORLD_BL.some(
          ([a, b, rx, ry]) => ((lon - a) / rx) ** 2 + ((lat - b) / ry) ** 2 < 1,
        );
      const pts = [];
      const step = e.dot || 3.4;
      for (let lat = -56; lat <= 74; lat += step) {
        const dl = step / Math.max(0.2, Math.cos((lat * Math.PI) / 180));
        for (let lon = -180; lon < 180; lon += dl)
          if (land(lon, lat)) pts.push([lon, lat]);
      }
      e.__globe = pts;
      const rs = seeded(e.seed != null ? e.seed : 5);
      const regions = (e.regions || [])
        .map((q, i) => {
          const rc = h.color(q.color, col);
          const cl = Array.from({ length: 7 }, () => {
            const a = rs() * 6.28,
              d = 4 + rs() * 16;
            return `<circle cx="${(Math.cos(a) * d).toFixed(1)}" cy="${(Math.sin(a) * d).toFixed(1)}" r="${(2 + rs() * 2).toFixed(1)}" fill="#ffd27a"/>`;
          }).join("");
          return `<g data-rg="${i}" opacity="0"><circle data-rglow r="30" fill="${rc}" fill-opacity="0.28"/><circle data-rring r="34" fill="none" stroke="#ff4d5e" stroke-width="3" opacity="0"/><g data-rcl>${cl}</g></g>`;
        })
        .join("");
      const labels = (e.regions || [])
        .map((q, i) =>
          q.label
            ? `<div class="${p}-glbl mono" data-rl="${i}" style="color:${h.color(q.color, col)};border:2px solid color-mix(in srgb, ${h.color(q.color, col)} 60%, transparent)"><i style="background:#3ddc84;box-shadow:0 0 8px #3ddc84"></i><span>${h.esc(q.label)}</span></div>`
            : "",
        )
        .join("");
      // the series app's tile sitting in a region (it blinks out when the region goes dark)
      const apps = (e.regions || [])
        .map((q, i) =>
          q.app && window.GLIMPSE
            ? `<div class="${p}-glba" data-ra="${i}">${window.GLIMPSE.logo(46)}</div>`
            : "",
        )
        .join("");
      return `<div class="${p}-glb" style="width:${S}px;height:${S}px"><svg width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">
        <defs><radialGradient id="${id}s" cx="0.4" cy="0.35" r="0.75"><stop offset="0" stop-color="#1b2a5a"/><stop offset="0.7" stop-color="#0c1430"/><stop offset="1" stop-color="#070b1c"/></radialGradient></defs>
        <circle cx="${cx}" cy="${cx}" r="${R + 26}" fill="none" stroke="${col}" stroke-opacity="0.18" stroke-width="18" style="filter:blur(10px)"/>
        <circle cx="${cx}" cy="${cx}" r="${R}" fill="url(#${id}s)" stroke="${col}" stroke-opacity="0.55" stroke-width="2.5"/>
        <path data-grat fill="none" stroke="${col}" stroke-opacity="0.16" stroke-width="1.5"/>
        <g data-dots>${pts.map(() => `<circle r="${Math.max(1.6, R * 0.0085).toFixed(2)}" fill="${col}"/>`).join("")}</g>
        <path data-arcs fill="none" stroke="${col}" stroke-opacity="0.75" stroke-width="2.5" stroke-dasharray="7 9"/>
        ${regions}</svg>${labels}${apps}</div>`;
    },
    setup: (node, e, c) => {
      const R = e.r || 260,
        cx = R + 40;
      const tilt = ((e.tilt != null ? e.tilt : 18) * Math.PI) / 180;
      const spin = e.spin != null ? e.spin : 8;
      const lon0 = e.lon || 0;
      const dots = Array.from(node.querySelectorAll("[data-dots] circle"));
      const grat = node.querySelector("[data-grat]"),
        arcs = node.querySelector("[data-arcs]");
      const rg = Array.from(node.querySelectorAll("[data-rg]"));
      const rl = {};
      node.querySelectorAll("[data-rl]").forEach((l) => (rl[l.dataset.rl] = l));
      const ra = {};
      node.querySelectorAll("[data-ra]").forEach((l) => (ra[l.dataset.ra] = l));
      const regs = (e.regions || []).map((q, i) => ({
        q,
        at: c.T(q.at, c.tIn + 0.4 + i * 0.2),
        dark: q.dark != null ? c.T(q.dark, null) : null,
        g: rg[i],
        glow: rg[i].querySelector("[data-rglow]"),
        ring: rg[i].querySelector("[data-rring]"),
        cl: rg[i].querySelector("[data-rcl]"),
        lab: rl[i],
        app: ra[i] || null,
        appAt:
          q.app && q.app !== true
            ? c.T(q.app, null)
            : c.T(q.at, c.tIn + 0.4 + i * 0.2) + 0.3,
        dot: rl[i] ? rl[i].querySelector("i") : null,
        txt: rl[i] ? rl[i].querySelector("span") : null,
        base: rgbOf(c.color(q.color, c.color(e.color, "#22d3ee"))),
      }));
      const D = Math.PI / 180;
      const proj = (lon, lat, rot, rad) => {
        const l = (lon - rot) * D,
          f = lat * D,
          r0 = rad || R;
        const x = r0 * Math.cos(f) * Math.sin(l),
          y0 = r0 * Math.sin(f),
          z0 = r0 * Math.cos(f) * Math.cos(l);
        return [
          cx + x,
          cx - (y0 * Math.cos(tilt) - z0 * Math.sin(tilt)),
          y0 * Math.sin(tilt) + z0 * Math.cos(tilt),
        ];
      };
      const curve = (list) => {
        let d = "",
          pen = false;
        list.forEach(([x, y, z]) => {
          if (z > 0) {
            d += `${pen ? " L" : " M"}${x.toFixed(1)} ${y.toFixed(1)}`;
            pen = true;
          } else pen = false;
        });
        return d;
      };
      const RED = [255, 77, 94],
        GREEN = [61, 220, 132];
      return (t) => {
        // the globe turns west to east: the centre longitude grows with time
        const rot = lon0 + spin * (t - c.tIn);
        // dots: front side only, dimmer toward the rim
        e.__globe.forEach(([lon, lat], i) => {
          const [x, y, z] = proj(lon, lat, rot);
          const d = dots[i];
          if (z <= 0) d.setAttribute("opacity", "0");
          else {
            d.setAttribute("cx", x.toFixed(1));
            d.setAttribute("cy", y.toFixed(1));
            d.setAttribute("opacity", (0.2 + 0.7 * (z / R)).toFixed(2));
          }
        });
        let g = "";
        for (let m = -180; m < 180; m += 30)
          g += curve(
            Array.from({ length: 37 }, (_, k) => proj(m, -90 + k * 5, rot)),
          );
        for (let f = -60; f <= 60; f += 30)
          g += curve(
            Array.from({ length: 73 }, (_, k) => proj(-180 + k * 5, f, rot)),
          );
        grat.setAttribute("d", g);
        // dashed arcs between neighbouring regions, lifted a little off the surface
        let a = "";
        if (e.arcs)
          for (let i = 0; i + 1 < regs.length; i++) {
            const A = regs[i].q,
              B = regs[i + 1].q;
            if (t < Math.max(regs[i].at, regs[i + 1].at) + 0.3) continue;
            a += curve(
              Array.from({ length: 31 }, (_, k) => {
                const u = k / 30;
                return proj(
                  A.lon + (B.lon - A.lon) * u,
                  A.lat + (B.lat - A.lat) * u,
                  rot,
                  R * (1 + 0.12 * Math.sin(Math.PI * u)),
                );
              }),
            );
          }
        arcs.setAttribute("d", a);
        regs.forEach((s) => {
          const [x, y, z] = proj(s.q.lon, s.q.lat, rot, R * 1.01);
          const face = Math.max(0, Math.min(1, z / (R * 0.25)));
          const k = c.tw(t, s.at, s.at + 0.5, c.E.outBack);
          const dk =
            s.dark != null ? c.tw(t, s.dark, s.dark + 0.5, c.E.out3) : 0;
          s.g.setAttribute(
            "opacity",
            (Math.min(1, Math.max(0, k)) * face).toFixed(3),
          );
          s.g.setAttribute(
            "transform",
            `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(0.6 + 0.4 * Math.min(1.2, Math.max(0, k))).toFixed(3)})`,
          );
          // going dark: the lights go out, the glow turns red and a ring flashes out
          const lc = mixRgb(s.base, RED, dk);
          s.glow.setAttribute("fill", rgba(lc));
          s.cl.setAttribute("opacity", (1 - 0.9 * dk).toFixed(3));
          const rk =
            s.dark != null ? c.tw(t, s.dark, s.dark + 1.1, c.E.out3) : 0;
          s.ring.setAttribute(
            "opacity",
            (dk > 0 ? 0.25 + 0.75 * (1 - rk) : 0).toFixed(3),
          );
          s.ring.setAttribute("r", (34 + 30 * rk).toFixed(1));
          if (s.app) {
            // pops in on its beat; when the region dies it flickers, greys and goes out
            const ak = c.tw(t, s.appAt, s.appAt + 0.4, c.E.outBack);
            const blink =
              dk > 0 && dk < 1
                ? Math.sin((t - s.dark) * 40) > 0
                  ? 1
                  : 0.25
                : 1;
            s.app.style.opacity = (
              Math.min(1, Math.max(0, ak)) *
              face *
              (1 - dk) *
              blink
            ).toFixed(3);
            s.app.style.filter = `grayscale(${dk.toFixed(2)})`;
            s.app.style.transform = `translate(${(x - 23).toFixed(1)}px, ${(y - 23).toFixed(1)}px) scale(${(0.5 + 0.5 * Math.min(1.15, Math.max(0, ak))).toFixed(3)})`;
          }
          if (s.lab) {
            const lk = c.tw(t, s.at + 0.25, s.at + 0.6) * face;
            s.lab.style.opacity = lk.toFixed(3);
            s.lab.style.transform = `translate(${(x - s.lab.offsetWidth / 2).toFixed(1)}px, ${(y - 78).toFixed(1)}px)`;
            s.lab.style.color = rgba(lc);
            s.lab.style.borderColor = rgba(lc, 0.6);
            if (s.dot) {
              const dc = rgba(mixRgb(GREEN, RED, dk));
              s.dot.style.background = dc;
              s.dot.style.boxShadow = `0 0 8px ${dc}`;
            }
            if (s.txt && s.q.darkLabel)
              s.txt.textContent = dk > 0.5 ? s.q.darkLabel : s.q.label;
          }
        });
      };
    },
  };

  // ---------- cloud-bill and breach props ----------

  // A run of pipe with flanges: an optional elbow down to the floor, a valve wheel that turns shut
  // on a beat, a burst (a crack spraying water until the valve closes) with a growing puddle, a
  // drip, flow dashes, and a plug that snaps on as its pill turns from LEAK FOUND to PLUGGED.
  X.pipe = {
    css: (p) => `
      .${p}-ppl { position: absolute; left: 0; height: 48px; padding: 0 22px; border-radius: 24px; display: flex; align-items: center; gap: 12px; font-size: 22px; white-space: nowrap; background: rgba(13,16,24,0.9); border: 2px solid; }
      .${p}-ppl i { width: 10px; height: 10px; border-radius: 50%; background: currentColor; flex: none; }`,
    markup: (e, p, h) => {
      const W = e.w || 1500,
        S = e.size || 56,
        m = S / 2;
      const drop = e.elbow ? e.drop || 340 : 0;
      const er = S * 0.9;
      const d =
        e.elbow === "left"
          ? `M${m} ${drop} L${m} ${m + er} Q${m} ${m} ${m + er} ${m} L${W} ${m}`
          : e.elbow === "right"
            ? `M0 ${m} L${W - m - er} ${m} Q${W - m} ${m} ${W - m} ${m + er} L${W - m} ${drop}`
            : `M${m} ${m} L${W - m} ${m}`;
      const cap = e.elbow ? "butt" : "round";
      const metal = h.color(e.color, "#a3abc6");
      const nf =
        e.flanges != null ? e.flanges : Math.max(2, Math.round(W / 320));
      const flanges = Array.from({ length: nf }, (_, k) => {
        const x = (W * (k + 0.5)) / nf;
        return `<rect x="${(x - S * 0.15).toFixed(1)}" y="-9" width="${(S * 0.3).toFixed(1)}" height="${S + 18}" rx="4" fill="#5b6486" stroke="#2c3247" stroke-width="2"/>`;
      }).join("");
      const floor = e.elbow ? drop : e.floor || S + 300;
      const floorLine = e.elbow
        ? `<line x1="-60" y1="${drop}" x2="${W + 80}" y2="${drop}" stroke="#2e3550" stroke-width="3"/>`
        : "";
      let valve = "";
      if (e.valve) {
        const vx = (e.valve.x != null ? e.valve.x : 0.18) * W,
          R = S * 1.25,
          cy = -S * 0.7 - R;
        const vc = h.color(e.valve.color, "#ff4d5e");
        const spokes = Array.from({ length: 5 }, (_, k) => {
          const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
          return `<line x1="0" y1="0" x2="${(Math.cos(a) * R).toFixed(1)}" y2="${(Math.sin(a) * R).toFixed(1)}"/>`;
        }).join("");
        valve = `<rect x="${(vx - S * 0.2).toFixed(1)}" y="${(-S * 0.7).toFixed(1)}" width="${(S * 0.4).toFixed(1)}" height="${(S * 0.7 + 4).toFixed(1)}" fill="#5b6486" stroke="#2c3247" stroke-width="2"/>
          <path data-varrow d="M${(vx - R * 1.3).toFixed(1)} ${(cy - R * 0.4).toFixed(1)} Q${vx.toFixed(1)} ${(cy - R * 2.1).toFixed(1)} ${(vx + R * 1.3).toFixed(1)} ${(cy - R * 0.4).toFixed(1)} M${(vx + R * 1.3).toFixed(1)} ${(cy - R * 0.4).toFixed(1)} l-22 -4 M${(vx + R * 1.3).toFixed(1)} ${(cy - R * 0.4).toFixed(1)} l2 -22" fill="none" stroke="#3ddc84" stroke-width="5" stroke-linecap="round" style="opacity:0"/>
          <g data-wheel="${vx.toFixed(1)} ${cy.toFixed(1)}" transform="translate(${vx.toFixed(1)} ${cy.toFixed(1)})"><circle r="${R.toFixed(1)}" fill="none" stroke="${vc}" stroke-width="${(S * 0.22).toFixed(1)}"/><g stroke="${vc}" stroke-width="${(S * 0.13).toFixed(1)}" stroke-linecap="round">${spokes}</g><circle r="${(S * 0.22).toFixed(1)}" fill="#c9ccd8"/></g>`;
      }
      let burst = "";
      if (e.burst) {
        const bx = (e.burst.x != null ? e.burst.x : 0.66) * W;
        burst = `<path data-crk d="M${bx - 3} -3 L${bx + 7} ${(S * 0.3).toFixed(1)} L${bx - 6} ${(S * 0.56).toFixed(1)} L${bx + 7} ${(S * 0.82).toFixed(1)} L${bx + 2} ${S + 5}" fill="none" stroke="#10131d" stroke-width="4" stroke-linejoin="round" style="opacity:0"/>
          <g data-spray>${Array.from({ length: 70 }, (_, k) => `<circle r="${(2 + (k % 5)).toFixed(0)}" fill="${["#8fd8ff", "#4f8cff", "#c8f0ff", "#5ab4ff"][k % 4]}" style="opacity:0"/>`).join("")}</g>`;
      }
      const puddle =
        e.puddle && e.burst
          ? `<ellipse data-pud cx="${((e.burst.x != null ? e.burst.x : 0.66) * W).toFixed(1)}" cy="${floor}" rx="0" ry="0" fill="rgba(79,140,255,0.45)" stroke="#8fb6ff" stroke-width="2"/>`
          : "";
      const drip = e.drip
        ? `<path data-drop d="M0 -9 C5 -2 7 3 0 9 C-7 3 -5 -2 0 -9 Z" fill="#5ab4ff" style="opacity:0"/>`
        : "";
      let plug = "";
      if (e.plug) {
        const px = (e.plug.x != null ? e.plug.x : 0.5) * W;
        plug = `<g data-plug="${px.toFixed(1)} ${m}" style="opacity:0"><rect x="${(px - S * 0.75).toFixed(1)}" y="${(-S * 0.18).toFixed(1)}" width="${(S * 0.22).toFixed(1)}" height="${(S * 1.36).toFixed(1)}" rx="4" fill="#5b6486" stroke="#2c3247" stroke-width="2"/><rect x="${(px + S * 0.53).toFixed(1)}" y="${(-S * 0.18).toFixed(1)}" width="${(S * 0.22).toFixed(1)}" height="${(S * 1.36).toFixed(1)}" rx="4" fill="#5b6486" stroke="#2c3247" stroke-width="2"/><rect x="${(px - S * 0.48).toFixed(1)}" y="${(-S * 0.3).toFixed(1)}" width="${(S * 0.96).toFixed(1)}" height="${(S * 1.6).toFixed(1)}" rx="${(S * 0.22).toFixed(1)}" fill="#3ddc84" stroke="#c8ffe0" stroke-width="3" style="filter:drop-shadow(0 0 14px #3ddc84)"/><line x1="${(px - S * 0.22).toFixed(1)}" y1="${m}" x2="${(px + S * 0.22).toFixed(1)}" y2="${m}" stroke="#0d2a1a" stroke-width="5" stroke-linecap="round"/></g>`;
      }
      const flow = e.flow
        ? `<path data-flow d="${d}" fill="none" stroke="#22d3ee" stroke-opacity="0.75" stroke-width="${Math.max(3, S * 0.09).toFixed(1)}" stroke-dasharray="${(S * 0.45).toFixed(1)} ${(S * 0.55).toFixed(1)}"/>`
        : "";
      const pill = e.label
        ? `<div class="${p}-ppl mono" data-pill style="top:-${e.valve ? S * 3.6 + 72 : 78}px"><i></i><span>${h.esc(e.label)}</span></div>`
        : "";
      return `<div style="position:relative;width:${W}px;height:${S}px">${pill}<svg width="${W}" height="${S}" style="position:absolute;left:0;top:0;overflow:visible">${floorLine}${puddle}
        <path d="${d}" fill="none" stroke="#2c3247" stroke-width="${S + 6}" stroke-linecap="${cap}" stroke-linejoin="round"/>
        <path d="${d}" fill="none" stroke="${metal}" stroke-width="${S}" stroke-linecap="${cap}" stroke-linejoin="round"/>
        <path d="${d}" fill="none" stroke="#000" stroke-opacity="0.16" stroke-width="${(S * 0.3).toFixed(1)}" stroke-linecap="${cap}" transform="translate(0 ${(S * 0.3).toFixed(1)})"/>
        <path d="${d}" fill="none" stroke="#fff" stroke-opacity="0.28" stroke-width="${(S * 0.2).toFixed(1)}" stroke-linecap="${cap}" transform="translate(0 ${(-S * 0.22).toFixed(1)})"/>
        ${flow}${flanges}${valve}${burst}${drip}${plug}</svg></div>`;
    },
    setup: (node, e, c) => {
      const W = e.w || 1500,
        S = e.size || 56;
      const r = seeded(e.seed != null ? e.seed : 4);
      const floor = e.elbow ? e.drop || 340 : e.floor || S + 300;
      const vAt = e.valve ? c.T(e.valve.at, null) : null;
      const pAt = e.plug ? c.T(e.plug.at, null) : null;
      const stop = vAt != null ? vAt + 0.9 : Infinity;
      const wheel = node.querySelector("[data-wheel]"),
        arrow = node.querySelector("[data-varrow]");
      const crk = node.querySelector("[data-crk]"),
        pud = node.querySelector("[data-pud]"),
        drop = node.querySelector("[data-drop]"),
        plug = node.querySelector("[data-plug]"),
        flow = node.querySelector("[data-flow]"),
        pill = node.querySelector("[data-pill]");
      const bAt = e.burst ? c.T(e.burst.at, c.tIn + 0.3) : 0,
        bx = e.burst ? (e.burst.x != null ? e.burst.x : 0.66) * W : 0;
      const P = 1;
      const drops = Array.from(
        node.querySelectorAll("[data-spray] circle"),
      ).map((el) => ({
        el,
        ph: r() * P,
        vx: (r() - 0.5) * 640,
        vy: -(120 + r() * 420),
      }));
      const pw =
        e.puddle && e.puddle !== true && e.puddle.w ? e.puddle.w : W * 0.4;
      const dx = e.drip ? (e.drip.x != null ? e.drip.x : 0.5) * W : 0,
        dAt = e.drip ? c.T(e.drip.at, c.tIn + 0.3) : 0,
        fallD = e.elbow ? floor - S : e.drip && e.drip.fall ? e.drip.fall : 90;
      const label = e.label || "",
        fixed = e.plugLabel || `${label} · PLUGGED ✓`;
      const alarm = [255, 77, 94],
        ok = [61, 220, 132];
      return (t) => {
        if (wheel) {
          // the wheel turns shut over 1.2 s; a green arrow shows the way
          const k = vAt != null ? c.tw(t, vAt, vAt + 1.2, c.E.io3) : 0;
          wheel.setAttribute(
            "transform",
            `translate(${wheel.dataset.wheel}) rotate(${(300 * k).toFixed(1)})`,
          );
          if (arrow)
            arrow.style.opacity =
              vAt != null
                ? (
                    c.tw(t, vAt - 0.3, vAt) *
                    (1 - c.tw(t, vAt + 1.5, vAt + 1.9))
                  ).toFixed(3)
                : "0";
        }
        if (crk) crk.style.opacity = t >= bAt ? "1" : "0";
        drops.forEach((q) => {
          // each drop leaves the crack every P seconds (from its phase) until the valve shuts
          const k = Math.floor((t - bAt - q.ph) / P);
          const e0 = bAt + q.ph + k * P,
            age = t - e0;
          const y = S * 0.3 + q.vy * age + 450 * age * age;
          const on = k >= 0 && e0 < stop && y < floor;
          q.el.style.opacity = on ? (1 - 0.6 * (age / P)).toFixed(3) : "0";
          if (on) {
            q.el.setAttribute("cx", (bx + q.vx * age).toFixed(1));
            q.el.setAttribute("cy", y.toFixed(1));
          }
        });
        if (pud) {
          const k = c.tw(
            t,
            bAt + 0.3,
            stop === Infinity ? bAt + 8 : stop + 0.5,
            c.E.out2,
          );
          pud.setAttribute("rx", ((pw / 2) * k).toFixed(1));
          pud.setAttribute("ry", ((pw / 20) * k).toFixed(1));
        }
        if (drop) {
          // a drop every 0.9 s from the underside, until the plug goes on
          const k = Math.floor((t - dAt) / 0.9),
            e0 = dAt + k * 0.9,
            age = t - e0;
          const fall = 700 * age * age;
          const on = k >= 0 && (pAt == null || e0 < pAt) && fall < fallD;
          drop.style.opacity = on ? (1 - (fall / fallD) * 0.6).toFixed(3) : "0";
          drop.setAttribute(
            "transform",
            `translate(${dx.toFixed(1)} ${(S + 10 + fall).toFixed(1)}) scale(${(0.6 + Math.min(0.4, age)).toFixed(2)})`,
          );
        }
        const plugged = pAt != null ? c.tw(t, pAt, pAt + 0.3) : 0;
        if (plug) {
          const k = c.tw(t, pAt, pAt + 0.35, c.E.outBack);
          const [px, py] = plug.dataset.plug.split(" ");
          plug.style.opacity = Math.min(1, k * 2).toFixed(3);
          plug.setAttribute(
            "transform",
            `translate(${px} ${py}) scale(${(1.6 - 0.6 * Math.min(1.05, k)).toFixed(3)}) translate(${-px} ${-py})`,
          );
        }
        if (flow) {
          flow.setAttribute("stroke-dashoffset", (-t * S * 2).toFixed(1));
          flow.setAttribute(
            "stroke",
            rgba(mixRgb([34, 211, 238], ok, plugged)),
          );
        }
        if (pill) {
          const col = rgba(mixRgb(alarm, ok, plugged));
          pill.style.color = col;
          pill.style.borderColor = col;
          pill.style.background = rgba(
            mixRgb([13, 16, 24], ok, 0.12 * plugged),
            0.9,
          );
          const txt = pAt != null && t >= pAt + 0.15 ? fixed : label;
          const sp = pill.lastElementChild;
          if (sp.textContent !== txt) sp.textContent = txt;
          pill.style.transform = `scale(${(1 + 0.08 * Math.sin(Math.PI * c.tw(t, pAt == null ? 1e9 : pAt + 0.1, pAt == null ? 1e9 : pAt + 0.5))).toFixed(3)})`;
        }
      };
    },
  };

  // A side-view bus or car that drives in along a road line; on `swap` one turns into the other
  // (a 50-seat bus becomes a small car). Riders sit in lit windows.
  const wheelG = (x, y, r) =>
    `<g data-whl="${x.toFixed(1)} ${y.toFixed(1)}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="#1a1d2a" stroke="#3a4058" stroke-width="${(r * 0.1).toFixed(1)}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r * 0.45).toFixed(1)}" fill="#7c84a0"/><g stroke="#2a2f42" stroke-width="${(r * 0.12).toFixed(1)}" stroke-linecap="round">${[0, 120, 240].map((a) => `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x + Math.cos((a * Math.PI) / 180) * r * 0.42).toFixed(1)}" y2="${(y + Math.sin((a * Math.PI) / 180) * r * 0.42).toFixed(1)}"/>`).join("")}</g></g>`;
  const rider = (x, y, s) =>
    `<circle cx="${x.toFixed(1)}" cy="${(y - s * 0.3).toFixed(1)}" r="${(s * 0.26).toFixed(1)}" fill="#ff9f43" stroke="#fff" stroke-width="${Math.max(1.5, s * 0.03).toFixed(1)}"/><path d="M${(x - s * 0.32).toFixed(1)} ${(y + s * 0.32).toFixed(1)} Q${x.toFixed(1)} ${(y - s * 0.12).toFixed(1)} ${(x + s * 0.32).toFixed(1)} ${(y + s * 0.32).toFixed(1)} Z" fill="#e8963c"/>`;
  const busSvg = (q, W, col, n, riders, sign) => {
    const H = W * 0.25,
      wr = H * 0.18;
    const x0 = W * 0.035,
      x1 = W * 0.86,
      gap = W * 0.013,
      ww = (x1 - x0 - gap * (n - 1)) / n,
      wy = H * 0.14,
      wh = H * 0.36;
    const wins = Array.from({ length: n }, (_, i) => {
      const x = x0 + i * (ww + gap);
      const on = riders.includes(i);
      return `<rect x="${x.toFixed(1)}" y="${wy.toFixed(1)}" width="${ww.toFixed(1)}" height="${wh.toFixed(1)}" rx="${(ww * 0.14).toFixed(1)}" fill="${on ? "#2c3550" : "#1f2638"}" stroke="rgba(0,0,0,0.35)" stroke-width="3"/>${on ? rider(x + ww / 2, wy + wh * 0.62, Math.min(ww, wh) * 0.9) : `<rect x="${(x + ww * 0.18).toFixed(1)}" y="${(wy + wh * 0.58).toFixed(1)}" width="${(ww * 0.64).toFixed(1)}" height="${(wh * 0.34).toFixed(1)}" rx="5" fill="#2b3550"/>`}`;
    }).join("");
    return `<defs><linearGradient id="${q}-bus" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.35"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.1"/></linearGradient></defs>
      <rect width="${W}" height="${H.toFixed(1)}" rx="${(H * 0.13).toFixed(1)}" fill="${col}" stroke="#fff4d6" stroke-width="3"/><rect width="${W}" height="${H.toFixed(1)}" rx="${(H * 0.13).toFixed(1)}" fill="url(#${q}-bus)"/>
      <rect y="${(H * 0.7).toFixed(1)}" width="${W}" height="${(H * 0.07).toFixed(1)}" fill="#000" fill-opacity="0.25"/>${wins}
      <rect x="${(W * 0.885).toFixed(1)}" y="${(H * 0.14).toFixed(1)}" width="${(W * 0.06).toFixed(1)}" height="${(H * 0.74).toFixed(1)}" rx="8" fill="#1f2638" stroke="rgba(0,0,0,0.35)" stroke-width="3"/><line x1="${(W * 0.915).toFixed(1)}" y1="${(H * 0.16).toFixed(1)}" x2="${(W * 0.915).toFixed(1)}" y2="${(H * 0.86).toFixed(1)}" stroke="${col}" stroke-opacity="0.6" stroke-width="2"/>
      <circle cx="${(W - 8).toFixed(1)}" cy="${(H * 0.78).toFixed(1)}" r="${(H * 0.035).toFixed(1)}" fill="#fff7d6" style="filter:drop-shadow(0 0 8px #fff7d6)"/>
      ${sign ? `<rect x="${(W * 0.865).toFixed(1)}" y="${(H * 0.03).toFixed(1)}" width="${(W * 0.1).toFixed(1)}" height="${(H * 0.085).toFixed(1)}" rx="5" fill="#1a1d2a"/><text x="${(W * 0.915).toFixed(1)}" y="${(H * 0.1).toFixed(1)}" text-anchor="middle" font-family="Bebas Neue" font-size="${(H * 0.08).toFixed(1)}" fill="${col}">${sign}</text>` : ""}
      ${wheelG(W * 0.17, H, wr)}${wheelG(W * 0.82, H, wr)}`;
  };
  const carSvg = (W, col, withRider) => {
    const H = W * 0.42;
    const P = (pts) =>
      pts
        .map((q, i) =>
          typeof q === "string"
            ? q
            : `${i && typeof pts[i - 1] !== "string" ? "L" : ""}${(q[0] * W).toFixed(1)} ${(q[1] * H).toFixed(1)}`,
        )
        .join(" ");
    const body = `M0 ${(0.88 * H).toFixed(1)} L0 ${(0.5 * H).toFixed(1)} Q0 ${(0.4 * H).toFixed(1)} ${(0.08 * W).toFixed(1)} ${(0.39 * H).toFixed(1)} L${(0.26 * W).toFixed(1)} ${(0.36 * H).toFixed(1)} L${(0.42 * W).toFixed(1)} ${(0.06 * H).toFixed(1)} Q${(0.45 * W).toFixed(1)} 0 ${(0.52 * W).toFixed(1)} 0 L${(0.76 * W).toFixed(1)} 0 Q${(0.81 * W).toFixed(1)} 0 ${(0.84 * W).toFixed(1)} ${(0.06 * H).toFixed(1)} L${(0.93 * W).toFixed(1)} ${(0.36 * H).toFixed(1)} Q${W} ${(0.42 * H).toFixed(1)} ${W} ${(0.56 * H).toFixed(1)} L${W} ${(0.88 * H).toFixed(1)} Z`;
    const wr = H * 0.24;
    return `<path d="${body}" fill="${col}" stroke="#e6fff3" stroke-width="3" stroke-linejoin="round"/>
      <path d="M${P([
        [0.33, 0.36],
        [0.45, 0.1],
        [0.6, 0.1],
        [0.6, 0.36],
      ])} Z" fill="#1f2638"/><path d="M${P([
        [0.65, 0.36],
        [0.65, 0.1],
        [0.77, 0.1],
        [0.87, 0.36],
      ])} Z" fill="#1f2638"/>
      ${withRider ? rider(0.5 * W, 0.28 * H, 0.26 * H) : ""}${wheelG(W * 0.22, H * 0.88, wr)}${wheelG(W * 0.78, H * 0.88, wr)}`;
  };
  X.vehicle = {
    markup: (e, p, h) => {
      const q = `${p}v${e.__i}`;
      const kind = e.kind || "bus";
      const BW = e.w || 1080,
        CW = e.carW || Math.round(BW * 0.34);
      const bH = BW * 0.25,
        bBottom = bH + bH * 0.18,
        cH = CW * 0.42,
        cBottom = cH * 0.88 + cH * 0.24;
      const busCol = h.color(kind === "bus" ? e.color : e.toColor, "#f4b942"),
        carCol = h.color(kind === "car" ? e.color : e.toColor, "#3ddc84");
      const showBus = kind === "bus" || e.swap,
        showCar = kind === "car" || e.swap;
      const ground = kind === "bus" || e.swap ? bBottom : cBottom;
      const x0 = e.x || 0;
      const road = e.road
        ? `<rect x="${-x0}" y="${ground.toFixed(1)}" width="1920" height="44" fill="#141826" fill-opacity="0.85"/><line x1="${-x0}" y1="${ground.toFixed(1)}" x2="${1920 - x0}" y2="${ground.toFixed(1)}" stroke="#3a4058" stroke-width="3"/><line x1="${-x0 - 30}" y1="${(ground + 24).toFixed(1)}" x2="${1950 - x0}" y2="${(ground + 24).toFixed(1)}" stroke="#c9ccd8" stroke-opacity="0.5" stroke-width="4" stroke-dasharray="44 36"/>`
        : "";
      const riders = e.riders || [3];
      return `<div style="position:relative;width:${kind === "car" && !e.swap ? CW : BW}px;height:${ground.toFixed(0)}px"><svg width="2" height="2" style="position:absolute;left:0;top:0;overflow:visible">${road}
        ${showBus ? `<g data-bus>${busSvg(q, BW, busCol, e.windows || 11, riders, e.sign ? h.esc(e.sign) : "")}</g>` : ""}
        ${showCar ? `<g data-car transform="translate(0 ${(ground - cBottom).toFixed(1)})">${carSvg(CW, carCol, e.rider !== false)}</g>` : ""}</svg></div>`;
    },
    setup: (node, e, c) => {
      const kind = e.kind || "bus";
      const BW = e.w || 1080,
        CW = e.carW || Math.round(BW * 0.34);
      const bus = node.querySelector("[data-bus]"),
        car = node.querySelector("[data-car]");
      const carY = car ? car.getAttribute("transform") : "";
      const sw = e.swap ? c.T(e.swap, null) : null;
      const first = kind === "bus" ? bus : car,
        second = kind === "bus" ? car : bus;
      const firstW = kind === "bus" ? BW : CW;
      const firstR = kind === "bus" ? BW * 0.25 * 0.18 : CW * 0.42 * 0.24,
        secondR = kind === "bus" ? CW * 0.42 * 0.24 : BW * 0.25 * 0.18;
      const d0 = -((e.x || 0) + firstW + 80);
      const dur = e.driveDur || 1.6;
      const spin = (g, dist, r) =>
        g.querySelectorAll("[data-whl]").forEach((w) => {
          const [x, y] = w.dataset.whl.split(" ");
          w.lastElementChild.setAttribute(
            "transform",
            `rotate(${(((dist / r) * 180) / Math.PI).toFixed(1)} ${x} ${y})`,
          );
        });
      return (t) => {
        // drive in from off the left edge, wheels turning with the distance covered
        const k = e.drive === false ? 1 : c.tw(t, c.tIn, c.tIn + dur, c.E.out3);
        const off = d0 * (1 - k);
        const ks = sw != null ? c.tw(t, sw, sw + 0.6, c.E.io3) : 0;
        first.style.opacity = (1 - ks).toFixed(3);
        first.setAttribute(
          "transform",
          `${first === car ? carY + " " : ""}translate(${off.toFixed(1)} 0) scale(${(1 - 0.6 * ks).toFixed(3)} 1)`,
        );
        spin(first, off, firstR);
        if (second) {
          // the new vehicle rolls in from just behind as the first one shrinks away
          const k2 = sw != null ? c.tw(t, sw + 0.1, sw + 1, c.E.out3) : 0;
          const o2 = -180 * (1 - k2);
          second.style.opacity =
            sw != null ? Math.min(1, k2 * 1.5).toFixed(3) : "0";
          second.setAttribute(
            "transform",
            `${second === car ? carY + " " : ""}translate(${o2.toFixed(1)} 0)`,
          );
          spin(second, o2, secondR);
        }
      };
    },
  };

  // A progress bar: fills to `value` of `max` (counting up), threshold `marks` with labels, red
  // past `limit`, and `steps` that move it again on later beats (back under the budget line).
  X.progress = {
    css: (p) => `
      .${p}-pgc { position: relative; box-sizing: border-box; }
      .${p}-pgk { padding: 28px 34px 26px; border-radius: 24px; background: linear-gradient(180deg, rgba(28,32,48,0.94), rgba(14,16,26,0.94)); border: 2px solid; box-shadow: 0 30px 70px rgba(0,0,0,0.45); }
      .${p}-pgh { display: flex; justify-content: space-between; align-items: center; font-size: 22px; color: #c9ccd8; white-space: nowrap; margin-bottom: 26px; height: 44px; }
      .${p}-pgt { position: relative; border-radius: 14px; background: #1f2433; border: 2px solid rgba(255,255,255,0.08); }
      .${p}-pgf { position: absolute; left: 4px; top: 4px; bottom: 4px; border-radius: 10px; overflow: hidden; }
      .${p}-pgr { position: absolute; inset: 0; background: #ff4d5e; opacity: 0; }
      .${p}-pgi { position: absolute; left: 28px; top: 50%; transform: translateY(-50%); font-size: 26px; color: #f2f3f7; white-space: nowrap; }
      .${p}-pgm { position: absolute; top: -16px; bottom: -16px; width: 0; border-left: 3px dashed; }
      .${p}-pgml { position: absolute; transform: translateX(-50%); font-size: 20px; white-space: nowrap; }
      .${p}-pgv { margin-top: 12px; font-size: 44px; line-height: 1; white-space: nowrap; height: 44px; }`,
    markup: (e, p, h) => {
      const W = e.w || 1400,
        H = e.h || 56,
        card = e.card !== false;
      const tw = card ? W - 68 : W;
      const max = e.max || 100;
      // one bar with its header, track, marks and value; `r` holds its own fields, `k` is "" or "2"
      const row = (r, k) => {
        const col = h.color(r.color, "#4f8cff");
        const marks = (r.marks || [])
          .map((mk, i) => {
            const x = Math.min(1, mk.value / max) * (tw - 8) + 4;
            const mc = h.color(mk.color, "#f2f3f7");
            return `<div class="${p}-pgm" style="left:${x.toFixed(1)}px;border-color:${mc}"></div>${mk.label ? `<div class="${p}-pgml mono" data-ml="${i}" style="left:${x.toFixed(1)}px;${mk.top ? "bottom:calc(100% + 20px)" : "top:calc(100% + 22px)"};color:${mc}">${h.esc(mk.label)}</div>` : ""}`;
          })
          .join("");
        const fill = e.gradient
          ? `background:linear-gradient(90deg, #3ddc84, #ffc857 72%, #ff9f43);background-size:${tw - 8}px 100%`
          : `background:linear-gradient(90deg, ${rgba(mixRgb(rgbOf(col), [10, 14, 30], 0.35))}, ${col})`;
        const show = e.show || "below";
        const val = `<span data-pv${k} class="bebas" style="font-size:${show === "header" ? 60 : 44}px;line-height:1;color:${h.color(r.valueColor, "#f2f3f7")}"></span>`;
        const head =
          r.label || r.note || show === "header"
            ? `<div class="${p}-pgh mono"><span>${h.esc(r.label || "")}</span>${show === "header" ? val : `<span>${h.esc(r.note || "")}</span>`}</div>`
            : "";
        return `${head}
        <div class="${p}-pgt" style="height:${H}px"><div class="${p}-pgf" data-pf${k} style="width:0;${fill}"><div class="${p}-pgr" data-pr${k}></div></div>${r.text ? `<div class="${p}-pgi mono">${h.esc(r.text)}</div>` : ""}${marks}</div>
        ${show === "below" ? `<div class="${p}-pgv">${val}</div>` : r.marks && r.marks.some((m) => m.label && !m.top) ? `<div style="height:40px"></div>` : ""}`;
      };
      const second = e.pair
        ? `<div data-prow style="margin-top:${(e.show || "below") === "below" ? 12 : 8}px">${row(e.pair, "2")}</div>`
        : "";
      return `<div class="${p}-pgc${card ? ` ${p}-pgk` : ""}" style="width:${W}px;${card ? `border-color:${rgba(rgbOf(h.color(e.border || e.color, "#ffc857")), 0.45)}` : ""}">${row(e, "")}${second}</div>`;
    },
    setup: (node, e, c) => {
      const W = e.w || 1400,
        tw = (e.card !== false ? W - 68 : W) - 8,
        max = e.max || 100;
      const dec = e.decimals || 0;
      const fmt = (v) =>
        `${e.prefix || ""}${v.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec })}${e.suffix || ""}`;
      // one bar's update: `r` holds its fields, `k` is "" or "2" (the data-attribute suffix)
      const rowUpdate = (r, k, startAt) => {
        const fill = node.querySelector(`[data-pf${k}]`),
          red = node.querySelector(`[data-pr${k}]`),
          val = node.querySelector(`[data-pv${k}]`);
        const from = r.from || 0,
          until = c.T(r.until, startAt + 1.6);
        const steps = (r.steps || []).map((s) => ({
          t: c.T(s.at, startAt + 2),
          v: s.value,
          d: s.dur || 1.2,
        }));
        const col0 = rgbOf(c.color(r.valueColor, "#f2f3f7"));
        return (t) => {
          let v =
            from +
            ((r.value != null ? r.value : max) - from) *
              c.tw(t, startAt + 0.2, until, c.E.io3);
          steps.forEach(
            (s) => (v += (s.v - v) * c.tw(t, s.t, s.t + s.d, c.E.io3)),
          );
          fill.style.width = `${(Math.max(0, Math.min(1, v / max)) * tw).toFixed(1)}px`;
          const over =
            r.limit != null
              ? Math.max(0, Math.min(1, (v - r.limit) / (max * 0.02)))
              : 0;
          red.style.opacity = over.toFixed(3);
          fill.style.boxShadow =
            over > 0
              ? `0 0 ${(30 * over).toFixed(0)}px rgba(255,77,94,${(0.6 * over).toFixed(2)})`
              : "";
          if (val) {
            const pct = e.pct
              ? ` · ${Math.round((v / (r.limit || max)) * 100)}%`
              : "";
            val.textContent = fmt(dec ? +v.toFixed(dec) : Math.round(v)) + pct;
            val.style.color = rgba(mixRgb(col0, [255, 92, 106], over));
          }
        };
      };
      const first = rowUpdate(e, "", c.tIn);
      const pairRow = node.querySelector("[data-prow]");
      const pairAt = e.pair ? c.T(e.pair.in, c.tIn) : 0;
      const second = e.pair ? rowUpdate(e.pair, "2", pairAt) : null;
      return (t) => {
        first(t);
        if (second) {
          second(t);
          pairRow.style.opacity = c.tw(t, pairAt, pairAt + 0.4).toFixed(3);
        }
      };
    },
  };

  // A kitchen pass: plates slide in under heat lamps, each with a hanging price tag; `alert`
  // flips one tag red with a new price and a "!" over its plate; a chef stands at the end.
  X.pass = {
    css: (p) => `
      .${p}-psw { position: absolute; left: 40px; top: 0; height: 400px; border-radius: 22px; border: 2px solid rgba(255,255,255,0.08); background-color: #161b29; background-image: linear-gradient(rgba(255,255,255,0.05) 2px, transparent 2px), linear-gradient(90deg, rgba(255,255,255,0.05) 2px, transparent 2px); background-size: 44px 44px; overflow: hidden; }
      .${p}-psc { position: absolute; left: 0; top: 400px; height: 64px; border-radius: 10px; background: linear-gradient(180deg, #c9ccd8, #7d8398); box-shadow: 0 24px 50px rgba(0,0,0,0.5); }
      .${p}-pst { position: absolute; top: 504px; width: 170px; height: 118px; margin-left: -85px; border-radius: 10px; background: #f4f1ea; color: #1a1c24; text-align: center; box-shadow: 0 16px 34px rgba(0,0,0,0.45); transform-origin: 50% -40px; }
      .${p}-pst b { display: block; font-size: 52px; font-weight: 400; line-height: 1; padding-top: 30px; }
      .${p}-pst small { display: block; font-size: 19px; letter-spacing: 0.16em; color: #6d6a62; margin-top: 4px; }
      .${p}-psx { position: absolute; width: 100px; height: 100px; margin-left: -50px; border-radius: 50%; background: #ff4d5e; color: #fff; font-size: 84px; line-height: 104px; text-align: center; box-shadow: 0 0 40px rgba(255,77,94,0.8); opacity: 0; }`,
    markup: (e, p, h) => {
      const W = e.w || 1380,
        n = e.plates.length,
        chefW = e.chef === false ? 0 : 300;
      const xs = e.plates.map(
        (_, i) => 40 + ((W - 80 - chefW) * (i + 0.5)) / n,
      );
      const lamps = xs
        .map(
          (x) =>
            `<div style="position:absolute;left:${(x - 160).toFixed(1)}px;top:32px;width:320px;height:368px;background:linear-gradient(180deg, rgba(255,200,110,0.4), rgba(255,200,110,0.06));clip-path:polygon(38% 0, 62% 0, 100% 100%, 0 100%)"></div><svg width="100" height="40" style="position:absolute;left:${(x - 50).toFixed(1)}px;top:0"><rect x="46" y="0" width="8" height="10" fill="#5b6486"/><path d="M22 10 H78 L96 34 H4 Z" fill="#3a4260" stroke="#6b7496" stroke-width="2"/><ellipse cx="50" cy="35" rx="30" ry="5" fill="#ffd27a"/></svg>`,
        )
        .join("");
      const food = [
        "#3ddc84",
        "#ffc857",
        "#ff8a5c",
        "#a78bff",
        "#22d3ee",
        "#ff5c8a",
      ];
      const plates = e.plates
        .map(
          (pl, i) =>
            `<svg data-plate="${i}" width="200" height="60" style="position:absolute;left:${(xs[i] - 100).toFixed(1)}px;top:346px;overflow:visible"><ellipse cx="100" cy="36" rx="100" ry="24" fill="#000" fill-opacity="0.25"/><ellipse cx="100" cy="28" rx="100" ry="26" fill="#e9ebf2"/><ellipse cx="100" cy="27" rx="70" ry="16" fill="#cfd3de"/><ellipse cx="88" cy="22" rx="30" ry="12" fill="${h.color(pl.color, food[i % food.length])}"/><ellipse cx="114" cy="25" rx="24" ry="10" fill="${h.color(pl.color, food[i % food.length])}" style="filter:brightness(0.8)"/><circle cx="102" cy="17" r="6" fill="#fff" fill-opacity="0.6"/></svg>
            <div data-str="${i}" style="position:absolute;left:${(xs[i] - 1).toFixed(1)}px;top:432px;width:2px;height:78px;background:#c9ccd8;transform-origin:50% 0"></div>
            <div class="${p}-pst" data-pt="${i}" style="left:${xs[i].toFixed(1)}px"><i style="position:absolute;left:79px;top:10px;width:12px;height:12px;border-radius:50%;background:#1a1c24"></i><b class="bebas" data-pp>${h.esc(pl.price)}</b><small class="mono">${h.esc(e.label || "PER PLATE")}</small></div>`,
        )
        .join("");
      const ax = e.alert && xs[e.alert.item] != null ? xs[e.alert.item] : null;
      const alert =
        ax != null
          ? `<div class="${p}-psx bebas" data-px style="left:${ax.toFixed(1)}px;top:130px">!</div>`
          : "";
      const chef =
        e.chef === false
          ? ""
          : `<svg width="260" height="330" viewBox="0 0 260 330" style="position:absolute;left:${W - 290}px;top:70px;overflow:visible"><rect x="14" y="260" width="232" height="70" rx="8" fill="#232a3c" stroke="#3a4260" stroke-width="2"/><rect x="74" y="214" width="84" height="48" rx="4" fill="#4a5270"/><ellipse cx="116" cy="262" rx="50" ry="6" fill="#d97b4a"/>
              <g fill="none" stroke="#f2f3f7" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><circle cx="116" cy="98" r="30" fill="#141826"/><path d="M116 128 V222 M116 150 L84 176 M116 150 L150 168 L176 136 M116 222 L100 300 M116 222 L132 300"/></g>
              <path d="M98 158 H134 L142 230 H90 Z" fill="#f2f3f7" fill-opacity="0.9"/>
              <path d="M88 66 a22 22 0 0 1 8 -40 a26 26 0 0 1 44 -4 a22 22 0 0 1 10 44 Z" fill="#f2f3f7"/><rect x="92" y="60" width="50" height="14" rx="3" fill="#f2f3f7"/>
              <circle cx="106" cy="96" r="3.5" fill="#f2f3f7"/><circle cx="126" cy="96" r="3.5" fill="#f2f3f7"/><path d="M106 108 Q116 116 126 108" fill="none" stroke="#f2f3f7" stroke-width="3.5" stroke-linecap="round"/>
              <rect x="168" y="112" width="12" height="40" rx="3" transform="rotate(38 174 132)" fill="#8a90a8"/><text x="176" y="40" font-family="JetBrains Mono" font-size="22" fill="#8fd8ff">zz</text></svg>`;
      return `<div style="position:relative;width:${W}px;height:630px"><div class="${p}-psw" style="width:${W - 80}px">${lamps}</div>${chef}<div class="${p}-psc" style="width:${W}px"></div>${plates}${alert}</div>`;
    },
    setup: (node, e, c) => {
      const times = e.plates.map((pl, i) => c.T(pl.at, c.tIn + 0.4 + i * 0.5));
      const plates = Array.from(node.querySelectorAll("[data-plate]")),
        strs = Array.from(node.querySelectorAll("[data-str]")),
        tags = Array.from(node.querySelectorAll("[data-pt]"));
      const xs = plates.map((pl) => parseFloat(pl.style.left));
      const aAt = e.alert ? c.T(e.alert.at, null) : null,
        ai = e.alert ? e.alert.item : -1;
      const bang = node.querySelector("[data-px]");
      const price =
        ai >= 0 && tags[ai] ? tags[ai].querySelector("[data-pp]") : null;
      return (t) => {
        plates.forEach((pl, i) => {
          // each plate slides along the pass from the left edge into its lamp
          const k = c.tw(t, times[i], times[i] + 0.8, c.E.out3);
          pl.style.transform = `translateX(${((-xs[i] - 220) * (1 - k)).toFixed(1)}px)`;
          pl.style.opacity = k > 0 ? "1" : "0";
          const kt = c.tw(t, times[i] + 0.6, times[i] + 1.1, c.E.outBack);
          const swing =
            Math.sin((t - times[i] - 0.6) * 6) *
            6 *
            (1 - c.tw(t, times[i] + 0.6, times[i] + 2));
          strs[i].style.transform =
            `scaleY(${Math.max(0, Math.min(1, kt)).toFixed(3)})`;
          let flip = 0;
          if (i === ai && aAt != null) flip = c.tw(t, aAt, aAt + 0.4, c.E.lin);
          const sy = Math.abs(Math.cos(Math.PI * flip));
          tags[i].style.opacity = Math.min(1, kt * 1.5).toFixed(3);
          tags[i].style.transform =
            `rotate(${(kt > 0 ? swing : 0).toFixed(2)}deg) scale(${(0.6 + 0.4 * Math.min(1.1, kt) + (flip >= 1 ? 0.08 : 0)).toFixed(3)}, ${(sy * (0.6 + 0.4 * Math.min(1.1, kt))).toFixed(3)})`;
          if (i === ai && price) {
            const red = flip >= 0.5;
            const txt = red ? e.alert.value : e.plates[i].price;
            if (price.textContent !== txt) price.textContent = txt;
            price.style.color = red ? "#d62436" : "";
            tags[i].style.background = red ? "#ffe3e6" : "";
            tags[i].style.boxShadow = red
              ? "0 0 0 3px #ff4d5e, 0 0 40px rgba(255,77,94,0.6)"
              : "";
          }
        });
        if (bang) {
          const k = c.tw(t, aAt + 0.2, aAt + 0.6, c.E.outBack);
          bang.style.opacity = Math.min(1, k * 1.5).toFixed(3);
          bang.style.transform = `scale(${Math.max(0.01, k).toFixed(3)})`;
        }
      };
    },
  };

  // Cardboard boxes with handwritten label stickers: a neat stack (labels written on their beats)
  // or a jumbled `pile` with red "?" stickers.
  X.boxes = {
    css: (p) => `
      .${p}-bxo { position: absolute; border-radius: 6px; background: linear-gradient(180deg, #ddaa66, #c48a46); box-shadow: inset 0 -8px 0 rgba(0,0,0,0.12), 0 14px 26px rgba(0,0,0,0.45); }
      .${p}-bxt { position: absolute; top: 0; height: 40%; background: rgba(255,240,210,0.45); }
      .${p}-bxf { position: absolute; left: 0; right: 0; height: 2px; background: rgba(0,0,0,0.16); }
      .${p}-bxs { position: absolute; left: 10%; width: 80%; height: 40%; background: #f6f2e8; border-radius: 3px; display: flex; align-items: center; justify-content: center; white-space: nowrap; overflow: hidden; transform: rotate(-1.5deg); box-shadow: 0 2px 4px rgba(0,0,0,0.2); }`,
    markup: (e, p, h) => {
      const B = e.size || 200,
        bh = Math.round(B * 0.75),
        n = e.items.length;
      const pile = e.style === "pile";
      // a stack: rows of k, k-1, ... boxes; a pile: the same heap, jumbled and tilted (seeded)
      const pos = [];
      const r = seeded(e.seed != null ? e.seed : 9);
      let k = 1;
      while ((k * (k + 1)) / 2 < n) k++;
      let i = 0;
      for (let row = 0; row < k && i < n; row++)
        for (let j = 0; j < k - row && i < n; j++, i++)
          pos.push(
            pile
              ? {
                  x:
                    (row * (B + 10)) / 2 +
                    j * (B + 10) +
                    (r() - 0.5) * B * 0.36,
                  y:
                    (k - 1 - row) * bh * 0.82 +
                    (r() - 0.5) * bh * 0.24 +
                    bh * 0.2,
                  rot: (r() - 0.5) * 28,
                  q: r() < 0.55,
                }
              : {
                  x: (row * (B + 10)) / 2 + j * (B + 10),
                  y: (k - 1 - row) * bh,
                  rot: 0,
                },
          );
      pos.forEach((q) => (q.x = Math.max(0, q.x)));
      e.__bx = pos;
      const hgt = Math.max(...pos.map((q) => q.y)) + bh;
      const wid = Math.max(...pos.map((q) => q.x)) + B;
      return `<div style="position:relative;width:${wid.toFixed(0)}px;height:${hgt.toFixed(0)}px">${e.items
        .map((it, i) => {
          const q = pos[i];
          const ink = h.color(it.color, "#1a1c24");
          const sticker = pile
            ? !q.q
              ? ""
              : `<div class="${p}-bxs hand" style="top:46%;left:34%;width:32%;height:44%;border-radius:50%;background:#ff4d5e;color:#fff;font-size:${Math.round(bh * 0.4)}px">?</div>`
            : `<div class="${p}-bxs hand" style="top:46%;font-size:${Math.round(bh * 0.26)}px;color:${ink}"><span data-bl style="display:inline-block;clip-path:inset(0 100% 0 0)">${h.esc(it.label || "")}</span></div>`;
          return `<div class="${p}-bxo" data-bx="${i}" style="left:${q.x.toFixed(1)}px;top:${q.y.toFixed(1)}px;width:${B}px;height:${bh}px"><div class="${p}-bxt" style="left:${(B * 0.43).toFixed(0)}px;width:${(B * 0.14).toFixed(0)}px"></div><div class="${p}-bxf" style="top:${(bh * 0.17).toFixed(0)}px"></div>${sticker}</div>`;
        })
        .join("")}</div>`;
    },
    setup: (node, e, c) => {
      const boxes = Array.from(node.querySelectorAll("[data-bx]"));
      const pos = e.__bx || [];
      const times = e.items.map(
        (_, i) => c.tIn + i * (e.step != null ? e.step : 0.15),
      );
      const labs = boxes.map((b) => b.querySelector("[data-bl]"));
      const writes = e.items.map((it, i) => c.T(it.at, times[i] + 0.5));
      return (t) =>
        boxes.forEach((b, i) => {
          // dropped in from above, landing with a little bounce; then the label is written left to right
          const k = c.tw(t, times[i], times[i] + 0.5, c.E.outBack);
          b.style.opacity = t >= times[i] ? "1" : "0";
          b.style.transform = `translateY(${((1 - k) * -260).toFixed(1)}px) rotate(${(pos[i] ? pos[i].rot : 0).toFixed(1)}deg)`;
          if (labs[i]) {
            const len = (e.items[i].label || "").length;
            const kw = c.tw(
              t,
              writes[i],
              writes[i] + 0.12 + 0.07 * len,
              c.E.lin,
            );
            labs[i].style.clipPath =
              `inset(0 ${((1 - kw) * 100).toFixed(1)}% 0 0)`;
          }
        });
    },
  };

  // An open hotel minibar: a lit mini-fridge with priced snacks on its shelves; `take` lifts one
  // out of the room on a beat (its price goes with it).
  const SNACK = {
    water: (col) =>
      `<rect x="-11" y="-62" width="22" height="58" rx="9" fill="${col || "#5b8dff"}"/><rect x="-11" y="-42" width="22" height="16" fill="#c8dcff"/><rect x="-5" y="-74" width="10" height="13" rx="2" fill="#dfe8ff"/>`,
    chocolate: (col) =>
      `<rect x="-36" y="-40" width="72" height="38" rx="4" fill="${col || "#6b3a24"}"/><rect x="-36" y="-40" width="26" height="38" rx="4" fill="#d6d8e2"/><path d="M-4 -40 v38 M12 -40 v38" stroke="#4a2616" stroke-width="3"/>`,
    nuts: (col) =>
      `<rect x="-28" y="-72" width="56" height="70" rx="8" fill="#f6d08a" fill-opacity="0.35" stroke="${col || "#f6c862"}" stroke-width="4"/><rect x="-30" y="-80" width="60" height="14" rx="3" fill="#8a5a2a"/><g fill="#c98a4a"><ellipse cx="-10" cy="-44" rx="8" ry="5"/><ellipse cx="10" cy="-36" rx="8" ry="5"/><ellipse cx="-4" cy="-22" rx="8" ry="5"/><ellipse cx="14" cy="-16" rx="8" ry="5"/></g>`,
    chips: (col) =>
      `<path d="M-30 -70 H30 L26 -2 H-26 Z" fill="${col || "#ff9f43"}"/><rect x="-30" y="-74" width="60" height="10" rx="2" fill="#ffc857"/><circle cy="-36" r="12" fill="#ffe08a"/>`,
    soda: (col) =>
      `<rect x="-17" y="-56" width="34" height="54" rx="6" fill="${col || "#ff4d5e"}"/><rect x="-14" y="-60" width="28" height="6" rx="2" fill="#c9ccd8"/><path d="M-17 -34 H17" stroke="#fff" stroke-width="4"/>`,
    wine: (col) =>
      `<path d="M-10 -84 h20 v22 q12 8 12 24 v36 h-44 v-36 q0 -16 12 -24 Z" fill="${col || "#7a1f3a"}"/><rect x="-22" y="-34" width="44" height="18" fill="#f4f1ea"/>`,
  };
  X.minibar = {
    css: (p) => `
      .${p}-mbp { position: absolute; height: 34px; padding: 4px 12px 0; border-radius: 8px; background: #ff4d5e; color: #fff; font-size: 30px; line-height: 30px; white-space: nowrap; transform: translateX(-50%); }`,
    markup: (e, p, h) => {
      const W = e.w || 500,
        H = Math.round(W * 1.2),
        pad = Math.round(W * 0.055);
      const iw = W - pad * 2,
        ih = H - pad * 2;
      const shelves = [0.34, 0.64, 0.9];
      const items = (e.items || [])
        .map((it, i) => {
          const row = Math.floor(i / 2),
            col = i % 2;
          const x = pad + iw * (0.27 + 0.46 * col),
            y = pad + ih * shelves[Math.min(2, row)];
          const draw = (SNACK[it.kind] || SNACK.soda)(
            it.color ? h.color(it.color) : null,
          );
          return `<div data-mi="${i}" style="position:absolute;left:0;top:0;width:0;height:0"><svg width="2" height="2" style="position:absolute;left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;overflow:visible">${draw}</svg><div class="${p}-mbp bebas" style="left:${x.toFixed(1)}px;top:${(y + 10).toFixed(1)}px">${h.esc(it.price || "")}</div></div>`;
        })
        .join("");
      return `<div style="position:relative;width:${W}px;height:${H}px">
        <div style="position:absolute;left:${W - 8}px;top:4px;width:${Math.round(W * 0.2)}px;height:${H - 8}px;background:linear-gradient(90deg, #2a3148, #1e2436);border:3px solid #56608a;border-radius:0 18px 18px 0;transform:perspective(600px) rotateY(-28deg);transform-origin:0 50%"></div>
        <div style="position:absolute;inset:0;border-radius:30px;background:#1d2333;border:4px solid #56608a;box-shadow:0 30px 60px rgba(0,0,0,0.5)"></div>
        <div style="position:absolute;left:${pad}px;top:${pad}px;width:${iw}px;height:${ih}px;border-radius:18px;background:linear-gradient(180deg, #d9d2c2, #b9ae98);box-shadow:inset 0 0 40px rgba(255,240,200,0.5)">${shelves.map((s) => `<div style="position:absolute;left:8px;right:8px;top:${(ih * s + 2).toFixed(0)}px;height:8px;border-radius:4px;background:rgba(160,140,100,0.5)"></div>`).join("")}</div>
        ${items}</div>`;
    },
    setup: (node, e, c) => {
      const W = e.w || 500;
      const items = Array.from(node.querySelectorAll("[data-mi]"));
      const times = (e.items || []).map((it, i) =>
        c.T(it.at, c.tIn + 0.4 + i * 0.12),
      );
      const take = e.take ? c.T(e.take.at, null) : null;
      return (t) =>
        items.forEach((el, i) => {
          const k = c.tw(t, times[i], times[i] + 0.4, c.E.outBack);
          let x = 0,
            y = (1 - Math.min(1, k)) * 20,
            o = Math.min(1, k * 1.5),
            rot = 0;
          if (take != null && e.take.item === i) {
            // lifted, then carried off to the right, out of the room
            const kl = c.tw(t, take, take + 0.35, c.E.out3);
            const kx = c.tw(t, take + 0.25, take + 1.1, c.E.in3);
            y -= 50 * kl;
            x = kx * W * 1.4;
            rot = 12 * kx;
            o *= 1 - c.tw(t, take + 0.8, take + 1.1);
          }
          el.style.opacity = o.toFixed(3);
          el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${rot.toFixed(1)}deg)`;
        });
    },
  };

  // A round vault door: gold rim, bolts, a three-spoke handle and a cyan dial. With `close` it
  // starts open (shelves inside) and swings shut on that beat, the handle spinning to lock;
  // `ring` adds a ring of cipher characters drifting round it.
  X.vault = {
    enter: "pop",
    markup: (e, p) => {
      const D = e.size || 520,
        R = D / 2;
      return `<div style="position:relative;width:${D}px;height:${D}px"><svg width="${D}" height="${D}" viewBox="${-R} ${-R} ${D} ${D}" style="position:absolute;left:0;top:0;overflow:visible">${vaultG(`${p}vt${e.__i}`, R, e.ring)}</svg></div>`;
    },
    setup: (node, e, c) =>
      vaultMotion(
        node,
        (e.size || 520) / 2,
        e.close != null ? c.T(e.close, null) : null,
        c,
      ),
  };

  // An email being written: a window with To, From and Subject rows, body sections with numbered
  // coloured headers whose text types out on their beats, one section highlighted, and a Send
  // button that pulses.
  X.email = {
    css: (p) => `
      .${p}-em { position: relative; border-radius: 26px; overflow: hidden; background: linear-gradient(180deg, #f2f3f7, #dcdfe8); box-shadow: 0 40px 90px rgba(0,0,0,0.55); color: #1a1c24; }
      .${p}-emb { height: 62px; background: #1b1f2c; display: flex; align-items: center; gap: 10px; padding: 0 24px; }
      .${p}-emb i { width: 14px; height: 14px; border-radius: 50%; }
      .${p}-emb span { margin-left: 18px; font-size: 22px; color: #c9ccd8; white-space: nowrap; flex: 1; }
      .${p}-ems { height: 40px; padding: 0 20px; border-radius: 20px; background: linear-gradient(90deg, #ff9f43, #ff5c8a 55%, #a78bff); color: #fff; font-size: 22px; font-weight: 700; display: flex; align-items: center; }
      .${p}-emr { display: flex; align-items: center; height: 54px; margin: 0 36px; border-bottom: 1.5px solid #c9ccd6; white-space: nowrap; font-size: 24px; }
      .${p}-emr u { text-decoration: none; width: 130px; flex: none; font-size: 20px; color: #5d6274; }
      .${p}-emto { padding: 4px 14px; border-radius: 16px; background: #ffe0e4; color: #d62436; font-weight: 700; }
      .${p}-emx { position: relative; margin: 16px 24px 0; padding: 10px 12px 10px; border-radius: 12px; border-left: 5px solid transparent; }
      .${p}-emh { display: flex; align-items: center; gap: 12px; font-size: 44px; line-height: 1; white-space: nowrap; }
      .${p}-emn { width: 34px; height: 34px; border-radius: 8px; color: #fff; font-family: "DM Sans", sans-serif; font-size: 21px; font-weight: 700; display: flex; align-items: center; justify-content: center; flex: none; }
      .${p}-emp { margin-top: 8px; font-size: 26px; color: #3a3e4c; white-space: nowrap; }`,
    markup: (e, p, h) => {
      const W = e.w || 980;
      const row = (k, v) =>
        v ? `<div class="${p}-emr"><u class="mono">${k}</u>${v}</div>` : "";
      const COLS = ["#e0384a", "#e8892e", "#2f9e5e", "#4f6cff", "#8a5cf0"];
      return `<div class="${p}-em" style="width:${W}px;min-height:${e.h || 720}px">
        <div class="${p}-emb"><i style="background:#ff5f57"></i><i style="background:#febc2e"></i><i style="background:#28c840"></i><span class="mono">${h.esc(e.title || "NEW MESSAGE")}</span><div class="${p}-ems" data-send>Send</div></div>
        <div style="height:8px"></div>
        ${row("TO", e.to ? `<span class="${p}-emto">${h.esc(e.to)}</span>` : "")}${row("FROM", e.from ? h.esc(e.from) : "")}${row("SUBJECT", e.subject ? `<b style="font-weight:700">${h.esc(e.subject)}</b>` : "")}
        <div style="height:10px"></div>
        ${(e.sections || [])
          .map(
            (s, i) =>
              `<div class="${p}-emx" data-es="${i}"><div class="${p}-emh bebas"><span class="${p}-emn" style="background:${h.color(s.color, COLS[i % COLS.length])}">${i + 1}</span>${h.esc(s.title)}</div>${s.text ? `<div class="${p}-emp" data-et>${h.esc(s.text)}</div>` : ""}</div>`,
          )
          .join("")}</div>`;
    },
    setup: (node, e, c) => {
      const secs = Array.from(node.querySelectorAll("[data-es]"));
      const times = (e.sections || []).map((s, i) =>
        c.T(s.at, c.tIn + 0.6 + i * 1.2),
      );
      const typers = secs.map((s, i) =>
        typer(
          s.querySelector("[data-et]"),
          { typed: { at: times[i] + 0.25, cps: 45 }, color: "#1a1c24" },
          c,
        ),
      );
      const hi = e.highlight ? c.T(e.highlight.at, null) : null;
      const hiCol = rgbOf(c.color(e.highlight && e.highlight.color, "#e8892e"));
      const send = node.querySelector("[data-send]");
      const pulses = (
        Array.isArray(e.send) ? e.send : e.send != null ? [e.send] : []
      )
        .map((a) => c.T(a, null))
        .filter((v) => v != null);
      return (t) => {
        secs.forEach((s, i) => {
          const k = c.tw(t, times[i], times[i] + 0.35, c.E.out3);
          s.style.opacity = k.toFixed(3);
          s.style.transform = `translateY(${((1 - k) * 16).toFixed(1)}px)`;
          if (typers[i]) typers[i](t);
          const g =
            hi != null && e.highlight.section === i ? c.tw(t, hi, hi + 0.4) : 0;
          s.style.background = g ? rgba(hiCol, 0.14 * g) : "";
          s.style.borderLeftColor = g ? rgba(hiCol, g) : "transparent";
        });
        let b = 0;
        pulses.forEach((p0) => {
          const q = c.tw(t, p0, p0 + 0.6, c.E.lin);
          if (q > 0 && q < 1) b = Math.max(b, Math.sin(Math.PI * q));
        });
        send.style.transform = `scale(${(1 + 0.18 * b).toFixed(3)})`;
        send.style.boxShadow = b
          ? `0 0 ${(30 * b).toFixed(0)}px rgba(255,92,138,${(0.8 * b).toFixed(2)})`
          : "";
      };
    },
  };

  // A house front: a gable roof, two windows, a front and a back door, each with a padlock in a
  // ring that turns green with a tick on its beat (left window, right window, front door, back door).
  const padlock = (s, col) =>
    `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="${col}" stroke-width="2.4"/><rect x="5.5" y="11" width="13" height="10" rx="2" fill="${col}"/><circle cx="12" cy="16" r="1.6" fill="#141826"/></svg>`;
  X.house = {
    css: (p) => `
      .${p}-hsl { position: absolute; width: 90px; height: 90px; margin: -45px 0 0 -45px; border-radius: 50%; background: #141826; border: 4px solid #3a4260; display: flex; align-items: center; justify-content: center; box-sizing: border-box; }
      .${p}-hsl b { position: absolute; right: -8px; top: -8px; width: 32px; height: 32px; border-radius: 50%; background: #3ddc84; display: flex; align-items: center; justify-content: center; opacity: 0; }`,
    markup: (e, p, h) => {
      const W = e.w || 800,
        z = W / 800,
        col = h.color(e.color, "#6b7496");
      const S = (v) => (v * z).toFixed(1);
      const locks = [
        [190, 452],
        [580, 452],
        [390, 712],
        [700, 712],
      ];
      return `<div style="position:relative;width:${W}px;height:${S(680)}px"><svg width="${W}" height="${S(680)}" viewBox="0 170 800 680" style="position:absolute;left:0;top:0">
        <path d="M0 380 L390 180 L780 380 Z" fill="#1d2234" stroke="${col}" stroke-width="5" stroke-linejoin="round"/>
        <rect x="40" y="380" width="700" height="450" fill="#191d2b" stroke="${col}" stroke-width="5"/>
        <rect x="110" y="398" width="160" height="110" rx="6" fill="#141826" stroke="${col}" stroke-width="4"/>
        <rect x="480" y="398" width="200" height="130" rx="6" fill="#1d2234" stroke="${col}" stroke-width="4"/><path d="M480 420 H680 M480 446 H680 M480 472 H680 M480 498 H680" stroke="${col}" stroke-opacity="0.5" stroke-width="3"/>
        <rect x="110" y="648" width="160" height="120" rx="6" fill="#141826" stroke="${col}" stroke-width="4"/>
        <rect x="330" y="598" width="120" height="232" rx="4" fill="#3346a8" stroke="#5b8dff" stroke-width="4"/>
        <rect x="640" y="598" width="100" height="232" rx="4" fill="#262c40" stroke="${col}" stroke-width="4"/>
        <rect x="20" y="828" width="780" height="12" fill="#2a3048"/></svg>
        ${locks.map(([x, y], i) => `<div class="${p}-hsl" data-hl="${i}" style="left:${S(x)}px;top:${S(y - 170)}px;transform:scale(${z.toFixed(3)})">${padlock(46, "#f4c04e")}<b><svg width="20" height="20" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="#0d2a1a" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg></b></div>`).join("")}</div>`;
    },
    setup: (node, e, c) => {
      const z = (e.w || 800) / 800;
      const locks = Array.from(node.querySelectorAll("[data-hl]"));
      const checks = (e.checks || []).map((a) => c.T(a, null));
      return (t) =>
        locks.forEach((l, i) => {
          const at = checks[i];
          const k = at != null ? c.tw(t, at, at + 0.35, c.E.out3) : 0;
          const pop =
            at != null ? Math.sin(Math.PI * c.tw(t, at, at + 0.5, c.E.lin)) : 0;
          l.style.borderColor = rgba(mixRgb([58, 66, 96], [61, 220, 132], k));
          l.style.boxShadow = k
            ? `0 0 ${(24 * k).toFixed(0)}px rgba(61,220,132,${(0.5 * k).toFixed(2)})`
            : "";
          l.style.transform = `scale(${(z * (1 + 0.12 * pop)).toFixed(3)})`;
          l.lastElementChild.style.opacity = k.toFixed(3);
        });
    },
  };

  // A see-through highlight over existing content (a row of code, a column): an outlined,
  // translucent band that sweeps in left to right on its beat.
  X.highlight = {
    markup: (e, p, h) => {
      const col = h.color(e.color, "#ffc857");
      // `scan`: a fingerprint scanner: a beam sweeps along the band and a fingerprint glyph sits at its right end
      const sc = e.scan
        ? `<i data-hsb style="position:absolute;top:0;bottom:0;left:0;width:8px;background:linear-gradient(90deg,rgba(255,255,255,0),${col},rgba(255,255,255,0));box-shadow:0 0 18px ${col};opacity:0"></i><span style="position:absolute;right:14px;top:50%;margin-top:-17px;color:${col};display:block;line-height:0">${h.icon(e.scan.icon || "fingerprint", 34, 2)}</span>`
        : "";
      return `<div style="position:relative;width:${e.w || 600}px;height:${e.h || 60}px;box-sizing:border-box;border-radius:${e.radius != null ? e.radius : 10}px;border:3px solid ${col};background:${rgba(rgbOf(col), e.fill != null ? e.fill : 0.14)};box-shadow:0 0 26px ${rgba(rgbOf(col), 0.45)}">${sc}</div>`;
    },
    setup: (node, e, c) => {
      const band = node.firstElementChild;
      const at = c.T(e.at, c.tIn);
      const beam = node.querySelector("[data-hsb]"),
        bw = e.w || 600;
      return (t) => {
        const k = c.tw(t, at, at + 0.4, c.E.out3);
        if (beam) {
          const u = ((((t - at) * 0.9) % 1) + 1) % 1;
          beam.style.left = `${((bw - 40) * u).toFixed(1)}px`;
          beam.style.opacity = (t > at + 0.3 ? 0.9 : 0).toFixed(2);
        }
        band.style.clipPath = `inset(-30px calc(${((1 - k) * 100).toFixed(2)}% - ${(30 * k).toFixed(1)}px) -30px -30px)`;
      };
    },
  };

  // A round clock: ticks, a short hour hand and a long minute hand. It shows `from` ("12:00") and
  // each step turns the hands forward to its `time` on its beat (the shortest way round, always
  // forward); `label` sits on the face ("UTC") and `ring` adds a second glowing ring.
  const clockMins = (s) => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || ""));
    return m ? (+m[1] % 12) * 60 + +m[2] : 0;
  };
  X.clock = {
    css: (p) => `.${p}-clk { position: relative; }`,
    markup: (e, p, h) => {
      const S = e.size || 360,
        col = h.color(e.color, "#ffc857");
      const ticks = Array.from({ length: 60 }, (_, i) => {
        const a = (i * 6 * Math.PI) / 180,
          big = i % 5 === 0,
          r0 = big ? 80 : 88,
          r1 = 94;
        return `<line x1="${(100 + Math.sin(a) * r0).toFixed(1)}" y1="${(100 - Math.cos(a) * r0).toFixed(1)}" x2="${(100 + Math.sin(a) * r1).toFixed(1)}" y2="${(100 - Math.cos(a) * r1).toFixed(1)}" stroke="${big ? "#e6e8f0" : "#6b7496"}" stroke-width="${big ? 3 : 1.5}"/>`;
      }).join("");
      return `<div class="${p}-clk" style="width:${S}px;height:${S}px"><svg viewBox="0 0 200 200" width="${S}" height="${S}" style="overflow:visible">
        ${e.ring ? `<circle cx="100" cy="100" r="108" fill="none" stroke="${col}" stroke-opacity="0.55" stroke-width="3" style="filter:drop-shadow(0 0 8px ${col})"/>` : ""}
        <circle cx="100" cy="100" r="100" fill="#0d1120" stroke="${col}" stroke-width="4" style="filter:drop-shadow(0 0 10px ${col})"/>${ticks}
        ${e.label ? `<text x="100" y="64" text-anchor="middle" font-family="JetBrains Mono" font-size="13" letter-spacing="3" fill="${col}">${h.esc(e.label)}</text>` : ""}
        <line data-hh x1="100" y1="100" x2="100" y2="58" stroke="#fff" stroke-width="6" stroke-linecap="round"/>
        <line data-mh x1="100" y1="100" x2="100" y2="28" stroke="${col}" stroke-width="4" stroke-linecap="round"/>
        <circle cx="100" cy="100" r="6" fill="#fff"/></svg></div>`;
    },
    setup: (node, e, c) => {
      const hh = node.querySelector("[data-hh]"),
        mh = node.querySelector("[data-mh]");
      const start = clockMins(e.from || "12:00");
      let cur = start;
      const steps = (e.steps || []).map((s) => {
        const diff = (((clockMins(s.time) - cur) % 720) + 720) % 720;
        const k = {
          at: c.T(s.at, c.tIn),
          dur: s.dur || 1.2,
          from: cur,
          to: cur + diff,
        };
        cur += diff;
        return k;
      });
      return (t) => {
        let v = start;
        steps.forEach((s) => {
          v = s.from + (s.to - s.from) * c.tw(t, s.at, s.at + s.dur, c.E.io3);
        });
        hh.setAttribute(
          "transform",
          `rotate(${((v / 720) * 360).toFixed(2)} 100 100)`,
        );
        mh.setAttribute(
          "transform",
          `rotate(${((v * 6) % 360).toFixed(2)} 100 100)`,
        );
      };
    },
  };

  // A QR code on a white card with orange corner brackets and a scan line that sweeps up and down
  // from `scan`. Seeded, so the same code draws every render.
  X.qr = {
    markup: (e, p, h) => {
      const S = e.size || 300,
        N = 25,
        r = seeded(e.seed || 7),
        col = h.color(e.color, "#10131f");
      const finder = (x, y) =>
        x < 8 && y < 8
          ? [0, 0]
          : x >= N - 8 && y < 8
            ? [N - 7, 0]
            : x < 8 && y >= N - 8
              ? [0, N - 7]
              : null;
      let rects = "";
      for (let y = 0; y < N; y++)
        for (let x = 0; x < N; x++) {
          const f = finder(x, y);
          let on;
          if (f) {
            const dx = x - f[0],
              dy = y - f[1];
            if (dx < 0 || dy < 0 || dx > 6 || dy > 6) on = false;
            else
              on =
                dx === 0 ||
                dy === 0 ||
                dx === 6 ||
                dy === 6 ||
                (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4);
          } else on = r() > 0.5;
          if (on)
            rects += `<rect x="${x}" y="${y}" width="1.02" height="1.02"/>`;
        }
      const pad = S * 0.1,
        q = S - pad * 2,
        o = "#ff9f43";
      const br = (x, y, sx, sy) =>
        `<path d="M${x} ${y + sy * 34} V${y} H${x + sx * 34}" fill="none" stroke="${o}" stroke-width="6" stroke-linecap="round"/>`;
      return `<div style="position:relative;width:${S}px;height:${S}px"><svg width="${S}" height="${S}" viewBox="0 0 ${S} ${S}" style="position:absolute;left:0;top:0;overflow:visible">
        <rect x="${pad * 0.5}" y="${pad * 0.5}" width="${S - pad}" height="${S - pad}" rx="10" fill="#f6f6f2"/>
        <g transform="translate(${pad} ${pad}) scale(${(q / N).toFixed(4)})" fill="${col}">${rects}</g>
        ${br(2, 2, 1, 1)}${br(S - 2, 2, -1, 1)}${br(2, S - 2, 1, -1)}${br(S - 2, S - 2, -1, -1)}
        <g data-scan style="filter:drop-shadow(0 0 8px ${o})"><rect x="${pad * 0.5}" y="-3" width="${S - pad}" height="6" rx="3" fill="${o}"/></g></svg></div>`;
    },
    setup: (node, e, c) => {
      const S = e.size || 300,
        scan = node.querySelector("[data-scan]");
      const at = c.T(e.scan, c.tIn + 0.4);
      return (t) => {
        const u = Math.max(0, t - at);
        const ph = (u / 1.6) % 1;
        const y =
          S * 0.08 + S * 0.84 * (0.5 - 0.5 * Math.cos(ph * Math.PI * 2));
        scan.setAttribute("transform", `translate(0 ${y.toFixed(1)})`);
        scan.style.opacity = c.tw(t, at, at + 0.2).toFixed(3);
      };
    },
  };

  // A formal paper letter: a letterhead (a record's disc, the sender, a department, a tag), a
  // subject line, a highlighted `quote` line that sweeps in with a red underline, grey body lines,
  // a scribbled signature and a round red `seal` that stamps down on its beat.
  X.letter = {
    css: (p) => `
      .${p}-lt { position: relative; box-sizing: border-box; border-radius: 6px; background: linear-gradient(180deg, #f6efdf, #ece3cf); color: #2a2418; box-shadow: 0 40px 80px rgba(0,0,0,0.55); padding: 30px 44px 28px; overflow: visible; }
      .${p}-lth { display: flex; align-items: center; gap: 18px; padding-bottom: 16px; border-bottom: 2px solid rgba(60,45,20,0.25); }
      .${p}-lth b { font-size: 20px; letter-spacing: 0.22em; font-weight: 500; }
      .${p}-lth i { display: block; font-size: 24px; font-style: italic; color: #5a4e38; margin-top: 2px; }
      .${p}-ltg { margin-left: auto; font-size: 17px; letter-spacing: 0.2em; color: #5a4e38; align-self: flex-start; }
      .${p}-ltr { margin-top: 20px; font-family: "DM Sans", sans-serif; font-size: 24px; font-weight: 700; white-space: nowrap; }
      .${p}-ltq { position: relative; margin-top: 18px; height: 72px; display: flex; align-items: center; padding: 0 14px; }
      .${p}-ltq span { position: relative; font-size: 46px; color: #8a1020; white-space: nowrap; }
      .${p}-lta { margin-top: 14px; text-align: center; font-size: 70px; line-height: 1.1; color: #1b1b24; white-space: nowrap; }
      .${p}-ltw { position: relative; display: inline-block; margin: 0 0.12em; }
      .${p}-ltw u { position: absolute; left: 50%; top: 100%; width: 30px; height: 30px; margin: 2px 0 0 -15px; border-radius: 50%; background: #d62436; color: #fff; font: 700 19px "DM Sans", sans-serif; text-decoration: none; display: flex; align-items: center; justify-content: center; opacity: 0; }
      .${p}-ltb { height: 11px; border-radius: 6px; background: rgba(60,45,20,0.2); margin-top: 17px; }
      .${p}-ltsig { position: absolute; left: 44px; bottom: 26px; }
      .${p}-ltse { position: absolute; right: 40px; bottom: 22px; width: 118px; height: 118px; }`,
    markup: (e, p, h) => {
      const W = e.w || 780,
        H = e.h || 460,
        n = e.lines != null ? e.lines : 4;
      const disc = `<svg width="64" height="64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#14110d"/><circle cx="32" cy="32" r="20" fill="none" stroke="#3a342a" stroke-width="2"/><circle cx="32" cy="32" r="11" fill="#d62436"/><circle cx="32" cy="32" r="3" fill="#f6efdf"/></svg>`;
      const widths = [96, 88, 92, 70, 84, 60];
      return `<div class="${p}-lt" style="width:${W}px;height:${H}px">
        <div class="${p}-lth">${disc}<div><b class="mono">${h.esc(e.org || "RECORD LABEL")}</b><i class="serif">${h.esc(e.dept || "Legal Department")}</i></div><div class="${p}-ltg mono">${h.esc(e.tag || "FORMAL NOTICE")}</div></div>
        ${e.re ? `<div class="${p}-ltr">${h.esc(e.re)}</div>` : ""}
        ${e.amount ? `<div class="${p}-lta serif"${e.amount.size ? ` style="font-size:${e.amount.size}px"` : ""}>${h.esc(e.amount.text)}${e.amount.accent ? ` for <span style="${h.ink("gradient")}">${h.esc(e.amount.accent)}</span>` : ""}</div>` : ""}
        ${
          e.quote
            ? `<div class="${p}-ltq"><i data-lq style="position:absolute;inset:0;border-radius:6px;background:rgba(214,36,54,0.13)"></i><span class="serif" data-lqt style="opacity:0">${
                e.nums != null
                  ? h
                      .esc(e.quote.text)
                      .split(" ")
                      .map(
                        (w, k) =>
                          `<span class="${p}-ltw">${w}<u data-ln="${k}">${k + 1}</u></span>`,
                      )
                      .join(" ")
                  : h.esc(e.quote.text)
              }</span><u data-lqu style="position:absolute;left:14px;right:14px;bottom:6px;height:4px;border-radius:2px;background:#d62436;transform-origin:left;transform:scaleX(0)"></u></div>`
            : ""
        }
        <div style="margin-top:6px">${Array.from({ length: n }, (_, i) => `<div class="${p}-ltb" style="width:${widths[i % widths.length]}%"></div>`).join("")}</div>
        <svg class="${p}-ltsig" width="170" height="70" viewBox="0 0 170 70"><path d="M6 46 C 22 6, 38 6, 42 34 S 62 62, 78 30 S 100 6, 112 36 S 140 54, 164 24" fill="none" stroke="#243a8f" stroke-width="3" stroke-linecap="round"/><text x="6" y="66" font-family="JetBrains Mono" font-size="12" letter-spacing="2" fill="#5a4e38">${h.esc(e.sign || "FOR THE LABEL")}</text></svg>
        ${e.seal != null ? `<svg class="${p}-ltse" data-ls viewBox="0 0 118 118" style="opacity:0"><circle cx="59" cy="59" r="55" fill="rgba(214,36,54,0.1)" stroke="#d62436" stroke-width="5"/><circle cx="59" cy="59" r="46" fill="none" stroke="#d62436" stroke-width="2" stroke-dasharray="3 5"/><circle cx="59" cy="59" r="30" fill="#14110d"/><circle cx="59" cy="59" r="19" fill="none" stroke="#3a342a" stroke-width="2"/><circle cx="59" cy="59" r="10" fill="#d62436"/><circle cx="59" cy="59" r="2.6" fill="#f6efdf"/></svg>` : ""}</div>`;
    },
    setup: (node, e, c) => {
      const q = node.querySelector("[data-lq]"),
        qt = node.querySelector("[data-lqt]"),
        qu = node.querySelector("[data-lqu]"),
        seal = node.querySelector("[data-ls]");
      const qa = e.quote ? c.T(e.quote.at, c.tIn + 0.8) : 0;
      const nums = Array.from(node.querySelectorAll("[data-ln]")),
        na = e.nums != null ? c.T(e.nums, qa + 0.9) : 0;
      const sa = e.seal != null ? c.T(e.seal, c.tIn + 1.5) : 0;
      return (t) => {
        if (q) {
          const k = c.tw(t, qa, qa + 0.45, c.E.out3);
          q.style.clipPath = `inset(0 ${((1 - k) * 100).toFixed(2)}% 0 0)`;
          qt.style.opacity = c.tw(t, qa + 0.15, qa + 0.45).toFixed(3);
          qu.style.transform = `scaleX(${c.tw(t, qa + 0.4, qa + 0.8, c.E.out3).toFixed(3)})`;
        }
        nums.forEach((n, k) => {
          const a = c.tw(t, na + k * 0.3, na + k * 0.3 + 0.3, c.E.outBack);
          n.style.opacity = Math.min(1, Math.max(0, a) * 2).toFixed(3);
          n.style.transform = `scale(${(0.4 + 0.6 * Math.min(1.1, Math.max(0, a))).toFixed(3)})`;
        });
        if (seal) {
          const k = c.tw(t, sa, sa + 0.22, c.E.in3);
          seal.style.opacity = Math.min(1, k * 1.6).toFixed(3);
          seal.style.transform = `rotate(${(-14 * (1 - k)).toFixed(1)}deg) scale(${(t < sa + 0.22 ? 2.2 - 1.2 * k : 1 + 0.03 * Math.sin((t - sa) * 3)).toFixed(3)})`;
        }
      };
    },
  };

  // ---------- feed, funnel, figures and the other newer props ----------
  // A short bump that dies away after `t0` (0 before it): the glow a number gets when it lands.
  const bump = (t, t0, k) => (t >= t0 ? Math.exp(-(t - t0) * k) : 0);

  // A column of social-post cards, in the look of the Glimpse feed: 440 x 116, ink #151a26, an
  // initials avatar, a name, a meta line, a heart count and an 88px thumbnail. Kinds: post, wed (gold
  // rim, wedding art), meme (grey), ad (amber rim, "Sponsored"), slot (a dashed AD SLOT row). A cyan
  // score chip can hang off the right edge. `scroll` moves the column up; `reorder` glides the cards
  // to new slots by score on a beat.
  const WEDSVG = (gid) =>
    `<svg width="88" height="88" viewBox="0 0 88 88"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd98a"/><stop offset="1" stop-color="#ff8a6b"/></linearGradient></defs>
      <rect width="88" height="88" fill="url(#${gid})"/><path d="M16 88 V42 A28 28 0 0 1 72 42 V88" fill="none" stroke="#fff6e0" stroke-width="3" opacity="0.75"/>
      <circle cx="34" cy="44" r="6.5" fill="#3a2416"/><path d="M27 54 H41 L43 80 H25 Z" fill="#3a2416"/>
      <circle cx="55" cy="44" r="6.5" fill="#6b3b22"/><path d="M50 40 Q 62 38 66 70 L 58 52 Z" fill="#fffaf0" opacity="0.85"/><path d="M55 51 L45 81 H65 Z" fill="#fffaf0"/>
      ${[
        [12, 14],
        [24, 8],
        [70, 12],
        [80, 26],
        [8, 30],
        [62, 6],
        [44, 14],
        [78, 50],
      ]
        .map(
          ([x, y], i) =>
            `<rect x="${x}" y="${y}" width="5" height="3" rx="1" fill="${i % 2 ? "#fff3c4" : "#ffc857"}" transform="rotate(${i * 37} ${x} ${y})"/>`,
        )
        .join("")}</svg>`;
  const MEMESVG = () =>
    `<svg width="88" height="88" viewBox="0 0 88 88"><rect width="88" height="88" fill="#262b38"/><rect x="12" y="9" width="64" height="9" rx="3" fill="#8a90a2" opacity="0.7"/>
      <circle cx="44" cy="46" r="17" fill="none" stroke="#6d7386" stroke-width="3"/><circle cx="38" cy="42" r="2.5" fill="#6d7386"/><circle cx="50" cy="42" r="2.5" fill="#6d7386"/><path d="M36 51 Q44 59 52 51" fill="none" stroke="#6d7386" stroke-width="3" stroke-linecap="round"/>
      <rect x="18" y="72" width="52" height="9" rx="3" fill="#8a90a2" opacity="0.7"/></svg>`;
  X.feed = {
    css: (p) => `
      .${p}-fdw { position: relative; }
      .${p}-fdc { position: absolute; left: 0; top: 0; height: 116px; box-sizing: border-box; border-radius: 18px; background: #151a26; border: 1.5px solid rgba(255,255,255,0.09); box-shadow: 0 18px 40px rgba(0,0,0,0.45); color: #f2f3f7; opacity: 0; }
      .${p}-fdav { position: absolute; left: 18px; top: 18px; width: 54px; height: 54px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-family: "Bebas Neue", sans-serif; font-size: 28px; color: #06070c; padding-top: 3px; box-sizing: border-box; }
      .${p}-fdnm { position: absolute; left: 88px; top: 14px; font-size: 24px; font-weight: 700; white-space: nowrap; line-height: 30px; }
      .${p}-fdmt { position: absolute; left: 88px; top: 46px; font-size: 22px; color: #8a90a2; white-space: nowrap; line-height: 28px; }
      .${p}-fdlk { position: absolute; left: 88px; top: 78px; font-size: 22px; color: #c9ccd8; white-space: nowrap; line-height: 26px; display: flex; align-items: center; gap: 8px; }
      .${p}-fdth { position: absolute; right: 14px; top: 14px; width: 88px; height: 88px; border-radius: 12px; overflow: hidden; background: #232838; }
      .${p}-fdsp { display: inline-block; height: 28px; padding: 0 10px; border-radius: 14px; background: rgba(138,144,162,0.22); color: #c9ccd8; font-size: 22px; line-height: 28px; }
      .${p}-fdsc { position: absolute; right: -64px; top: 34px; height: 46px; padding: 0 14px; border-radius: 23px; background: rgba(6,28,36,0.97); border: 2px solid #22d3ee; color: #bff4ff; font-size: 24px; font-weight: 600; line-height: 42px; white-space: nowrap; box-shadow: 0 0 18px rgba(34,211,238,0.35); opacity: 0; }
      .${p}-fdsl { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); height: 44px; padding: 0 24px; border-radius: 22px; border: 2px dashed #ffb35c; color: #ffb35c; font-size: 24px; letter-spacing: 0.16em; line-height: 40px; white-space: nowrap; }`,
    markup: (e, p, h) => {
      const W = e.w || 440,
        pitch = e.pitch || 132,
        n = e.posts.length;
      const q0 = `${p}f${e.__i}`;
      const heart = (k) =>
        `<svg width="22" height="22" viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.2 0 3.6 1.3 5.3 3.2 1.7-1.9 3.1-3.2 5.3-3.2 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z" fill="${k === "wed" ? "#ff5c8a" : "none"}" stroke="${k === "wed" ? "#ff5c8a" : "#9aa0b2"}" stroke-width="1.8"/></svg>`;
      const cards = e.posts
        .map((q, i) => {
          const k = q.kind || "post";
          if (k === "slot")
            return `<div class="${p}-fdc" data-fc="${i}" style="width:${W}px;border:2px dashed rgba(255,190,90,0.6);background:rgba(255,159,67,0.05);box-shadow:none"><div class="${p}-fdsl mono">AD SLOT</div></div>`;
          const th =
            k === "wed"
              ? WEDSVG(`${q0}w${i}`)
              : k === "meme"
                ? MEMESVG()
                : window.GLIMPSE
                  ? window.GLIMPSE.art(q.seed || i + 1, 88, 88, `${q0}a${i}`)
                  : "";
          const av = k === "meme" ? "#3a3f50" : h.color(q.col, "#4f8cff");
          const meta =
            k === "ad"
              ? `<span class="${p}-fdsp">Sponsored</span>`
              : h.esc(q.meta || "");
          const box =
            k === "wed"
              ? "border:2.5px solid #ffc857;background:linear-gradient(90deg, rgba(255,200,87,0.16), #151a26 65%);box-shadow:0 18px 40px rgba(0,0,0,0.45), 0 0 34px rgba(255,200,87,0.35)"
              : k === "meme"
                ? "background:#10131c;border-color:rgba(255,255,255,0.06)"
                : k === "ad"
                  ? "border:2px solid rgba(255,190,90,0.75);box-shadow:0 18px 40px rgba(0,0,0,0.45), 0 0 26px rgba(255,159,67,0.28)"
                  : "";
          const nm =
            k === "wed"
              ? "color:#ffe2a0"
              : k === "meme"
                ? "color:#9aa0b2;font-weight:500"
                : "";
          return `<div class="${p}-fdc" data-fc="${i}" data-kind="${k}" style="width:${W}px;${box}">
            <div class="${p}-fdav" style="background:${av};${k === "wed" ? "box-shadow:0 0 0 3px #ffc857" : ""}">${h.esc(q.ini || "")}</div>
            <div class="${p}-fdnm" style="${nm}">${h.esc(q.name || "")}</div><div class="${p}-fdmt">${meta}</div>
            <div class="${p}-fdlk">${heart(k)}${h.esc(q.likes || "")}</div>
            <div class="${p}-fdth">${th}</div>
            ${q.score ? `<div class="${p}-fdsc mono" data-sc="${i}" data-layout-allow-overflow data-layout-allow-overlap>${h.esc(q.score)}</div>` : ""}</div>`;
        })
        .join("");
      const sc = e.scale || 1,
        wh = Math.round((e.h || Math.min(1400, n * pitch)) * sc);
      // a window (`h`) cuts the column off top and bottom (and softly, with `fade`) but lets the
      // score chips hang out to the right
      const mask = e.fade
        ? "-webkit-mask-image:linear-gradient(180deg, transparent 0, #000 9%, #000 91%, transparent 100%);mask-image:linear-gradient(180deg, transparent 0, #000 9%, #000 91%, transparent 100%);"
        : "";
      return `<div class="${p}-fdw" style="width:${Math.round(W * sc)}px;height:${wh}px">
        <div style="position:absolute;left:${e.h ? -60 : 0}px;top:0;width:${Math.round(W * sc) + (e.h ? 200 : 0)}px;height:${wh}px;${e.h ? `overflow:hidden;${mask}` : ""}"><div style="position:absolute;left:${e.h ? 60 : 0}px;top:0;transform:scale(${sc});transform-origin:0 0"><div data-strip style="position:absolute;left:0;top:0">${cards}</div></div></div></div>`;
    },
    setup: (node, e, c) => {
      const posts = e.posts,
        n = posts.length,
        pitch = e.pitch || 132;
      const cards = Array.from(node.querySelectorAll("[data-fc]"));
      const strip = node.querySelector("[data-strip]");
      const ins = posts.map((q, i) => c.T(q.at, c.tIn + 0.1 + i * 0.1));
      const chipAt = posts.map((q, i) => c.T(q.scoreAt, ins[i] + 0.35));
      const scr = (e.scroll || []).map((s) => ({
        t: c.T(s.at, c.tIn),
        y: s.y,
        d: s.dur || 0.9,
      }));
      let cur = posts.map((_, i) => i);
      const steps = (e.reorder || []).map((r) => {
        const order =
          r.order ||
          posts
            .map((_, i) => i)
            .sort(
              (a, b) =>
                (parseFloat(posts[b].score) || 0) -
                  (parseFloat(posts[a].score) || 0) || a - b,
            );
        const to = cur.slice();
        order.forEach((pi, slot) => {
          if (pi < n) to[pi] = slot;
        });
        const k = { t: c.T(r.at, c.tIn + 1), d: r.dur || 0.9, from: cur, to };
        cur = to;
        return k;
      });
      return (t) => {
        let sy = 0;
        scr.forEach((s) => {
          sy += (s.y - sy) * c.tw(t, s.t, s.t + s.d, c.E.io3);
        });
        strip.style.transform = `translateY(${(-sy).toFixed(1)}px)`;
        cards.forEach((cd, i) => {
          const kind = cd.dataset.kind;
          let slot = i,
            ph = 0,
            up = 1;
          steps.forEach((s) => {
            const q = c.tw(t, s.t, s.t + s.d, c.E.io3);
            slot += (s.to[i] - slot) * q;
            if (s.to[i] !== s.from[i]) {
              ph = Math.max(ph, q * (1 - q) * 4);
              up = s.to[i] < s.from[i] ? 1 : -0.5;
            }
          });
          const a = c.tw(t, ins[i], ins[i] + 0.45, c.E.outExpo);
          const x = (1 - a) * -30 + (kind === "wed" ? -30 : 16) * ph * up;
          cd.style.opacity = a.toFixed(3);
          cd.style.zIndex = kind === "wed" ? 5 : 1;
          cd.style.transform = `translate(${x.toFixed(1)}px, ${(slot * pitch).toFixed(1)}px) scale(${(1 + (kind === "wed" ? 0.06 * ph : 0)).toFixed(4)})`;
          const chip = cd.querySelector("[data-sc]");
          if (chip) {
            const k = c.tw(t, chipAt[i], chipAt[i] + 0.3, c.E.outBack);
            chip.style.opacity = Math.min(1, Math.max(0, k) * 2).toFixed(3);
            chip.style.transform = `scale(${(0.5 + 0.5 * Math.max(0, k)).toFixed(3)})`;
          }
        });
      };
    },
  };

  // A funnel: stacked trapezoids narrowing downwards with dots falling through, thinning at each
  // stage (MILLIONS / A FEW THOUSAND / A FEW HUNDRED / TOP 10).
  X.funnel = {
    css: (p) => `
      .${p}-fnw { position: relative; }
      .${p}-fnt { position: absolute; left: 0; width: 100%; text-align: center; opacity: 0; }
      .${p}-fnt b { display: block; font-family: "Bebas Neue", sans-serif; font-weight: 400; font-size: 64px; line-height: 1; padding-top: 6px; white-space: nowrap; }
      .${p}-fnt span { display: block; margin-top: 4px; font-size: 24px; color: #bff4ff; white-space: nowrap; }`,
    markup: (e, p, h) => {
      const W = e.w || 1400,
        st = e.stages,
        n = st.length;
      const wid = st.map((_, k) => W * (1 - (k / (n - 1)) * 0.7143));
      const trap = (k) => {
        const w0 = wid[k],
          w1 = k < n - 1 ? wid[k + 1] : wid[k] * 0.82,
          y = k * 174;
        return `${W / 2 - w0 / 2},${y} ${W / 2 + w0 / 2},${y} ${W / 2 + w1 / 2},${y + 150} ${W / 2 - w1 / 2},${y + 150}`;
      };
      const sv = st
        .map(
          (_, k) =>
            `<polygon data-tz="${k}" points="${trap(k)}" fill="rgba(34,211,238,0.06)" stroke="#22d3ee" stroke-width="2.5" opacity="0"/>`,
        )
        .join("");
      const dots = Array.from(
        { length: 90 },
        (_, k) =>
          `<circle data-pt="${k}" r="${(3 + (((k * 37) % 10) / 10) * 3).toFixed(1)}" fill="${k % 9 === 0 ? "#3ddc84" : "#22d3ee"}" opacity="0"/>`,
      ).join("");
      const tx = st
        .map((s, k) => {
          const last = k === n - 1;
          const cc = s.color ? h.color(s.color) : last ? "#3ddc84" : "";
          return `<div class="${p}-fnt" data-tt="${k}" style="top:${k * 174 + 8}px"><b${cc ? ` style="color:${cc}"` : ""}>${h.esc(s.text)}</b>${s.sub ? `<span class="mono"${last ? ' style="color:#c9f7dc"' : ""}>${h.esc(s.sub)}</span>` : ""}</div>`;
        })
        .join("");
      return `<div class="${p}-fnw" style="width:${W}px;height:${n * 174}px"><svg width="${W}" height="${n * 174}" viewBox="0 0 ${W} ${n * 174}" style="position:absolute;left:0;top:0;overflow:visible" data-layout-allow-overlap data-layout-allow-overflow>${sv}${dots}</svg>${tx}</div>`;
    },
    setup: (node, e, c) => {
      const W = e.w || 1400,
        st = e.stages,
        n = st.length;
      const wid = st.map((_, k) => W * (1 - (k / (n - 1)) * 0.7143));
      const at = st.map((s, k) => c.T(s.at, c.tIn + 0.6 + k * 0.8));
      const keep = st.map((s, k) =>
        s.keep != null ? s.keep : Math.round(90 / Math.pow(2.4, k)),
      );
      const poly = Array.from(node.querySelectorAll("[data-tz]"));
      const txt = Array.from(node.querySelectorAll("[data-tt]"));
      const pts = Array.from(node.querySelectorAll("[data-pt]"));
      const r = c.r;
      const P = pts.map(() => ({
        x: r() - 0.5,
        s: r(),
        v: 0.18 + r() * 0.2,
        d: r() * 10,
      }));
      const t0 = c.T(e.drop, at[0]);
      const total = n * 174 - 24;
      const cols = st.map((s, k) =>
        s.color ? c.color(s.color) : k === n - 1 ? "#3ddc84" : "#22d3ee",
      );
      return (t) => {
        st.forEach((_, k) => {
          const p0 = c.tw(t, c.tIn + 0.1 + k * 0.1, c.tIn + 0.5 + k * 0.1),
            lit = c.tw(t, at[k] - 0.2, at[k] + 0.2);
          const green = k === n - 1 && lit > 0.5;
          poly[k].setAttribute(
            "opacity",
            (p0 * (0.35 + 0.65 * lit)).toFixed(3),
          );
          poly[k].setAttribute("stroke", cols[k]);
          poly[k].setAttribute(
            "fill",
            green
              ? "rgba(61,220,132,0.16)"
              : `rgba(34,211,238,${(0.04 + 0.1 * lit).toFixed(3)})`,
          );
          txt[k].style.opacity = (p0 * (0.25 + 0.75 * lit)).toFixed(3);
          txt[k].style.transform =
            `scale(${(1 + 0.08 * bump(t, at[k] + 0.2, 4)).toFixed(3)})`;
        });
        pts.forEach((el, k) => {
          const q = P[k];
          if (t < t0) {
            el.setAttribute("opacity", 0);
            return;
          }
          const u = ((t - t0) * q.v + q.d / 10) % 1,
            y = u * total;
          const s = Math.min(n - 1, Math.floor(y / 174));
          const w =
            (wid[s] +
              ((s < n - 1 ? wid[s + 1] : wid[s] * 0.82) - wid[s]) *
                Math.min(1, (y - s * 174) / 150)) *
            0.42;
          const alive = k < keep[s] && t > at[s] - 0.2;
          el.setAttribute("cx", (W / 2 + q.x * w * 2).toFixed(1));
          el.setAttribute("cy", y.toFixed(1));
          el.setAttribute("opacity", alive ? (0.35 + 0.4 * q.s).toFixed(2) : 0);
        });
      };
    },
  };

  // A stick figure with props (waiter, auctioneer, shop assistant with a customer, street performer)
  // and an optional speech bubble.
  const FIG = {
    waiter: { w: 580, h: 320, vb: "0 120 580 320", say: [250, 0] },
    auctioneer: { w: 820, h: 580, vb: "20 130 820 580", say: [470, 0] },
    shop: { w: 700, h: 330, vb: "100 250 700 330", say: [110, 0] },
    performer: { w: 740, h: 440, vb: "100 220 740 440", say: [440, 40] },
    performerTill: { w: 980, h: 440, vb: "100 220 980 440", say: [440, 40] },
    referee: { w: 640, h: 430, vb: "250 270 640 430", say: [20, 0] },
  };
  X.figure = {
    css: (p) => `
      .${p}-fgw { position: relative; }
      .${p}-fgs { position: absolute; min-height: 70px; padding: 8px 26px; border-radius: 35px 35px 35px 8px; background: #f2f3f7; color: #151a26; display: flex; align-items: center; justify-content: center; text-align: center; font-size: 40px; line-height: 1.15; white-space: pre; opacity: 0; transform-origin: 0 100%; }`,
    markup: (e, p, h) => {
      // a shop with a `sign` draws its facade too (sign bar, awning, window) in a bigger box
      const f =
          e.variant === "shop" && e.sign
            ? { w: 800, h: 540, vb: "20 40 800 540", say: [110, 190] }
            : e.variant === "performer" && e.till
              ? FIG.performerTill
              : FIG[e.variant],
        sc = e.scale || 1;
      const k = h.color(e.color, "#f2f3f7");
      const S = (w) =>
        `stroke="${k}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none"`;
      let body = "";
      if (e.variant === "waiter") {
        body = `<path d="M40 420 H 540" stroke="rgba(255,255,255,0.12)" stroke-width="3"/>
          <g data-fig transform="translate(440 300)">
            <circle cx="0" cy="-116" r="26" ${S(5)}/><path d="M0 -90 V 10 M0 10 L-26 80 M0 10 L26 80" ${S(5)}/>
            <path d="M-12 -84 L12 -76 L12 -84 L-12 -76 Z" fill="#ff4d5e"/><path d="M0 -66 L-34 -20" ${S(5)}/>
            <path d="M0 -66 L44 -48 L58 -80" ${S(5)}/>
            <g><path d="M20 -82 H 100" stroke="#c9ccd8" stroke-width="5" stroke-linecap="round"/>
              <path d="M48 -86 H 80 L 76 -116 H 52 Z" fill="#ffe2a0" stroke="#ffc857" stroke-width="3" stroke-linejoin="round"/><path d="M80 -108 C 92 -108, 92 -94, 79 -94" fill="none" stroke="#ffc857" stroke-width="3"/>
              <path data-stm d="M58 -124 C 54 -134, 64 -138, 60 -150 M70 -124 C 66 -134, 76 -138, 72 -150" fill="none" stroke="#f2f3f7" stroke-width="2.5" stroke-linecap="round" opacity="0.6"/></g></g>`;
      } else if (e.variant === "auctioneer") {
        const n = e.bidders || 4;
        body = `<rect x="40" y="560" width="760" height="8" rx="4" fill="rgba(255,200,87,0.25)"/>
          <path d="M200 560 L230 380 L430 380 L460 560 Z" fill="#1a2033" stroke="#ffc857" stroke-width="3"/>
          <rect x="210" y="368" width="240" height="18" rx="6" fill="#ffc857"/>
          <circle cx="330" cy="190" r="46" ${S(6)}/>
          <circle cx="314" cy="186" r="5" fill="${k}"/><circle cx="346" cy="186" r="5" fill="${k}"/><path d="M314 208 Q330 218 346 208" ${S(4)}/>
          <path d="M330 236 L330 368" ${S(7)}/><path d="M330 270 L262 336" ${S(7)}/>
          <g data-gav><path d="M330 270 L410 300" ${S(7)}/><rect x="404" y="268" width="14" height="64" rx="4" fill="#ffc857" transform="rotate(20 411 300)"/><rect x="392" y="282" width="56" height="34" rx="8" fill="#c98a2a" transform="rotate(20 420 299)"/></g>
          <rect x="440" y="352" width="60" height="16" rx="4" fill="#c98a2a"/>
          ${Array.from({ length: n }, (_, j) => `<g data-bp="${j}" opacity="0"><circle cx="${110 + j * 190}" cy="630" r="22" fill="none" stroke="#9aa0b2" stroke-width="5"/><path d="M${110 + j * 190} 652 L${110 + j * 190} 690" stroke="#9aa0b2" stroke-width="6"/><line x1="${132 + j * 190}" y1="640" x2="${150 + j * 190}" y2="600" stroke="#9aa0b2" stroke-width="4"/><rect x="${136 + j * 190}" y="568" width="32" height="32" rx="8" fill="#22283a" stroke="#ffc857" stroke-width="2"/></g>`).join("")}`;
      } else if (e.variant === "shop") {
        const facade = e.sign
          ? `<rect x="20" y="40" width="780" height="80" rx="10" fill="#1a2033" stroke="#ffc857" stroke-width="3"/>
          ${[0, 1, 2, 3, 4, 5, 6, 7].map((j) => `<path d="M${20 + j * 97.5} 120 q48.75 50 97.5 0" fill="${j % 2 ? "#ff5c8a" : "#f2f3f7"}" opacity="0.85"/>`).join("")}
          <text x="410" y="96" text-anchor="middle" font-family="Bebas Neue" font-size="48" fill="#ffc857">${h.esc(e.sign)}</text>
          <rect x="40" y="190" width="740" height="360" rx="8" fill="rgba(255,200,87,0.06)" stroke="rgba(255,200,87,0.25)" stroke-width="2"/>
          <line x1="20" y1="560" x2="100" y2="560" stroke="rgba(255,255,255,0.25)" stroke-width="4"/>`
          : "";
        body = `${facade}<line x1="${e.sign ? 20 : 100}" y1="560" x2="800" y2="560" stroke="rgba(255,255,255,0.25)" stroke-width="4"/>
          <g data-as ${S(6)}>
            <circle cx="180" cy="360" r="34"/><path d="M180 394 L180 480 M180 480 L150 556 M180 480 L210 556 M180 420 L230 400 M180 420 L140 460"/>
            <rect x="190" y="424" width="26" height="18" rx="3" fill="#ffc857" stroke="none"/><circle cx="170" cy="356" r="4" fill="${k}" stroke="none"/><circle cx="192" cy="356" r="4" fill="${k}" stroke="none"/><path d="M168 372 Q181 382 194 372" stroke-width="4"/></g>
          <g ${S(6)}>
            <path d="M640 394 L640 480 M640 480 L612 556 M640 480 L668 556 M640 420 L600 462 M640 420 L690 470"/>
            <path d="M672 470 h58 l-8 56 h-42 z" fill="#ff9f43" stroke="#ff9f43" stroke-width="3"/><path d="M682 470 a19 19 0 0 1 38 0" stroke-width="4"/><path d="M684 490 h34 M686 508 h30" stroke="#a85a14" stroke-width="3"/>
            <g data-ch><circle cx="640" cy="360" r="34"/><circle cx="629" cy="356" r="4" fill="${k}" stroke="none"/><circle cx="651" cy="356" r="4" fill="${k}" stroke="none"/><path d="M628 378 L652 378" stroke-width="4"/></g></g>`;
      } else if (e.variant === "referee") {
        body = `<line x1="250" y1="672" x2="890" y2="672" stroke="rgba(255,255,255,0.18)" stroke-width="3"/>
          <g data-rf opacity="0" transform="translate(380 520)">
            <circle cy="-120" r="34" fill="#f2f3f7"/><rect x="-46" y="-80" width="92" height="140" rx="26" fill="#151a26" stroke="${k}" stroke-width="4"/>
            <path d="M-22 -80 L -22 60 M 0 -80 L 0 60 M 22 -80 L 22 60" stroke="${k}" stroke-width="3" opacity="0.35"/>
            <path d="M-46 70 L -40 150 M 46 70 L 40 150" stroke="${k}" stroke-width="12" stroke-linecap="round"/>
            <g data-arm><path d="M46 -60 L 110 -110" stroke="${k}" stroke-width="12" stroke-linecap="round"/></g>
            <g data-wh opacity="0"><rect x="96" y="-136" width="34" height="22" rx="10" fill="#ffc857"/><path d="M138 -150 L 158 -164 M 140 -126 L 166 -126 M 138 -104 L 158 -92" stroke="#ffc857" stroke-width="4" stroke-linecap="round"/></g></g>
          <g data-fc opacity="0" transform="translate(380 300)"><rect x="-90" y="-26" width="180" height="52" rx="26" fill="#2a2008" stroke="#ffc857" stroke-width="2.5"/><text y="9" text-anchor="middle" font-family="JetBrains Mono" font-size="24" letter-spacing="2" fill="#ffc857" style="opacity:1;white-space:normal">${h.esc(e.callText || "FAST CALL")}</text></g>
          <g data-tv transform="translate(720 470)" opacity="0">
            <rect x="-130" y="-90" width="260" height="170" rx="16" fill="#0b1a22" stroke="#22d3ee" stroke-width="5"/><rect data-tvs x="-114" y="-74" width="228" height="138" rx="8" fill="#0f2a36"/>
            <path d="M-14 -26 L 22 -6 L -14 14 Z" fill="#22d3ee"/><line x1="-40" y1="80" x2="-60" y2="120" stroke="#22d3ee" stroke-width="5"/><line x1="40" y1="80" x2="60" y2="120" stroke="#22d3ee" stroke-width="5"/>
            <text y="56" text-anchor="middle" font-family="JetBrains Mono" font-size="22" letter-spacing="3" fill="#9beeff" style="opacity:1;white-space:normal">${h.esc(e.reviewText || "REVIEW")}</text>
            <rect data-scan x="-114" y="-74" width="228" height="8" fill="#22d3ee" opacity="0.6"/></g>
          <g data-ok opacity="0" transform="translate(720 640)"><rect x="-110" y="-28" width="220" height="56" rx="28" fill="#0c2a1c" stroke="#3ddc84" stroke-width="3"/><text y="9" text-anchor="middle" font-family="JetBrains Mono" font-size="24" letter-spacing="2" fill="#3ddc84" style="opacity:1;white-space:normal">${h.esc(e.checkedText || "✓ CHECKED")}</text></g>`;
      } else {
        const cn = e.crowd != null ? e.crowd : 18;
        const rr = seeded(e.__i + 11);
        const crowd = Array.from({ length: cn }, (_, j) => {
          const a = Math.PI * (0.05 + 0.9 * (j / Math.max(1, cn - 1))),
            r0 = 250 + (j % 3) * 46;
          return {
            x: 470 + Math.cos(a) * r0,
            y: 610 - Math.sin(a) * r0 * 0.34,
            c: ["#5b6383", "#7a819b", "#4a5170"][j % 3],
            d: rr(),
          };
        });
        body = `<line x1="100" y1="640" x2="840" y2="640" stroke="rgba(255,255,255,0.2)" stroke-width="3"/>
          <ellipse cx="470" cy="600" rx="200" ry="34" fill="rgba(255,200,87,0.12)"/>
          ${crowd.map((q, j) => `<g data-cw="${j}" data-d="${q.d.toFixed(3)}" opacity="0"><circle cx="${q.x.toFixed(1)}" cy="${(q.y - 28).toFixed(1)}" r="16" fill="${q.c}"/><rect x="${(q.x - 18).toFixed(1)}" y="${(q.y - 8).toFixed(1)}" width="36" height="48" rx="14" fill="${q.c}"/></g>`).join("")}
          <g ${S(7)}><circle cx="470" cy="400" r="34"/><circle cx="459" cy="396" r="4" fill="${k}" stroke="none"/><circle cx="481" cy="396" r="4" fill="${k}" stroke="none"/><path d="M458 412 Q470 424 482 412" stroke-width="4"/>
            <path d="M470 434 L470 520 M470 520 L440 594 M470 520 L500 594"/><path data-la d="M470 456 L420 430"/><path data-ra d="M470 456 L520 430"/></g>
          ${[0, 1, 2].map((j) => `<circle data-ball="${j}" r="14" fill="${["#ff9f43", "#22d3ee", "#ff5c8a"][j]}"/>`).join("")}
          <g data-hat><path d="M560 600 h80 l-10 -40 h-60 z" fill="#2a3048" stroke="#ffc857" stroke-width="3"/><ellipse cx="600" cy="600" rx="56" ry="10" fill="#2a3048" stroke="#ffc857" stroke-width="3"/></g>
          ${
            e.till
              ? `<g data-till><rect x="880" y="420" width="190" height="150" rx="14" fill="#1a2033" stroke="#3ddc84" stroke-width="3"/><rect x="900" y="440" width="150" height="46" rx="6" fill="rgba(61,220,132,0.18)"/>
            <text x="975" y="473" text-anchor="middle" font-family="JetBrains Mono" font-size="24" fill="#3ddc84">TILL</text><rect x="900" y="500" width="150" height="50" rx="6" fill="#121726"/><rect x="900" y="570" width="170" height="70" fill="#141a2a"/></g>
            ${Array.from({ length: 7 }, (_, j) => `<g data-co="${j}" opacity="0"><circle r="16" fill="#ffc857" stroke="#c98a2a" stroke-width="3"/><text y="7" text-anchor="middle" font-family="Bebas Neue" font-size="20" fill="#7a4d0a">$</text></g>`).join("")}`
              : ""
          }`;
      }
      const say = e.say
        ? `<div class="${p}-fgs" data-say style="left:${e.say.x != null ? e.say.x : f.say[0]}px;top:${e.say.y != null ? e.say.y : f.say[1]}px${e.say.size ? `;font-size:${e.say.size}px` : ""}">${h.esc(e.say.text)}</div>`
        : "";
      return `<div class="${p}-fgw" style="width:${Math.round(f.w * sc)}px;height:${Math.round(f.h * sc)}px"><div style="position:absolute;left:0;top:0;width:${f.w}px;height:${f.h}px;transform:scale(${sc});transform-origin:0 0">
        <svg width="${f.w}" height="${f.h}" viewBox="${f.vb}" style="position:absolute;left:0;top:0;overflow:visible" data-layout-allow-overlap data-layout-allow-overflow>${body}</svg>${say}</div></div>`;
    },
    setup: (node, e, c) => {
      const $ = (s) => node.querySelector(s);
      const sayEl = $("[data-say]"),
        sayAt = e.say ? c.T(e.say.at, c.tIn + 0.5) : 0,
        sayOut = e.say && e.say.out ? c.T(e.say.out, null) : null;
      const v = e.variant;
      const strike = (t, s) =>
        t > s && t < s + 0.5 ? Math.sin(((t - s) / 0.5) * Math.PI) : 0;
      const fig = $("[data-fig]"),
        stm = $("[data-stm]"),
        walk = e.walk ? c.T(e.walk.at, c.tIn + 0.2) : c.tIn + 0.2,
        walkD = (e.walk && e.walk.dur) || 1.4;
      const gav = $("[data-gav]"),
        hits = (e.hits || [c.tIn + 0.5]).map((a) => c.T(a, c.tIn + 0.5)),
        bps = Array.from(node.querySelectorAll("[data-bp]")),
        bidAt = c.T(e.bidAt, c.tIn + 0.4);
      const as = $("[data-as]"),
        ch = $("[data-ch]"),
        leanAt = e.lean ? c.T(e.lean.at, c.tIn + 0.5) : null,
        leanEnd = e.lean && e.lean.until ? c.T(e.lean.until, null) : null,
        shakeAt = e.shake ? c.T(e.shake, null) : null;
      const rfEl = $("[data-rf]"),
        rfArm = $("[data-arm]"),
        rfWh = $("[data-wh]"),
        rfFc = $("[data-fc]"),
        rfTv = $("[data-tv]"),
        rfScan = $("[data-scan]"),
        rfOk = $("[data-ok]"),
        rfTvs = $("[data-tvs]");
      const rfAt = c.T(e.at, c.tIn + 0.3),
        rfWhistle = c.T(e.whistle, rfAt + 0.8),
        rfReview = c.T(e.review, rfWhistle + 1.2),
        rfChecked = c.T(e.checked, rfReview + 1.8);
      const rfPop = (t, t0, k) => (t > t0 ? Math.exp(-(t - t0) * k) : 0);
      const cws = Array.from(node.querySelectorAll("[data-cw]")),
        balls = Array.from(node.querySelectorAll("[data-ball]")),
        la = $("[data-la]"),
        ra = $("[data-ra]"),
        hat = $("[data-hat]"),
        cos = Array.from(node.querySelectorAll("[data-co]")),
        tillAt = c.T(e.till, c.tIn + 1.5),
        crowdAt = c.T(e.crowdAt, c.tIn + 0.5);
      return (t) => {
        if (sayEl) {
          let a = c.tw(t, sayAt - 0.1, sayAt + 0.3, c.E.outBack);
          if (sayOut != null) a *= 1 - c.tw(t, sayOut - 0.1, sayOut + 0.2);
          sayEl.style.opacity = Math.min(1, Math.max(0, a)).toFixed(3);
          sayEl.style.transform = `scale(${(0.6 + 0.4 * Math.min(1.04, Math.max(0, a))).toFixed(3)})`;
        }
        if (v === "waiter") {
          const wk = c.tw(t, walk, walk + walkD, c.E.io3);
          const bob =
            Math.abs(Math.sin(t * 7)) * 5 * (wk > 0 && wk < 1 ? 1 : 0);
          fig.setAttribute(
            "transform",
            `translate(${(440 - 270 * wk).toFixed(1)} ${(300 - bob).toFixed(1)})`,
          );
          stm.setAttribute(
            "transform",
            `translate(0 ${(-((t * 12) % 8)).toFixed(1)})`,
          );
        } else if (v === "auctioneer") {
          const k = hits.reduce((m, s) => m + strike(t, s), 0);
          gav.setAttribute(
            "transform",
            `rotate(${(-28 * Math.min(1, k)).toFixed(1)} 330 270)`,
          );
          bps.forEach((g, j) => {
            const q = c.tw(
              t,
              bidAt + j * 0.12,
              bidAt + 0.4 + j * 0.12,
              c.E.outBack,
            );
            g.setAttribute(
              "opacity",
              Math.min(1, Math.max(0, q) * 2).toFixed(3),
            );
            g.setAttribute(
              "transform",
              `translate(0 ${((1 - Math.min(1, q)) * 30 - (t > bidAt + 0.8 ? 6 * Math.max(0, Math.sin(t * 6 + j * 1.7)) : 0)).toFixed(1)})`,
            );
          });
        } else if (v === "shop") {
          const lean =
            leanAt == null
              ? 0
              : c.tw(t, leanAt - 0.2, leanAt + 0.4, c.E.lin) *
                (leanEnd == null
                  ? 1
                  : 1 - c.tw(t, leanEnd, leanEnd + 0.5, c.E.lin));
          as.setAttribute(
            "transform",
            `translate(${(60 * lean).toFixed(1)} 0)`,
          );
          const sh =
            shakeAt != null && t > shakeAt && t < shakeAt + 1.4
              ? Math.sin((t - shakeAt) * 22) * 14 * (1 - (t - shakeAt) / 1.4)
              : 0;
          ch.setAttribute("transform", `rotate(${sh.toFixed(1)} 640 394)`);
        } else if (v === "referee") {
          const ob2 = (q) => Math.min(1, Math.max(0, q) * 2).toFixed(3);
          const rf = c.tw(t, rfAt, rfAt + 0.5, c.E.outBack);
          rfEl.setAttribute("opacity", ob2(rf));
          rfEl.setAttribute(
            "transform",
            `translate(380 ${(520 + (1 - Math.min(1, rf)) * 40).toFixed(1)})`,
          );
          const fa = c.tw(t, rfWhistle - 0.1, rfWhistle + 0.15, c.E.outBack);
          rfWh.setAttribute(
            "opacity",
            (
              fa *
              (0.6 +
                0.4 * Math.abs(Math.sin(t * 14)) * rfPop(t, rfWhistle, 1.5) +
                0.4 * (1 - rfPop(t, rfWhistle, 1.5)))
            ).toFixed(3),
          );
          rfArm.setAttribute(
            "transform",
            `rotate(${(-12 * fa).toFixed(2)} 46 -60)`,
          );
          rfFc.setAttribute("opacity", ob2(fa));
          rfFc.setAttribute(
            "transform",
            `translate(380 ${(300 - 10 * Math.min(1, fa)).toFixed(1)})`,
          );
          const tv = c.tw(t, rfReview - 0.2, rfReview + 0.25, c.E.outBack);
          rfTv.setAttribute("opacity", ob2(tv));
          rfTv.setAttribute(
            "transform",
            `translate(720 470) scale(${(0.6 + 0.4 * Math.min(1.08, tv)).toFixed(3)})`,
          );
          const scn = c.tw(t, rfReview + 0.2, rfChecked, c.E.io3);
          rfScan.setAttribute("y", (-74 + 130 * ((scn * 2) % 1)).toFixed(1));
          rfScan.setAttribute(
            "opacity",
            (scn > 0 && scn < 1 ? 0.7 : 0).toFixed(2),
          );
          const ok = c.tw(t, rfChecked, rfChecked + 0.3, c.E.outBack);
          rfOk.setAttribute("opacity", ob2(ok));
          rfOk.setAttribute(
            "transform",
            `translate(720 ${(640 + (1 - Math.min(1, ok)) * 20).toFixed(1)})`,
          );
          rfTvs.setAttribute("fill", ok > 0.5 ? "#0f3324" : "#0f2a36");
        } else {
          [0, 1, 2].forEach((j) => {
            const ph = t * 3.2 + j * ((Math.PI * 2) / 3);
            balls[j].setAttribute("cx", (470 + Math.sin(ph) * 54).toFixed(1));
            balls[j].setAttribute(
              "cy",
              (360 - Math.abs(Math.cos(ph)) * 120).toFixed(1),
            );
          });
          la.setAttribute(
            "d",
            `M470 456 L${(420 + 6 * Math.sin(t * 6.4)).toFixed(1)} ${(428 + 8 * Math.cos(t * 6.4)).toFixed(1)}`,
          );
          ra.setAttribute(
            "d",
            `M470 456 L${(520 - 6 * Math.sin(t * 6.4)).toFixed(1)} ${(428 - 8 * Math.cos(t * 6.4)).toFixed(1)}`,
          );
          cws.forEach((g, j) => {
            const d = +g.dataset.d;
            const q = c.tw(
              t,
              crowdAt + d * 0.8,
              crowdAt + 0.4 + d * 0.8,
              c.E.outBack,
            );
            g.setAttribute(
              "opacity",
              Math.min(1, Math.max(0, q) * 2).toFixed(3),
            );
            g.setAttribute(
              "transform",
              `translate(0 ${((1 - Math.min(1, q)) * 30 - (t > crowdAt + 1.4 ? 6 * Math.max(0, Math.sin(t * 7 + j)) : 0)).toFixed(1)})`,
            );
          });
          cos.forEach((g, j) => {
            const s0 = tillAt + j * 0.35,
              ph = t > s0 ? ((t - s0) % 2.45) / 0.9 : -1;
            if (ph < 0 || ph > 1) {
              g.setAttribute("opacity", 0);
              return;
            }
            const x = 950 + (600 - 950) * ph,
              y = 430 - Math.sin(ph * Math.PI) * 170 + ph * 150;
            g.setAttribute(
              "opacity",
              (Math.min(1, ph * 6) * (ph > 0.9 ? (1 - ph) * 10 : 1)).toFixed(3),
            );
            g.setAttribute(
              "transform",
              `translate(${x.toFixed(1)} ${y.toFixed(1)})`,
            );
          });
          hat.setAttribute(
            "transform",
            `translate(0 ${(-4 * bump(t, crowdAt + 0.9, 3) * Math.sin(t * 20)).toFixed(1)})`,
          );
        }
      };
    },
  };

  // A crowd of dots split by a coin flip into two shop windows (A wider than B); people walk in and
  // two pills count up their walk-in rates.
  const ABA = { x: 220, w: 680 },
    ABB = { x: 1180, w: 440 },
    ABY = 420,
    ABH = 350;
  X["ab-split"] = {
    css: (p) => `
      .${p}-abw { position: relative; width: 1560px; height: 740px; }
      .${p}-abp { position: absolute; top: 640px; height: 70px; padding: 0 24px; border-radius: 20px; background: rgba(6,7,12,0.85); border: 2px solid rgba(34,211,238,0.6); display: flex; align-items: center; gap: 14px; font-size: 26px; white-space: nowrap; opacity: 0; color: #f2f3f7; }
      .${p}-abp b { font-family: "Bebas Neue", sans-serif; font-weight: 400; font-size: 52px; color: #22d3ee; padding-top: 6px; }`,
    markup: (e, p, h) => {
      const shop = (s, k, c, goods, name) => {
        const na = Math.round(s.w / 68);
        return `<g data-shop="${k}" opacity="0">
          <rect x="${s.x}" y="${ABY}" width="${s.w}" height="${ABH}" rx="14" fill="#121726" stroke="${c}" stroke-width="3"/>
          <g data-aw="${k}" opacity="0">${Array.from({ length: na }, (_, j) => `<path d="M${s.x + j * (s.w / na)} ${ABY} q${s.w / na / 2} 40 ${s.w / na} 0" fill="${j % 2 ? "#ff5c8a" : "#f2f3f7"}" opacity="0.85"/>`).join("")}</g>
          <rect x="${s.x + 30}" y="${ABY + 70}" width="${s.w - 190}" height="180" rx="10" fill="rgba(255,200,87,0.08)" stroke="rgba(255,200,87,0.4)" stroke-width="2"/>
          <g data-gd="${k}" opacity="0">${goods}</g>
          <rect x="${s.x + s.w - 130}" y="${ABY + 110}" width="100" height="${ABH - 110}" rx="8" fill="#1d2438" stroke="${c}" stroke-width="2"/><circle cx="${s.x + s.w - 48}" cy="${ABY + 240}" r="5" fill="${c}"/>
          ${name ? `<text x="${s.x + s.w / 2}" y="${ABY - 18}" text-anchor="middle" font-family="JetBrains Mono" font-size="26" letter-spacing="3" fill="${c}">${h.esc(name)}</text>` : ""}</g>`;
      };
      const bread = (x, y) =>
        `<ellipse cx="${x}" cy="${y}" rx="46" ry="24" fill="#c98a2a"/><path d="M${x - 26} ${y - 10} l10 14 M${x - 4} ${y - 14} l10 14 M${x + 18} ${y - 12} l10 14" stroke="#7a4d0a" stroke-width="4" stroke-linecap="round"/>`;
      const cake = (x, y) =>
        `<rect x="${x - 40}" y="${y - 20}" width="80" height="44" rx="6" fill="#ff9fc0"/><rect x="${x - 40}" y="${y - 30}" width="80" height="14" rx="6" fill="#f2f3f7"/><circle cx="${x}" cy="${y - 40}" r="8" fill="#ff4d5e"/>`;
      const names = e.names || [];
      const nCrowd = e.crowd || 40;
      const walkers = Array.from(
        { length: 30 },
        (_, k) =>
          `<g data-wk="${k}" opacity="0"><circle r="13" fill="${k % 10 === 3 ? "#22d3ee" : "#9aa0b2"}"/><rect x="-11" y="14" width="22" height="26" rx="9" fill="${k % 10 === 3 ? "#22d3ee" : "#9aa0b2"}"/></g>`,
      ).join("");
      const pill = (k, x) =>
        `<div class="${p}-abp" data-pill="${k}" style="left:${x}px"><span>${h.esc(e.pillText || "walk in")}</span><b data-pv="${k}">0.0%</b></div>`;
      return `<div class="${p}-abw"><svg width="1560" height="640" viewBox="100 150 1560 640" style="position:absolute;left:0;top:0;overflow:visible" data-layout-allow-overlap data-layout-allow-overflow>
        ${shop(ABA, 0, "#9aa0b2", [0, 1, 2, 3].map((j) => bread(ABA.x + 90 + j * 115, ABY + 190)).join(""), names[0])}${shop(ABB, 1, "#22d3ee", [0, 1].map((j) => cake(ABB.x + 90 + j * 110, ABY + 190)).join(""), names[1])}
        <g data-crowd opacity="0">${Array.from({ length: nCrowd }, (_, k) => `<circle cx="${700 + (k % 20) * 26}" cy="${196 + Math.floor(k / 20) * 30}" r="10" fill="#5b6383"/>`).join("")}</g>
        <g data-coin opacity="0"><ellipse data-ce cx="960" cy="270" rx="46" ry="46" fill="#ffc857" stroke="#c98a2a" stroke-width="5"/><text data-cx x="960" y="288" text-anchor="middle" font-family="Bebas Neue" font-size="50" fill="#7a4d0a">A</text></g>
        ${walkers}</svg>${pill(0, 300)}${pill(1, 1150)}</div>`;
    },
    setup: (node, e, c) => {
      const $ = (s) => node.querySelector(s),
        $$ = (s) => Array.from(node.querySelectorAll(s));
      const shopsAt = c.T(e.shopsAt, c.tIn + 0.3),
        awnAt = c.T(e.awningAt, shopsAt + 0.7),
        goodsAt = c.T(e.goodsAt, shopsAt + 1),
        flip = c.T(e.flip, c.tIn + 1.2),
        walk = c.T(e.walk, flip + 0.2),
        cmp = c.T(e.cmp, walk + 1.5);
      const shops = $$("[data-shop]"),
        aws = $$("[data-aw]"),
        gds = $$("[data-gd]"),
        crowd = $("[data-crowd]"),
        coin = $("[data-coin]"),
        ce = $("[data-ce]"),
        cx = $("[data-cx]");
      const wk = $$("[data-wk]"),
        pills = $$("[data-pill]"),
        pvs = $$("[data-pv]");
      const rates = e.rates || [12, 13.6];
      const r = c.r;
      const W = wk.map((_, k) => ({ b: k % 10 === 3, d: k * 0.21, s: r() }));
      return (t) => {
        shops.forEach((g, k) => {
          const a = c.tw(
            t,
            shopsAt + k * 0.3,
            shopsAt + 0.6 + k * 0.3,
            c.E.outExpo,
          );
          g.setAttribute("opacity", a.toFixed(3));
          g.setAttribute(
            "transform",
            `translate(0 ${((1 - a) * 40).toFixed(1)})`,
          );
        });
        const bk = c.tw(t, awnAt, awnAt + 0.4),
          gd = c.tw(t, goodsAt, goodsAt + 0.4);
        aws.forEach((g) => g.setAttribute("opacity", bk.toFixed(3)));
        gds.forEach((g) => g.setAttribute("opacity", gd.toFixed(3)));
        crowd.setAttribute(
          "opacity",
          (c.tw(t, c.tIn + 0.1, c.tIn + 0.5) * 0.9).toFixed(3),
        );
        const spin = t > flip - 0.3;
        const cs = spin ? Math.cos((t - flip + 0.3) * 9) : 1;
        ce.setAttribute("rx", (46 * Math.max(0.08, Math.abs(cs))).toFixed(1));
        cx.setAttribute("opacity", Math.abs(cs) > 0.4 ? 1 : 0);
        const face = cs >= 0 ? "A" : "B";
        if (cx.textContent !== face) cx.textContent = face;
        coin.setAttribute(
          "opacity",
          c.tw(t, c.tIn + 0.2, c.tIn + 0.6).toFixed(3),
        );
        wk.forEach((g, k) => {
          const w = W[k],
            s = walk + w.d,
            u = (t - s) / 1.6;
          if (u <= 0) {
            g.setAttribute("opacity", 0);
            return;
          }
          const uu = Math.min(1, u),
            dx = w.b ? ABB.x + ABB.w - 80 : ABA.x + ABA.w - 80,
            dy = ABY + 250;
          const lerp = (a, b, q) => a + (b - a) * q;
          const x =
            uu < 0.3
              ? 960
              : lerp(960, dx + (w.s - 0.5) * 30, c.E.io3((uu - 0.3) / 0.7));
          const y =
            uu < 0.3
              ? lerp(200, 300, uu / 0.3)
              : lerp(300, dy, c.E.io3((uu - 0.3) / 0.7));
          g.setAttribute(
            "opacity",
            (u > 1 ? Math.max(0, 1 - (u - 1) * 4) : 1).toFixed(3),
          );
          g.setAttribute(
            "transform",
            `translate(${x.toFixed(1)} ${(y - Math.abs(Math.sin(t * 10 + k)) * 6).toFixed(1)})`,
          );
        });
        const ct = c.tw(t, cmp - 0.2, cmp + 0.3, c.E.outExpo);
        const kk = c.tw(t, cmp, cmp + 1.4, c.E.out3);
        pills.forEach((pl, k) => {
          pl.style.opacity = ct.toFixed(3);
          pvs[k].textContent = `${(rates[k] * kk).toFixed(1)}%`;
        });
        if (e.win !== false) {
          const done = t > cmp + 1.4;
          pills[1].style.borderColor = done ? "#3ddc84" : "";
          pills[1].style.boxShadow = done
            ? "0 0 30px rgba(61,220,132,0.4)"
            : "none";
        }
      };
    },
  };

  // A white survey card: a question, a sub line and three face buttons; each pick turns a face green.
  X.survey = {
    css: (p) => `
      .${p}-svc { position: relative; height: 330px; border-radius: 28px; background: #f2f3f7; color: #0d1018; box-shadow: 0 30px 80px rgba(0,0,0,0.6); }
      .${p}-svq { position: absolute; left: 0; top: 34px; width: 100%; text-align: center; font-size: 40px; font-weight: 700; white-space: nowrap; }
      .${p}-svs { position: absolute; left: 0; top: 92px; width: 100%; text-align: center; font-size: 24px; color: #565b6a; white-space: nowrap; }
      .${p}-svf { position: absolute; top: 150px; width: 150px; height: 150px; border-radius: 28px; display: flex; align-items: center; justify-content: center; }`,
    markup: (e, p, h) => {
      const W = e.w || 820;
      const face = (m, col) =>
        `<svg width="120" height="120" viewBox="-60 -60 120 120"><circle r="50" fill="none" stroke="${col}" stroke-width="6"/><circle cx="-17" cy="-12" r="6" fill="${col}"/><circle cx="17" cy="-12" r="6" fill="${col}"/>${m === 0 ? `<path d="M-20 22 L20 22" stroke="${col}" stroke-width="6" stroke-linecap="round"/>` : m === 1 ? `<path d="M-20 18 Q0 30 20 18" fill="none" stroke="${col}" stroke-width="6" stroke-linecap="round"/>` : `<path d="M-24 14 Q0 42 24 14" fill="none" stroke="${col}" stroke-width="6" stroke-linecap="round"/>`}</svg>`;
      const faces = [0, 1, 2]
        .map(
          (k) =>
            `<div class="${p}-svf" data-sf="${k}" style="left:${W / 2 - 260 + k * 185}px;background:rgba(13,16,24,0.06)">${face(k, "#565b6a")}</div>`,
        )
        .join("");
      return `<div class="${p}-svc" style="width:${W}px"><div class="${p}-svq">${h.esc(e.question)}</div>${e.sub ? `<div class="${p}-svs mono">${h.esc(e.sub)}</div>` : ""}${faces}</div>`;
    },
    setup: (node, e, c) => {
      const fs = Array.from(node.querySelectorAll("[data-sf]"));
      const picks = (e.picks || [])
        .map((k) => ({ t: c.T(k.at, c.tIn + 1), f: k.face }))
        .sort((a, b) => a.t - b.t);
      const face = (m, col) =>
        `<svg width="120" height="120" viewBox="-60 -60 120 120"><circle r="50" fill="none" stroke="${col}" stroke-width="6"/><circle cx="-17" cy="-12" r="6" fill="${col}"/><circle cx="17" cy="-12" r="6" fill="${col}"/>${m === 0 ? `<path d="M-20 22 L20 22" stroke="${col}" stroke-width="6" stroke-linecap="round"/>` : m === 1 ? `<path d="M-20 18 Q0 30 20 18" fill="none" stroke="${col}" stroke-width="6" stroke-linecap="round"/>` : `<path d="M-24 14 Q0 42 24 14" fill="none" stroke="${col}" stroke-width="6" stroke-linecap="round"/>`}</svg>`;
      let state = -2;
      return (t) => {
        let pick = -1,
          pt = -9;
        picks.forEach((k) => {
          if (t >= k.t) {
            pick = k.f;
            pt = k.t;
          }
        });
        if (pick !== state) {
          state = pick;
          fs.forEach((f, k) => {
            f.innerHTML = face(k, pick === k ? "#06200f" : "#565b6a");
            f.style.background = pick === k ? "#3ddc84" : "rgba(13,16,24,0.06)";
          });
        }
        fs.forEach((f, k) => {
          f.style.transform = `scale(${(1 + (pick === k ? 0.12 * bump(t, pt, 6) : 0)).toFixed(3)})`;
        });
      };
    },
  };

  // Vertical audio bars (a waveform); `match` turns them gold and pops a MATCH badge.
  X.waveform = {
    css: (p) => `
      .${p}-wvc { position: relative; box-sizing: border-box; }
      .${p}-wvk { padding: 14px; border-radius: 14px; background: #141928; border: 2px solid #2c3450; }
      .${p}-wvm { position: absolute; right: -18px; top: -30px; height: 50px; padding: 6px 20px 0; border-radius: 12px; background: #ffc857; color: #2a1d00; font-family: "Bebas Neue", sans-serif; font-size: 44px; line-height: 44px; white-space: nowrap; opacity: 0; box-shadow: 0 0 30px rgba(255,200,87,0.5); }`,
    markup: (e, p, h) => {
      const W = e.w || 340,
        H = e.h || 80,
        n = e.n || 30;
      const rr = seeded(e.seed != null ? e.seed : 900);
      const col = h.color(e.color, "#cfd4e6");
      const bars = Array.from({ length: n }, (_, i) => {
        const bh = H * (0.25 + 0.75 * rr()),
          bw = (W / n) * (0.35 + 0.4 * rr());
        return `<rect data-b="${i}" data-h="${bh.toFixed(1)}" x="${((i * W) / n).toFixed(1)}" y="${((H - bh) / 2).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="1.5" fill="${col}"/>`;
      }).join("");
      return `<div class="${p}-wvc${e.card ? ` ${p}-wvk` : ""}" data-card style="width:${W + (e.card ? 28 : 0) + (e.tail || 0)}px;height:${H + (e.card ? 28 : 0)}px"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="overflow:visible">${bars}</svg>${e.match != null ? `<div class="${p}-wvm" data-mt data-overlay data-layout-allow-overlap${e.tail ? ` style="right:12px;top:calc(50% - 25px)"` : ""}>${h.esc(e.matchText || "MATCH")}</div>` : ""}</div>`;
    },
    setup: (node, e, c) => {
      const bars = Array.from(node.querySelectorAll("[data-b]"));
      const n = bars.length,
        H = e.h || 80;
      const card = node.querySelector("[data-card]"),
        mt = node.querySelector("[data-mt]");
      const at = c.T(e.at, c.tIn + 0.2),
        match = e.match != null ? c.T(e.match, null) : null;
      const from = rgbOf(c.color(e.color, "#cfd4e6")),
        gold = rgbOf("#ffc857");
      return (t) => {
        const m = match != null ? c.tw(t, match, match + 0.3) : 0;
        const fill = rgba(mixRgb(from, gold, m));
        bars.forEach((b, i) => {
          const a = c.tw(
            t,
            at + (i / n) * 0.7,
            at + 0.3 + (i / n) * 0.7,
            c.E.outBack,
          );
          const bh0 = +b.dataset.h;
          const wob = e.live ? 1 + 0.16 * Math.sin(t * 6 + i * 0.9) : 1;
          const bh = Math.max(0.5, bh0 * Math.max(0, a) * wob * (1 + 0.1 * m));
          b.setAttribute("height", bh.toFixed(1));
          b.setAttribute("y", ((H - bh) / 2).toFixed(1));
          b.setAttribute("fill", fill);
        });
        if (e.card && m > 0) {
          card.style.borderColor = rgba(mixRgb([44, 52, 80], gold, m));
          card.style.background = rgba(mixRgb([20, 25, 40], [42, 32, 8], m));
        }
        if (mt) {
          const k = c.tw(t, match, match + 0.3, c.E.outBack);
          mt.style.opacity = Math.min(1, Math.max(0, k) * 2).toFixed(3);
          mt.style.transform = `scale(${(0.6 + 0.4 * Math.min(1.1, Math.max(0, k))).toFixed(3)})`;
        }
      };
    },
  };

  // A green umbrella (SAFE HARBOUR) over the Glimpse building; a rain of copyright notices deflects off it.
  X.umbrella = {
    css: (p) => `.${p}-umw { position: relative; }`,
    markup: (e, p, h) => {
      const sc = e.scale || 1,
        n = e.drops || 22;
      const q = `${p}u${e.__i}`;
      const rain = Array.from(
        { length: n },
        (_, i) =>
          `<g data-rn="${i}" opacity="0"><circle r="13" fill="rgba(255,77,94,0.25)" stroke="#ff4d5e" stroke-width="2"/><path d="M5 -4 A6 6 0 1 0 5 4" fill="none" stroke="#ff8a96" stroke-width="2.5" stroke-linecap="round"/></g>`,
      ).join("");
      const wins = Array.from(
        { length: 12 },
        (_, i) =>
          `<rect x="${258 + (i % 3) * 74}" y="${400 + Math.floor(i / 3) * 48}" width="56" height="30" rx="4" fill="#ffd27a" opacity="${(0.25 + ((i * 37) % 10) / 20).toFixed(2)}"/>`,
      ).join("");
      return `<div class="${p}-umw" style="width:${Math.round(520 * sc)}px;height:${Math.round(660 * sc)}px"><svg width="${Math.round(520 * sc)}" height="${Math.round(660 * sc)}" viewBox="100 0 520 660" style="position:absolute;left:0;top:0;overflow:visible" data-layout-allow-overlap data-layout-allow-overflow><defs><linearGradient id="${q}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2236"/><stop offset="1" stop-color="#0c101c"/></linearGradient></defs>
        <rect x="230" y="300" width="260" height="320" rx="10" fill="url(#${q}g)" stroke="#2f3854" stroke-width="3"/>${wins}
        <text x="360" y="605" text-anchor="middle" font-family="JetBrains Mono" font-size="22" letter-spacing="3" fill="#9aa0b2">${h.esc(e.name || "GLIMPSE")}</text>
        ${rain}
        <g data-umb opacity="0"><path d="M120 220 Q 360 20 600 220 Q 560 196 520 220 Q 480 196 440 220 Q 400 196 360 220 Q 320 196 280 220 Q 240 196 200 220 Q 160 196 120 220 Z" fill="rgba(61,220,132,0.22)" stroke="#3ddc84" stroke-width="5" stroke-linejoin="round" style="filter:drop-shadow(0 0 18px rgba(61,220,132,0.5))"/>
          <path d="M360 40 V 300 Q 360 330 334 330" fill="none" stroke="#3ddc84" stroke-width="6" stroke-linecap="round"/>
          <text x="360" y="176" text-anchor="middle" font-family="Bebas Neue" font-size="46" letter-spacing="3" fill="#c9f7dc">${h.esc(e.label || "SAFE HARBOUR")}</text></g></svg>
        ${window.GLIMPSE ? `<div data-glo style="position:absolute;left:${Math.round(220 * sc)}px;top:${Math.round(312 * sc)}px;transform:scale(${sc});transform-origin:0 0">${window.GLIMPSE.logo(80)}</div>` : ""}</div>`;
    },
    setup: (node, e, c) => {
      const um = node.querySelector("[data-umb]");
      const drops = Array.from(node.querySelectorAll("[data-rn]"));
      const rr = seeded(e.__i + 5);
      const D = drops.map(() => ({
        x: 120 + rr() * 480,
        d: rr(),
        v: 0.9 + rr() * 0.5,
      }));
      const prot = c.T(e.at, c.tIn + 1),
        O0 = c.T(e.rain, c.tIn + 0.3);
      const glo = node.querySelector("[data-glo]");
      const sc0 = e.scale || 1;
      return (t) => {
        if (glo)
          glo.style.transform = `translateY(${(Math.sin(t * 2) * 3 * sc0).toFixed(1)}px) scale(${sc0})`;
        const u = c.tw(t, prot - 0.25, prot + 0.05, c.E.in3);
        um.setAttribute("opacity", u.toFixed(3));
        um.setAttribute(
          "transform",
          `translate(0 ${(-(1 - u) * 160 + 10 * bump(t, prot + 0.05, 7)).toFixed(1)})`,
        );
        drops.forEach((el, i) => {
          const d = D[i];
          const ph = ((((t - O0) * 0.55 * d.v + d.d) % 1) + 1) % 1;
          let y = -40 + ph * 680,
            x = d.x,
            op = t > O0 ? 0.9 : 0;
          if (t > prot && y > 200) {
            const k = (y - 200) / 480;
            y = 200 - Math.sin(k * Math.PI) * 50;
            x = d.x + (d.x < 360 ? -1 : 1) * k * 260;
            op *= 1 - k;
          }
          el.setAttribute("opacity", Math.max(0, op).toFixed(3));
          el.setAttribute(
            "transform",
            `translate(${x.toFixed(1)} ${y.toFixed(1)})`,
          );
        });
      };
    },
  };

  // Confetti: a burst of paper pieces over the whole frame from a point, on a beat.
  X.confetti = {
    absolute: true,
    css: (p) =>
      `.${p}-cfw { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; pointer-events: none; }`,
    markup: (e, p, h) => {
      const n = e.count || 70;
      const cols = (
        e.colors || ["#ff9f43", "#ff5c8a", "#a78bff", "#ffc857", "#3ddc84"]
      ).map((k) => h.color(k));
      const rr = seeded(e.__i + 31);
      let out = "";
      for (let k = 0; k < n; k++) {
        const w = 10 + rr() * 12,
          hh = 6 + rr() * 8;
        out += `<rect data-cf="${k}" data-v="${((rr() - 0.5) * 1500).toFixed(1)},${(-350 - rr() * 450).toFixed(1)},${(rr() * 360).toFixed(0)},${((rr() - 0.5) * 800).toFixed(0)},${(rr() * 0.4).toFixed(3)},${((rr() - 0.5) * 200).toFixed(1)}" x="${(-w / 2).toFixed(1)}" y="${(-hh / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${hh.toFixed(1)}" rx="2" fill="${cols[k % cols.length]}" opacity="0"/>`;
      }
      return `<svg class="${p}-cfw" viewBox="0 0 1920 1080" data-layout-allow-overlap>${out}</svg>`;
    },
    setup: (node, e, c) => {
      const pcs = Array.from(node.querySelectorAll("[data-cf]")).map((el) => {
        const [vx, vy, rot, vr, d, ox] = el.dataset.v.split(",").map(Number);
        return { el, vx, vy, rot, vr, d, ox };
      });
      const at = c.T(e.at, c.tIn + 0.5);
      const cx = e.cx != null ? e.cx : 940,
        cy = e.cy != null ? e.cy : 520;
      return (t) => {
        pcs.forEach((q) => {
          const dt = t - (at + q.d * 0.5);
          if (dt <= 0) {
            q.el.setAttribute("opacity", 0);
            return;
          }
          const x = cx + q.ox + q.vx * dt * 0.6,
            y = cy + q.vy * dt + 700 * dt * dt;
          q.el.setAttribute("opacity", dt < 2.2 ? 1 : 0);
          q.el.setAttribute(
            "transform",
            `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(q.rot + q.vr * dt).toFixed(1)})`,
          );
        });
      };
    },
  };

  // Floating reactions: small chat bubbles (avatar, vote letter, message) that pop in, drift up and fade.
  X["chat-bubbles"] = {
    css: (p) => `
      .${p}-cbw { position: relative; height: 1px; }
      .${p}-cbb { position: absolute; top: 0; height: 46px; padding: 0 14px 0 8px; border-radius: 23px; background: rgba(12,16,28,0.95); border: 1.5px solid rgba(255,255,255,0.16); display: flex; align-items: center; gap: 8px; font-size: 22px; white-space: nowrap; opacity: 0; color: #f2f3f7; }
      .${p}-cbb i { width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-style: normal; font-size: 13px; font-weight: 700; color: #fff; flex: none; }
      .${p}-cbb b { font-family: "Bebas Neue", sans-serif; font-weight: 400; font-size: 28px; padding-top: 3px; }`,
    markup: (e, p, h) => {
      const AV = ["#5b3a9a", "#2b6cb0", "#9a3a5b", "#2f7a6a", "#7a5a2a"];
      const items = e.items
        .map(
          (it, i) =>
            `<div class="${p}-cbb" data-cb="${i}" style="${it.side === "right" ? "right:0" : "left:0"}"><i style="background:${h.color(it.col, AV[i % 5])}">${h.esc(it.ini || "")}</i>${it.vote ? `<b style="color:${h.color(it.color, "#ffe2a0")}">${h.esc(it.vote)}</b>` : ""}${h.esc(it.text)}</div>`,
        )
        .join("");
      return `<div class="${p}-cbw" style="width:${e.w || 600}px" data-layout-allow-overlap>${items}</div>`;
    },
    setup: (node, e, c) => {
      const els = Array.from(node.querySelectorAll("[data-cb]"));
      const rise = e.rise != null ? e.rise : 540,
        dur = e.dur || 2.6;
      const at = e.items.map((it) => c.T(it.at, c.tIn));
      return (t) => {
        els.forEach((el, i) => {
          const pp = c.tw(t, at[i], at[i] + dur, c.E.lin);
          el.style.opacity = (
            t < at[i]
              ? 0
              : Math.min(1, pp * 6) * (1 - c.tw(pp, 0.75, 1, c.E.lin))
          ).toFixed(3);
          el.style.transform = `translateY(${(rise * (1 - pp)).toFixed(1)}px)`;
        });
      };
    },
  };

  // ---------- the assistant: a chat phone ("Hey Glimpse") ----------
  const CHAT_SPARK = `<svg viewBox="0 0 32 32" style="position:absolute;left:12px;top:12px;width:32px;height:32px"><path d="M16 1 C 17.5 10, 22 14.5, 31 16 C 22 17.5, 17.5 22, 16 31 C 14.5 22, 10 17.5, 1 16 C 10 14.5, 14.5 10, 16 1 Z" fill="#fff"/></svg>`;
  X.chat = {
    enter: "rise",
    css: (p) => `
      .${p}-chw { position: relative; width: 440px; height: 740px; }
      .${p}-chp { position: absolute; left: 0; top: 0; width: 440px; height: 740px; box-sizing: border-box; border-radius: 56px; background: linear-gradient(180deg, #0a0c14, #06070c); border: 10px solid #20242f; overflow: hidden; box-shadow: 0 50px 120px rgba(0,0,0,0.65), inset 0 0 0 1px rgba(255,255,255,0.06); color: #f2f3f7; font-family: "DM Sans", sans-serif; transform-origin: 0 0; }
      .${p}-chi { position: absolute; left: 50%; top: 12px; width: 110px; height: 30px; margin-left: -55px; border-radius: 15px; background: #000; z-index: 5; }
      .${p}-chh { position: absolute; left: 0; right: 0; top: 0; height: 140px; padding: 36px 22px 0; box-sizing: border-box; display: flex; align-items: center; gap: 16px; background: linear-gradient(120deg, #ff9f43, #ff5c8a 55%, #a78bff); box-shadow: 0 10px 30px rgba(255,92,138,0.25); }
      .${p}-cho { position: relative; width: 56px; height: 56px; border-radius: 50%; flex: none; display: flex; align-items: center; justify-content: center; background: radial-gradient(circle at 36% 30%, #ffffff, #ffe3ee 28%, #ff7aa2 58%, #6a3df0 100%); box-shadow: 0 0 22px rgba(255,255,255,0.65), inset 0 -4px 10px rgba(60,20,120,0.4); }
      .${p}-chn b { display: block; font-size: 32px; font-weight: 800; color: #170a12; white-space: nowrap; line-height: 1.05; }
      .${p}-chn span { display: block; font-size: 21px; color: rgba(23,10,18,0.78); white-space: nowrap; margin-top: 2px; }
      .${p}-chl { margin-left: auto; width: 14px; height: 14px; border-radius: 50%; background: #3ddc84; box-shadow: 0 0 0 3px rgba(23,10,18,0.35); flex: none; }
      .${p}-chb { position: absolute; left: 0; right: 0; top: 140px; bottom: 96px; padding: 18px 18px 0; display: flex; flex-direction: column; gap: 12px; }
      .${p}-chr { position: relative; display: flex; flex: none; }
      .${p}-chu { max-width: 340px; padding: 12px 20px; border-radius: 24px 24px 6px 24px; background: #0d1018; border: 1.5px solid rgba(255,255,255,0.22); font-size: 26px; line-height: 1.3; transform-origin: 100% 100%; opacity: 0; }
      .${p}-cha { width: 360px; box-sizing: border-box; padding: 12px 20px; border-radius: 24px 24px 24px 6px; border: 2px solid transparent; font-size: 26px; line-height: 1.32; transform-origin: 0 100%; opacity: 0;
        background: linear-gradient(#151a26, #151a26) padding-box, linear-gradient(135deg, rgba(255,159,67,0.75), rgba(255,92,138,0.6), rgba(167,139,255,0.75)) border-box; }
      .${p}-cha[data-tone="good"] { background: linear-gradient(#10201c, #10201c) padding-box, linear-gradient(135deg, rgba(61,220,132,0.95), rgba(34,211,238,0.7)) border-box; }
      .${p}-chd { position: absolute; left: 0; top: 0; width: 112px; height: 58px; box-sizing: border-box; border-radius: 24px 24px 24px 6px; border: 2px solid transparent; display: flex; align-items: center; justify-content: center; gap: 10px; opacity: 0;
        background: linear-gradient(#151a26, #151a26) padding-box, linear-gradient(135deg, rgba(255,159,67,0.6), rgba(255,92,138,0.5), rgba(167,139,255,0.6)) border-box; }
      .${p}-chd i { width: 12px; height: 12px; border-radius: 50%; background: #c9ccd8; display: block; }
      .${p}-chs { display: inline-flex; align-items: center; gap: 8px; margin-top: 10px; padding: 5px 14px; border-radius: 16px; background: rgba(61,220,132,0.14); border: 1.5px solid #3ddc84; color: #9ff0c2; font-family: "JetBrains Mono", monospace; font-size: 17px; letter-spacing: 0.04em; white-space: nowrap; opacity: 0; }
      .${p}-chx { position: absolute; left: 0; bottom: -18px; padding: 4px 22px 0; height: 66px; box-sizing: border-box; border: 5px solid #ff4d5e; border-radius: 14px; color: #ff4d5e; background: rgba(40,6,12,0.92); display: flex; align-items: center; font-family: "Bebas Neue", sans-serif; font-size: 46px; letter-spacing: 0.06em; white-space: nowrap; text-shadow: 0 0 20px rgba(255,77,94,0.5); box-shadow: 0 0 40px rgba(255,77,94,0.45); opacity: 0; z-index: 4; }
      .${p}-chq { position: absolute; left: 16px; right: 16px; bottom: 18px; height: 62px; box-sizing: border-box; border-radius: 31px; background: #121624; border: 1.5px solid #2a3046; display: flex; align-items: center; padding: 0 10px 0 22px; font-size: 24px; white-space: nowrap; overflow: hidden; }
      .${p}-chq em { font-style: normal; color: #6d7386; }
      .${p}-chc { display: inline-block; width: 2px; height: 28px; background: #ff9f43; margin-left: 3px; flex: none; }
      .${p}-chk { margin-left: auto; width: 44px; height: 44px; border-radius: 50%; background: linear-gradient(135deg, #ff9f43, #ff5c8a 55%, #a78bff); display: flex; align-items: center; justify-content: center; flex: none; }`,
    markup: (e, p, h) => {
      const human = e.header === "human";
      const rows = (e.messages || [])
        .map((m, i) => {
          if (m.who === "u")
            return `<div class="${p}-chr" data-cm="${i}" style="justify-content:flex-end"><div class="${p}-chu" data-cb>${h.esc(m.text)}</div></div>`;
          const dots =
            m.dots != null
              ? `<div class="${p}-chd" data-cd><i></i><i></i><i></i></div>`
              : "";
          const src = m.source
            ? `<div><span class="${p}-chs" data-csrc>↗ ${h.esc(m.source.text)}</span></div>`
            : "";
          const stamp = m.stamp
            ? `<div class="${p}-chx" data-cst style="${m.stamp.color ? `border-color:${h.color(m.stamp.color)};color:${h.color(m.stamp.color)};` : ""}${m.stamp.size ? `font-size:${m.stamp.size}px;` : ""}">${h.esc(m.stamp.text)}</div>`
            : "";
          return `<div class="${p}-chr" data-cm="${i}">${dots}<div class="${p}-cha" data-cb${m.tone === "good" ? ' data-tone="good"' : ""}${m.w ? ` style="width:${m.w}px"` : ""}><span data-tx>${h.esc(m.text)}</span>${src}</div>${stamp}</div>`;
        })
        .join("");
      const orb = human
        ? `<div class="${p}-cho" data-corb style="background:radial-gradient(circle at 36% 30%,#fff,#d8f6ff 30%,#22d3ee 70%,#2563eb 100%);color:#0b2a40">${h.icon("person", 30, 2.4)}</div>`
        : `<div class="${p}-cho" data-corb>${CHAT_SPARK}</div>`;
      return `<div class="${p}-chw" style="width:${Math.round(440 * (e.scale || 1))}px;height:${Math.round(740 * (e.scale || 1))}px"><div class="${p}-chp" data-cp style="transform:scale(${e.scale || 1})"><div class="${p}-chi"></div>
        <div class="${p}-chh"${human ? ' style="background:linear-gradient(120deg,#22d3ee,#3b82f6 55%,#a78bff)"' : ""}>${orb}<div class="${p}-chn"><b>${h.esc(e.title || (human ? "Maya · Support" : "Hey Glimpse"))}</b><span>${h.esc(e.sub || (human ? "a real person" : "Glimpse assistant"))}</span></div><div class="${p}-chl"></div></div>
        <div class="${p}-chb">${rows}</div>
        <div class="${p}-chq"><em data-cin>Ask Glimpse anything</em><i class="${p}-chc" data-ccur></i><div class="${p}-chk" data-csnd><svg width="22" height="22" viewBox="0 0 22 22"><path d="M11 18 V4 M5 10 L11 4 L17 10" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></div></div></div></div>`;
    },
    setup: (node, e, c) => {
      const msgs = e.messages || [];
      const rows = Array.from(node.querySelectorAll("[data-cm]"));
      const phone = node.querySelector("[data-cp]"),
        orb = node.querySelector("[data-corb]"),
        inEl = node.querySelector("[data-cin]"),
        cur = node.querySelector("[data-ccur]"),
        snd = node.querySelector("[data-csnd]");
      const pop = (t, t0, k) => (t > t0 ? Math.exp(-(t - t0) * k) : 0);
      let prev = c.tIn + 0.4;
      const info = msgs.map((m, i) => {
        const at = c.T(m.at, prev + 0.9);
        prev = at;
        const row = rows[i];
        const o = {
          m,
          at,
          bub: row.querySelector("[data-cb]"),
          dEl: row.querySelector("[data-cd]"),
          src: row.querySelector("[data-csrc]"),
          st: row.querySelector("[data-cst]"),
          tx: row.querySelector("[data-tx]"),
          type: null,
          dots: null,
          typer: null,
          srcAt: m.source ? c.T(m.source.at, at + 0.8) : 0,
          stAt: m.stamp ? c.T(m.stamp.at, at + 1.5) : 0,
        };
        if (m.who === "u") {
          o.type = m.type != null ? c.T(m.type, null) : null;
          if (o.type != null && o.type > at - 0.3) o.type = at - 0.3;
        } else {
          o.dots = m.dots != null ? c.T(m.dots, null) : null;
          const until = m.until != null ? c.T(m.until, null) : null;
          if (m.typed || until != null) {
            const cps =
              until != null
                ? Math.max(8, m.text.length / Math.max(0.4, until - at - 0.1))
                : m.cps || 30;
            o.typer = window.COMPOSE_TYPER(
              o.tx,
              { typed: { at: at + 0.1, cps, caret: false } },
              c,
            );
          }
        }
        if (o.st) c.shake(o.stAt);
        return o;
      });
      const alertAt = e.alert != null ? c.T(e.alert, null) : null;
      return (t) => {
        let typing = null,
          lastA = -9;
        info.forEach((o) => {
          const a = c.tw(t, o.at, o.at + 0.35, c.E.outBack),
            k = Math.min(1, Math.max(0, a));
          o.bub.style.opacity = Math.min(1, k * 2).toFixed(3);
          o.bub.style.transform = `translateY(${((1 - k) * 18).toFixed(1)}px) scale(${(0.85 + 0.15 * k).toFixed(3)})`;
          if (o.type != null && t >= o.type && t < o.at) typing = o;
          if (o.m.who !== "u" && t >= o.at) lastA = o.at;
          if (o.dEl) {
            const on =
              c.tw(t, o.dots, o.dots + 0.2) *
              (1 - c.tw(t, o.at - 0.05, o.at + 0.1));
            o.dEl.style.opacity = on.toFixed(3);
            Array.from(o.dEl.children).forEach((d, j) => {
              const b = Math.max(0, Math.sin(t * 9 - j * 0.9));
              d.style.transform = `translateY(${(-7 * b).toFixed(1)}px)`;
              d.style.opacity = (0.45 + 0.55 * b).toFixed(2);
            });
          }
          if (o.typer) o.typer(t);
          if (o.src)
            o.src.style.opacity = c
              .tw(t, o.srcAt, o.srcAt + 0.3, c.E.outBack)
              .toFixed(3);
          if (o.st) {
            const sp = c.tw(t, o.stAt - 0.14, o.stAt + 0.04, c.E.in3);
            o.st.style.opacity = sp.toFixed(3);
            o.st.style.transform = `translate(-8px, 0) rotate(-6deg) scale(${(t < o.stAt + 0.04 ? 2.4 - 1.4 * sp : 1 + 0.04 * pop(t, o.stAt + 0.04, 6)).toFixed(3)})`;
            o.bub.style.color = t > o.stAt ? "#9aa0b2" : "#f2f3f7";
            if (o.m.stamp.strike && o.tx) {
              const sk = t > o.stAt;
              o.tx.style.textDecoration = sk ? "line-through" : "none";
              o.tx.style.textDecorationColor = "#ff4d5e";
              o.tx.style.textDecorationThickness = "3px";
            }
          }
        });
        const full = typing ? typing.m.text : "";
        const n = typing
          ? Math.min(
              full.length,
              Math.floor(
                ((t - typing.type) * full.length) /
                  Math.max(0.3, typing.at - typing.type - 0.1),
              ),
            )
          : 0;
        const s = typing
          ? full.slice(0, Math.max(0, n))
          : "Ask Glimpse anything";
        if (inEl.textContent !== s) inEl.textContent = s;
        inEl.style.color = typing ? "#f2f3f7" : "#6d7386";
        cur.style.opacity = Math.floor(t * 2.4) % 2 ? "0" : "1";
        let sp = 0;
        info.forEach((o) => {
          if (o.m.who === "u") sp += pop(t, o.at, 10);
        });
        snd.style.transform = `scale(${(1 - 0.18 * Math.min(1, sp) + (typing ? 0.08 : 0)).toFixed(3)})`;
        orb.style.transform = `scale(${(1 + 0.1 * Math.sin(t * 3) + 0.35 * pop(t, lastA, 4)).toFixed(3)}) rotate(${((t * 40) % 360).toFixed(0)}deg)`;
        if (alertAt != null && t > alertAt)
          phone.style.borderColor = `rgba(255,77,94,${(0.5 + 0.35 * Math.sin(t * 5)).toFixed(2)})`;
        else phone.style.borderColor = "#20242f";
      };
    },
  };

  // ---------- predict the next word: a sentence builds one word at a time from three candidates ----------
  X.predict = {
    css: (p) => `
      .${p}-prw { position: relative; box-sizing: border-box; padding: 26px 34px; border-radius: 28px; background: linear-gradient(180deg, rgba(20,26,44,0.97), rgba(10,13,24,0.97)); border: 2px solid rgba(34,211,238,0.45); box-shadow: 0 40px 90px rgba(0,0,0,0.55), 0 0 50px rgba(34,211,238,0.15); }
      .${p}-prk { font-family: "JetBrains Mono", monospace; font-size: 20px; letter-spacing: 0.16em; color: #9beeff; white-space: nowrap; }
      .${p}-prs { margin-top: 18px; font-family: "DM Sans", sans-serif; font-weight: 700; font-size: 54px; line-height: 1.1; color: #f2f3f7; white-space: nowrap; height: 66px; }
      .${p}-prs i { font-style: normal; color: #7ee2a8; }
      .${p}-prs u { display: inline-block; width: 4px; height: 52px; background: #22d3ee; vertical-align: -8px; margin-left: 6px; }
      .${p}-prt { position: relative; margin-top: 18px; }
      .${p}-prg { position: absolute; left: 0; right: 0; top: 0; opacity: 0; }
      .${p}-pro { height: 64px; margin-bottom: 14px; box-sizing: border-box; padding: 0 20px; border-radius: 16px; border: 2px solid rgba(255,255,255,0.14); background: rgba(255,255,255,0.04); display: flex; align-items: center; gap: 18px; }
      .${p}-pro b { width: 190px; flex: none; font-family: "JetBrains Mono", monospace; font-weight: 700; font-size: 32px; color: #f2f3f7; white-space: nowrap; }
      .${p}-pro s { position: relative; flex: 1; height: 16px; border-radius: 8px; background: rgba(255,255,255,0.1); text-decoration: none; overflow: hidden; }
      .${p}-pro s span { position: absolute; left: 0; top: 0; bottom: 0; width: 0; border-radius: 8px; background: #22d3ee; }
      .${p}-pro em { width: 90px; flex: none; text-align: right; font-style: normal; font-family: "Bebas Neue", sans-serif; font-size: 40px; padding-top: 4px; color: #9beeff; }`,
    markup: (e, p, h) => {
      const W = e.w || 760,
        steps = e.steps || [];
      const words = steps
        .map(
          (s, k) =>
            ` <i data-pw="${k}" style="opacity:0">${h.esc(s.options[s.pick || 0][0])}</i>`,
        )
        .join("");
      const stacks = steps
        .map(
          (s, k) =>
            `<div class="${p}-prg" data-pg="${k}">${s.options
              .map(
                (o, j) =>
                  `<div class="${p}-pro" data-po="${k}-${j}"><b>${h.esc(o[0])}</b><s><span data-pb></span></s><em>${Math.round(o[1] * 100)}%</em></div>`,
              )
              .join("")}</div>`,
        )
        .join("");
      return `<div class="${p}-prw" style="width:${W}px"><div class="${p}-prk">PREDICT THE NEXT WORD</div>
        <div class="${p}-prs">${h.esc(e.base || "")}${words}<u data-pcur></u></div>
        <div class="${p}-prt" style="height:${(steps[0] ? steps[0].options.length : 3) * 78}px">${stacks}</div></div>`;
    },
    setup: (node, e, c) => {
      const steps = e.steps || [];
      let prev = c.tIn + 0.5;
      const at = steps.map((s) => {
        prev = c.T(s.at, prev + 2.2);
        return prev;
      });
      const pickT = steps.map((s, k) =>
        s.pickAt != null ? c.T(s.pickAt, null) : at[k] + 1.1,
      );
      const stacks = steps.map((_, k) =>
        node.querySelector(`[data-pg="${k}"]`),
      );
      const ws = steps.map((_, k) => node.querySelector(`[data-pw="${k}"]`));
      const cur = node.querySelector("[data-pcur]");
      return (t) => {
        steps.forEach((s, k) => {
          const on =
            c.tw(t, at[k], at[k] + 0.3) *
            (1 - c.tw(t, pickT[k] + 0.7, pickT[k] + 1.0));
          stacks[k].style.opacity = on.toFixed(3);
          const pk = s.pick || 0;
          s.options.forEach((o, j) => {
            const row = stacks[k].querySelector(`[data-po="${k}-${j}"]`);
            const bar = row.querySelector("[data-pb]");
            const w = c.tw(
              t,
              at[k] + 0.2 + j * 0.12,
              at[k] + 0.8 + j * 0.12,
              c.E.out3,
            );
            bar.style.width = `${(o[1] * 100 * w).toFixed(1)}%`;
            const chosen = t >= pickT[k],
              win = j === pk;
            row.style.borderColor =
              chosen && win ? "#3ddc84" : "rgba(255,255,255,0.14)";
            row.style.background =
              chosen && win
                ? "rgba(61,220,132,0.12)"
                : "rgba(255,255,255,0.04)";
            row.style.opacity = chosen && !win ? "0.4" : "1";
            bar.style.background = chosen && win ? "#3ddc84" : "#22d3ee";
          });
          const a = c.tw(t, pickT[k], pickT[k] + 0.3, c.E.outBack);
          ws[k].style.opacity = Math.min(1, Math.max(0, a) * 2).toFixed(3);
        });
        cur.style.opacity = Math.floor(t * 2.4) % 2 ? "0.2" : "1";
      };
    },
  };

  // ---------- tokens: a word that splits into little tiles ----------
  X.tokens = {
    css: (p) => `
      .${p}-tqw { display: flex; align-items: flex-start; }
      .${p}-tqc { position: relative; flex: none; }
      .${p}-tqx { position: absolute; left: 0; right: 0; top: 0; text-align: center; font-family: "DM Sans", sans-serif; font-weight: 700; line-height: 1; white-space: nowrap; color: #f2f3f7; }
      .${p}-tqr { position: absolute; left: 0; right: 0; top: 0; display: flex; justify-content: center; gap: 8px; }
      .${p}-tqp { display: flex; align-items: center; justify-content: center; font-family: "JetBrains Mono", monospace; font-weight: 700; white-space: nowrap; border-radius: 14px; background: rgba(8,40,50,0.95); border: 2.5px solid #22d3ee; color: #bff4ff; box-shadow: 0 0 18px rgba(34,211,238,0.3); opacity: 0; }
      .${p}-tql { position: absolute; left: 0; right: 0; text-align: center; font-family: "JetBrains Mono", monospace; font-size: 20px; letter-spacing: 0.14em; color: #9beeff; white-space: nowrap; opacity: 0; }`,
    markup: (e, p, h) => {
      const S = e.size || 84,
        gap = e.gap != null ? e.gap : 90;
      const cols = (e.words || [])
        .map((w, i) => {
          const tw = w.pieces.reduce(
            (a, s) => a + s.length * S * 0.36 + S * 0.5 + 8,
            -8,
          );
          const ww = w.text.length * S * 0.56;
          const W = Math.round(Math.max(tw, ww));
          const tiles = w.pieces
            .map(
              (s) =>
                `<div class="${p}-tqp" data-tp style="height:${Math.round(S * 0.9)}px;padding:0 ${Math.round(S * 0.25)}px;font-size:${Math.round(S * 0.6)}px">${h.esc(s)}</div>`,
            )
            .join("");
          return `<div class="${p}-tqc" data-tc="${i}" style="width:${W}px;height:${Math.round(S * 1.45)}px;margin-right:${i < e.words.length - 1 ? gap : 0}px"><div class="${p}-tqx" data-tx style="font-size:${S}px">${h.esc(w.text)}</div><div class="${p}-tqr">${tiles}</div><div class="${p}-tql" data-tl style="top:${Math.round(S * 1.1)}px">${w.pieces.length} TOKEN${w.pieces.length > 1 ? "S" : ""}</div></div>`;
        })
        .join("");
      return `<div class="${p}-tqw">${cols}</div>`;
    },
    setup: (node, e, c) => {
      const cols = Array.from(node.querySelectorAll("[data-tc]"));
      const words = e.words || [];
      const sp = words.map((w, i) => ({
        at: c.T(w.at, c.tIn + 0.2 + i * 0.3),
        split: c.T(w.split, c.tIn + 1.4 + i * 0.5),
      }));
      return (t) => {
        cols.forEach((col, i) => {
          const s = sp[i],
            wx = col.querySelector("[data-tx]"),
            lab = col.querySelector("[data-tl]");
          const a = c.tw(t, s.at, s.at + 0.35, c.E.out3),
            u = c.tw(t, s.split, s.split + 0.25);
          wx.style.opacity = (a * (1 - u)).toFixed(3);
          wx.style.transform = `translateY(${((1 - a) * 14).toFixed(1)}px) scale(${(1 + 0.05 * Math.sin(Math.PI * Math.min(1, u * 1.2))).toFixed(3)})`;
          Array.from(col.querySelectorAll("[data-tp]")).forEach((tile, j) => {
            const q = c.tw(
              t,
              s.split + 0.05 + j * 0.14,
              s.split + 0.4 + j * 0.14,
              c.E.outBack,
            );
            tile.style.opacity = Math.min(1, Math.max(0, q) * 2).toFixed(3);
            tile.style.transform = `scale(${(0.5 + 0.5 * Math.max(0, q)).toFixed(3)})`;
          });
          lab.style.opacity = c.tw(t, s.split + 0.5, s.split + 0.9).toFixed(3);
        });
      };
    },
  };

  // ---------- the exam sheet: questions with agreed answers and pass/fail marks ----------
  X.exam = {
    css: (p) => `
      .${p}-exw { box-sizing: border-box; border-radius: 26px; background: linear-gradient(180deg, rgba(20,26,44,0.97), rgba(10,13,24,0.97)); border: 2px solid rgba(255,200,87,0.4); box-shadow: 0 40px 90px rgba(0,0,0,0.55); padding: 26px 34px 28px; }
      .${p}-exh { display: flex; align-items: center; gap: 16px; height: 48px; }
      .${p}-exh b { font-family: "JetBrains Mono", monospace; font-weight: 400; font-size: 22px; letter-spacing: 0.16em; color: #ffe2a0; white-space: nowrap; }
      .${p}-exh span { margin-left: auto; padding: 4px 16px; border-radius: 16px; background: rgba(34,211,238,0.15); border: 1.5px solid #22d3ee; font-family: "JetBrains Mono", monospace; font-size: 20px; color: #bff4ff; }
      .${p}-exr { position: relative; display: flex; align-items: center; gap: 18px; height: 84px; border-top: 1px solid rgba(255,255,255,0.1); opacity: 0; }
      .${p}-exq { flex: 1; min-width: 0; }
      .${p}-exq b { display: block; font-family: "DM Sans", sans-serif; font-weight: 700; font-size: 25px; color: #f2f3f7; white-space: nowrap; }
      .${p}-exq i { display: block; margin-top: 4px; font-style: normal; font-family: "JetBrains Mono", monospace; font-size: 18px; color: #8a90a2; white-space: nowrap; }
      .${p}-exm { width: 46px; height: 46px; flex: none; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 28px; font-weight: 800; opacity: 0; }
      .${p}-exs { margin-top: 14px; height: 64px; border-radius: 16px; display: flex; align-items: center; justify-content: center; font-family: "Bebas Neue", sans-serif; font-size: 44px; letter-spacing: 0.06em; padding-top: 4px; opacity: 0; }`,
    markup: (e, p, h) => {
      const rows = (e.rows || [])
        .map(
          (r, i) =>
            `<div class="${p}-exr" data-er="${i}"><div class="${p}-exq"><b>${h.esc(r.q)}</b><i>→ ${h.esc(r.a)}</i></div><div class="${p}-exm" data-em></div></div>`,
        )
        .join("");
      const sc = e.score
        ? `<div class="${p}-exs" data-es style="background:${h.color(e.score.color, "#3ddc84")}22;border:2px solid ${h.color(e.score.color, "#3ddc84")};color:${h.color(e.score.color, "#3ddc84")}">${h.esc(e.score.text)}</div>`
        : "";
      return `<div class="${p}-exw" style="width:${e.w || 760}px"><div class="${p}-exh"><b>${h.esc(e.title || "EVAL · 500 QUESTIONS")}</b>${e.version ? `<span>${h.esc(e.version)}</span>` : ""}</div>${rows}${sc}</div>`;
    },
    setup: (node, e, c) => {
      const rows = e.rows || [];
      const els = Array.from(node.querySelectorAll("[data-er]"));
      const at = rows.map((r, i) => c.T(r.at, c.tIn + 0.5 + i * 0.9));
      const sc = node.querySelector("[data-es]"),
        scAt = e.score ? c.T(e.score.at, c.tIn + 0.5 + rows.length) : 0;
      return (t) => {
        els.forEach((el, i) => {
          el.style.opacity = c.tw(t, at[i] - 0.3, at[i], c.E.out3).toFixed(3);
          const m = el.querySelector("[data-em]"),
            ok = rows[i].result !== "fail",
            k = c.tw(t, at[i], at[i] + 0.3, c.E.outBack);
          m.textContent = ok ? "✓" : "✗";
          m.style.color = ok ? "#3ddc84" : "#ff4d5e";
          m.style.background = ok
            ? "rgba(61,220,132,0.16)"
            : "rgba(255,77,94,0.2)";
          m.style.border = `2px solid ${ok ? "#3ddc84" : "#ff4d5e"}`;
          m.style.opacity = Math.min(1, Math.max(0, k) * 2).toFixed(3);
          m.style.transform = `scale(${(0.4 + 0.6 * Math.max(0, k)).toFixed(3)})`;
        });
        if (sc) {
          const k = c.tw(t, scAt, scAt + 0.4, c.E.outBack);
          sc.style.opacity = Math.min(1, Math.max(0, k) * 2).toFixed(3);
          sc.style.transform = `scale(${(0.85 + 0.15 * Math.max(0, k)).toFixed(3)})`;
        }
      };
    },
  };

  // ---------- the taxi meter: a fare in amber digits that runs up as tokens flow ----------
  X.taxi = {
    css: (p) => `
      .${p}-txw { position: relative; box-sizing: border-box; padding: 34px 28px 18px; border-radius: 22px; background: linear-gradient(180deg, #1b1408, #0e0a04); border: 2px solid rgba(255,200,87,0.45); box-shadow: 0 40px 90px rgba(0,0,0,0.55), 0 0 40px rgba(255,200,87,0.12); }
      .${p}-txt { position: absolute; left: 50%; top: -30px; transform: translateX(-50%); padding: 5px 28px 0; height: 32px; border-radius: 12px 12px 0 0; background: #ffc857; color: #3a2600; font-family: "JetBrains Mono", monospace; font-weight: 700; font-size: 20px; letter-spacing: 0.24em; line-height: 28px; }
      .${p}-txv { padding: 8px 20px 4px; border-radius: 12px; background: #0a0702; text-align: right; font-family: "JetBrains Mono", monospace; font-weight: 700; line-height: 1.1; white-space: nowrap; color: #ffc857; text-shadow: 0 0 22px rgba(255,200,87,0.55); }
      .${p}-txf { display: flex; justify-content: space-between; margin-top: 12px; font-family: "JetBrains Mono", monospace; font-size: 17px; letter-spacing: 0.1em; color: #c9a860; white-space: nowrap; }`,
    markup: (e, p, h) => {
      const W = e.w || 520;
      return `<div class="${p}-txw" style="width:${W}px"><div class="${p}-txt">${h.esc(e.title || "FARE")}</div><div class="${p}-txv" data-txv style="font-size:${Math.round(W * 0.16)}px">${h.esc(e.prefix || "$")}0</div>
        <div class="${p}-txf"><span>● ${h.esc(e.label || "PER DAY")}</span>${e.tokens ? `<span data-txk>TOKENS 0</span>` : ""}</div></div>`;
    },
    setup: (node, e, c) => {
      const v = node.querySelector("[data-txv]"),
        k = node.querySelector("[data-txk]");
      const from = e.from || 0,
        peak = e.value,
        up0 = c.tIn + 0.4,
        up1 = e.until != null ? c.T(e.until, up0 + 2) : up0 + 2;
      const steps = (e.steps || []).map((s2) => ({
        at: c.T(s2.at, null),
        value: s2.value,
        dur: s2.dur || 1.2,
      }));
      const dec = e.decimals || 0;
      const fmt = (n) =>
        n.toLocaleString("en-US", {
          minimumFractionDigits: dec,
          maximumFractionDigits: dec,
        });
      return (t) => {
        const up = c.tw(t, up0, up1, c.E.out3);
        let val = from + (peak - from) * up;
        steps.forEach((s2) => {
          const a = c.tw(t, s2.at, s2.at + s2.dur, c.E.io3);
          if (a > 0) val = val + (s2.value - val) * a;
        });
        const txt = (e.prefix || "$") + fmt(val);
        if (v.textContent !== txt) v.textContent = txt;
        const falling = val < peak * 0.97 && up >= 1;
        v.style.color = falling ? "#3ddc84" : "#ffc857";
        v.style.textShadow = `0 0 22px ${falling ? "rgba(61,220,132,0.55)" : "rgba(255,200,87,0.55)"}`;
        if (k) {
          const tk = Math.round(e.tokens * up);
          const s3 = "TOKENS " + tk.toLocaleString("en-US");
          if (k.textContent !== s3) k.textContent = s3;
        }
      };
    },
  };

  // ---------- the fake video: a deepfake reel on a 360 x 640 phone card that glitches, cracks and gets stopped ----------
  const FV_FMT = (n) =>
    n >= 1e6
      ? (n / 1e6).toFixed(1) + "M"
      : n >= 1e3
        ? Math.round(n / 1e3) + "K"
        : String(Math.round(n));
  X["fake-video"] = {
    enter: "rise",
    css: (p) => `
      .${p}-fvk { position: relative; width: 360px; height: 640px; box-sizing: border-box; border-radius: 36px; background: #070910; border: 10px solid #20242f; overflow: hidden; box-shadow: 0 50px 110px rgba(0,0,0,0.65), inset 0 0 0 1px rgba(255,255,255,0.06); color: #f2f3f7; font-family: "DM Sans", sans-serif; transform-origin: 0 0; }
      .${p}-fvs { position: absolute; left: 0; top: 0; width: 340px; height: 620px; }
      .${p}-fvw { position: absolute; left: 14px; top: 18px; display: flex; align-items: center; gap: 8px; font-size: 22px; font-weight: 700; color: #fff; white-space: nowrap; text-shadow: 0 2px 6px rgba(0,0,0,0.6); }
      .${p}-fvw b { width: 24px; height: 24px; border-radius: 50%; background: #4f8cff; display: flex; align-items: center; justify-content: center; font-size: 14px; }
      .${p}-fvf { position: absolute; left: 14px; top: 52px; font-family: "JetBrains Mono", monospace; font-size: 20px; color: #c9ccd8; white-space: nowrap; text-shadow: 0 2px 6px rgba(0,0,0,0.6); }
      .${p}-fvr { position: absolute; right: 8px; top: 226px; width: 64px; display: flex; flex-direction: column; align-items: center; gap: 2px; font-size: 22px; font-weight: 700; text-shadow: 0 2px 6px rgba(0,0,0,0.7); }
      .${p}-fvr span { margin-bottom: 10px; }
      .${p}-fvc { position: absolute; left: 14px; top: 504px; width: 262px; height: 76px; border-radius: 12px; background: rgba(0,0,0,0.62); padding: 10px 12px; font-size: 22px; line-height: 1.3; color: #fff; white-space: nowrap; box-sizing: border-box; }
      .${p}-fvc b { font-weight: 400; color: #ffd6da; }
      .${p}-fvp { position: absolute; left: 14px; right: 14px; top: 596px; height: 5px; border-radius: 3px; background: rgba(255,255,255,0.18); overflow: hidden; }
      .${p}-fvp i { position: absolute; left: 0; top: 0; bottom: 0; width: 100%; background: #fff; transform-origin: 0 50%; display: block; }
      .${p}-fvg { position: absolute; left: -20px; top: 0; width: 380px; height: 26px; opacity: 0; mix-blend-mode: screen; background: linear-gradient(90deg, rgba(255,77,94,0), rgba(255,77,94,0.55) 20%, rgba(34,211,238,0.5) 60%, rgba(255,255,255,0.15) 80%, rgba(34,211,238,0)); }
      .${p}-fvx { position: absolute; left: 0; top: 0; width: 340px; height: 620px; pointer-events: none; }
      .${p}-fvd { position: absolute; left: 0; top: 0; width: 340px; height: 620px; background: rgba(6,7,12,0.85); opacity: 0; }`,
    markup: (e, p, h) => {
      const S = e.scale || 1,
        q = `${p}fv${e.__i}`;
      const rf = window.KIT.rng(1515);
      const heart = `<svg width="32" height="30" viewBox="0 0 30 28"><path d="M15 26 C 4 18, 1 12, 1 8 A7 7 0 0 1 15 5 A7 7 0 0 1 29 8 C 29 12, 26 18, 15 26 Z" fill="#ff5c8a"/></svg>`;
      const cap = e.caption
        ? h.esc(e.caption).replace(/\n/g, "<br>")
        : "I’m quitting Glimpse.<br><b>It sells your data.</b>";
      const logo = window.GLIMPSE ? window.GLIMPSE.logo(26) : "";
      return `<div style="position:relative;width:${Math.round(360 * S)}px;height:${Math.round(640 * S)}px"><div class="${p}-fvk" data-fv style="transform:scale(${S})">
        <svg class="${p}-fvs" viewBox="0 0 324 664" preserveAspectRatio="xMidYMid slice">
          <defs><linearGradient id="${q}bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a1036"/><stop offset="0.6" stop-color="#0b0a1e"/><stop offset="1" stop-color="#050510"/></linearGradient>
            <linearGradient id="${q}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a78bff"/><stop offset="0.5" stop-color="#5b4bd0"/><stop offset="1" stop-color="#22306e"/></linearGradient>
            <radialGradient id="${q}sp" cx="0.5" cy="0.15" r="0.7"><stop offset="0" stop-color="rgba(200,180,255,0.5)"/><stop offset="1" stop-color="rgba(200,180,255,0)"/></radialGradient>
            <g id="${q}fig"><path d="M162 300 C 120 300, 96 268, 98 226 C 100 178, 128 150, 162 150 C 196 150, 224 178, 226 226 C 228 268, 204 300, 162 300 Z"/><path d="M162 318 C 92 318, 40 360, 30 450 L 18 664 L 306 664 L 294 450 C 284 360, 232 318, 162 318 Z"/><rect x="150" y="296" width="24" height="30"/></g></defs>
          <rect width="324" height="664" fill="url(#${q}bg)"/><path data-fbeam d="M120 0 L204 0 L300 664 L24 664 Z" fill="url(#${q}sp)"/>
          ${Array.from({ length: 14 }, () => `<circle cx="${(20 + rf() * 284).toFixed(0)}" cy="${(90 + rf() * 220).toFixed(0)}" r="${(3 + rf() * 7).toFixed(1)}" fill="rgba(255,200,87,${(0.08 + rf() * 0.15).toFixed(2)})"/>`).join("")}
          <use href="#${q}fig" data-fgr fill="#ff2a40" opacity="0" style="mix-blend-mode:screen"/>
          <use href="#${q}fig" data-fgc fill="#22d3ee" opacity="0" style="mix-blend-mode:screen"/>
          <g data-fmain><use href="#${q}fig" fill="url(#${q}g)"/><path d="M100 220 C 104 176, 130 154, 162 152" fill="none" stroke="rgba(255,255,255,0.5)" stroke-width="3"/>
            <rect x="157" y="330" width="10" height="90" rx="5" fill="#0b0a1e"/><ellipse cx="162" cy="326" rx="16" ry="20" fill="#2a2450" stroke="rgba(255,255,255,0.4)" stroke-width="2"/></g>
          <g>${Array.from({ length: 18 }, (_, i) => `<rect data-fwv x="${30 + i * 12}" y="472" width="6" height="10" rx="3" fill="rgba(255,255,255,0.55)"/>`).join("")}</g>
        </svg>
        ${[0, 1, 2].map(() => `<div class="${p}-fvg" data-fgl></div>`).join("")}
        <div class="${p}-fvw">${logo}${h.esc(e.handle || "@nova.sings")}<b>✓</b></div>
        <div class="${p}-fvf">${h.esc(e.followers || "48M followers")}</div>
        <div class="${p}-fvr">${heart}<span>1.2M</span>
          <svg width="32" height="32" viewBox="0 0 24 24"><path d="M4 4h16v12H9l-5 4z" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/></svg><span>8.6K</span>
          <svg width="32" height="32" viewBox="0 0 24 24"><path d="M14 4 L21 11 L14 18 V14 C8 14 5 16 3 20 C3.5 13 7 9 14 8 Z" fill="#fff"/></svg><span data-fsh>0</span></div>
        <div class="${p}-fvc">${cap}</div>
        <div class="${p}-fvp"><i data-fpg></i></div>
        <svg class="${p}-fvx" viewBox="0 0 340 620"><path data-fck d="M-4 150 L 62 176 L 96 160 L 150 214 L 188 204 L 230 262 L 262 250 L 300 318 L 344 330" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round" stroke-dasharray="460" stroke-dashoffset="460" style="filter:drop-shadow(0 0 4px rgba(255,255,255,0.9))"/>
          <path data-fck2 d="M150 214 L 140 268 L 158 300" fill="none" stroke="rgba(255,255,255,0.7)" stroke-width="1.5" stroke-dasharray="100" stroke-dashoffset="100"/></svg>
        <div class="${p}-fvd" data-fdim></div></div></div>`;
    },
    setup: (node, e, c) => {
      const $ = (s) => node.querySelector(s),
        $$ = (s) => Array.from(node.querySelectorAll(s));
      const card = $("[data-fv]"),
        sh = $("[data-fsh]"),
        gr = $("[data-fgr]"),
        gc = $("[data-fgc]"),
        main = $("[data-fmain]"),
        beam = $("[data-fbeam]"),
        gls = $$("[data-fgl]"),
        wvs = $$("[data-fwv]"),
        ck = $("[data-fck]"),
        ck2 = $("[data-fck2]"),
        pg = $("[data-fpg]"),
        dim = $("[data-fdim]");
      const fixed = typeof e.shares === "number";
      const sv = fixed ? { to: e.shares } : e.shares || { to: 0 };
      const sA = sv.at != null ? c.T(sv.at, c.tIn + 0.7) : c.tIn + 0.7,
        sB = sv.until != null ? c.T(sv.until, sA + 2) : sA + 2;
      const gk = (e.glitch || []).map((k) => ({
        at: c.T(k.at, 0),
        to: k.to != null ? k.to : 0.3,
        dur: k.dur || 0.25,
        burst: k.burst || 0,
      }));
      const crack = e.crack ? c.T(e.crack.at, 0) : null,
        crackDur = (e.crack && e.crack.dur) || 0.5;
      const still = e.still != null ? c.T(e.still, null) : null,
        alarm = e.alarm != null ? c.T(e.alarm, null) : null,
        dimAt = e.dim != null ? c.T(e.dim, null) : null;
      return (t) => {
        const s = fixed ? sv.to : sv.to * c.tw(t, sA, sB, c.E.out3);
        const txt = FV_FMT(s);
        if (sh.textContent !== txt) sh.textContent = txt;
        let g = 0,
          burst = 0;
        gk.forEach((k) => {
          g += (k.to - g) * c.tw(t, k.at, k.at + k.dur);
          if (k.burst && t > k.at)
            burst = Math.max(burst, k.burst * Math.exp(-(t - k.at) * 1.6));
        });
        g = Math.min(1, g + burst);
        const tk = still != null ? 1 - c.tw(t, still, still + 0.4) : 1;
        const cr =
          crack != null ? c.tw(t, crack, crack + crackDur, c.E.out3) : 0;
        const fr = Math.floor(t * 24),
          rg = c.K.rng(fr * 7 + 11),
          j = (rg() - 0.5) * 2,
          dx = (6 + 8 * Math.abs(j)) * g;
        gr.setAttribute("opacity", (0.8 * g).toFixed(3));
        gr.setAttribute("transform", `translate(${(-dx).toFixed(1)} 0)`);
        gc.setAttribute("opacity", (0.8 * g).toFixed(3));
        gc.setAttribute(
          "transform",
          `translate(${dx.toFixed(1)} ${(j * 2 * g).toFixed(1)})`,
        );
        main.setAttribute(
          "transform",
          `translate(${(j * 3 * g).toFixed(1)} ${(Math.sin(t * 2.2) * 2).toFixed(1)})`,
        );
        beam.setAttribute(
          "opacity",
          (0.75 + 0.25 * Math.sin(t * 2.2)).toFixed(3),
        );
        gls.forEach((el) => {
          const on = g > 0.02 && rg() > 0.35;
          el.style.opacity = on ? (g * (0.6 + 0.4 * rg())).toFixed(3) : 0;
          el.style.transform = `translate(${((rg() - 0.5) * 40 * g).toFixed(1)}px, ${(60 + rg() * 520).toFixed(0)}px) scaleY(${(0.4 + rg() * 1.2).toFixed(2)})`;
        });
        wvs.forEach((w, i) => {
          const hh =
            8 +
            tk *
              (14 +
                30 *
                  Math.abs(Math.sin(t * 9 + i * 1.7) * Math.cos(t * 5.3 + i)));
          w.setAttribute("height", hh.toFixed(1));
          w.setAttribute("y", (477 - hh / 2).toFixed(1));
        });
        ck.setAttribute("stroke-dashoffset", (460 * (1 - cr)).toFixed(1));
        ck2.setAttribute(
          "stroke-dashoffset",
          (100 * (1 - Math.min(1, Math.max(0, (cr - 0.4) / 0.6)))).toFixed(1),
        );
        pg.style.transform = `scaleX(${((t * 0.06) % 1).toFixed(3)})`;
        const al = alarm != null ? c.tw(t, alarm, alarm + 0.3) : 0;
        card.style.borderColor =
          alarm != null && t > alarm
            ? `rgba(255,77,94,${(0.6 + 0.3 * Math.sin(t * 5)).toFixed(2)})`
            : "#20242f";
        card.style.boxShadow = `0 50px 110px rgba(0,0,0,0.65), 0 0 ${(60 * al).toFixed(0)}px rgba(255,77,94,0.45)`;
        dim.style.opacity =
          dimAt != null ? (0.85 * c.tw(t, dimAt, dimAt + 0.4)).toFixed(3) : 0;
      };
    },
  };

  // ---------- the support office at night: five desks, a wall clock at 3 AM, a ticket counter; people give way to AI agents ----------
  X.office = {
    absolute: true,
    css: (p) => `
      .${p}-ofw { position: relative; width: 1920px; height: 650px; }
      .${p}-ofs { position: absolute; left: 0; top: 0; width: 1920px; height: 650px; overflow: visible; }
      .${p}-ofk { position: absolute; left: 180px; top: 170px; width: 1560px; height: 260px; overflow: hidden; background: linear-gradient(180deg, #070a1c, #121a40); }
      .${p}-ofk svg { position: absolute; left: -180px; top: -260px; }`,
    markup: (e, p, h) => {
      const q = `${p}of${e.__i}`;
      const DX = [360, 660, 960, 1260, 1560];
      const BC = ["#22d3ee", "#ffc857", "#3ddc84"];
      const bot = (i) =>
        window.KIT ? window.KIT.bot({ c: BC[i], s: 92, mood: "focus" }) : "";
      const mon = (
        cx,
        k,
      ) => `<g><rect x="${cx - 120}" y="612" width="104" height="72" rx="8" fill="#0b0e18" stroke="#3a4160" stroke-width="3"/>
        <rect data-ms="${k}" x="${cx - 114}" y="618" width="92" height="60" rx="4" fill="#4f8cff" opacity="0.12"/>
        ${[0, 1, 2].map((j) => `<rect data-ml="${k}_${j}" x="${cx - 106}" y="${628 + j * 14}" width="${[60, 44, 52][j]}" height="5" rx="2.5" fill="#bcd2ff" opacity="0.15"/>`).join("")}
        <rect x="${cx - 72}" y="684" width="8" height="34" fill="#262c40"/></g>`;
      const person = (
        cx,
        k,
        col,
      ) => `<g data-pp="${k}"><g data-pb="${k}"><path d="M${cx + 4} 720 C ${cx + 4} 676, ${cx + 18} 660, ${cx + 44} 660 C ${cx + 70} 660, ${cx + 84} 676, ${cx + 84} 720 Z" fill="${col}" stroke="rgba(255,255,255,0.35)" stroke-width="2"/>
        <circle cx="${cx + 44}" cy="630" r="24" fill="${col}" stroke="rgba(255,255,255,0.35)" stroke-width="2"/></g>
        <rect x="${cx + 10}" y="708" width="72" height="14" rx="7" fill="${col}" opacity="0.9"/>
        <text data-z="${k}" x="${cx + 74}" y="600" font-family="Bebas Neue" font-size="34" fill="#c9bfff" opacity="0" style="opacity:0;white-space:normal">z</text>
        <text data-zz="${k}" x="${cx + 92}" y="576" font-family="Bebas Neue" font-size="26" fill="#c9bfff" opacity="0" style="opacity:0;white-space:normal">z</text></g>`;
      const mug = (cx) =>
        `<g><rect x="${cx + 92}" y="694" width="22" height="26" rx="4" fill="#2a3040" stroke="#8a90a2" stroke-width="2"/><path d="M${cx + 114} 700 C ${cx + 124} 700, ${cx + 124} 714, ${cx + 114} 714" fill="none" stroke="#8a90a2" stroke-width="2"/><rect x="${cx + 95}" y="697" width="16" height="5" fill="#3a2a1a"/></g>`;
      const cx2 = DX[2];
      const founder = `<g data-fo><circle data-fr cx="${cx2 + 44}" cy="630" r="34" fill="none" stroke="url(#${q}sun)" stroke-width="4"/>
        <path d="M${cx2 + 4} 720 C ${cx2 + 4} 676, ${cx2 + 18} 660, ${cx2 + 44} 660 C ${cx2 + 70} 660, ${cx2 + 84} 676, ${cx2 + 84} 720 Z" fill="#3a2a5a" stroke="#ff9f43" stroke-width="2.5"/>
        <circle cx="${cx2 + 44}" cy="630" r="24" fill="#3a2a5a" stroke="#ff9f43" stroke-width="2.5"/></g>`;
      const tk = e.tickets;
      return `<div class="${p}-ofw" style="position:absolute;left:0;top:170px"><div class="${p}-ofk">${window.SKY ? window.SKY.html(`${q}k`, 93) : ""}</div>
      <svg class="${p}-ofs" viewBox="0 170 1920 650"><defs><linearGradient id="${q}sun" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff9f43"/><stop offset="0.55" stop-color="#ff5c8a"/><stop offset="1" stop-color="#a78bff"/></linearGradient>
          <linearGradient id="${q}cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(255,214,150,0.32)"/><stop offset="1" stop-color="rgba(255,214,150,0.02)"/></linearGradient>
          <linearGradient id="${q}floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1124"/><stop offset="1" stop-color="#05060d"/></linearGradient></defs>
        <rect x="0" y="600" width="1920" height="220" fill="url(#${q}floor)"/>
        <rect x="180" y="340" width="1560" height="260" fill="none" stroke="#1c2236" stroke-width="10"/>
        ${[1, 2, 3, 4, 5].map((k) => `<rect x="${176 + k * 260}" y="340" width="8" height="260" fill="#1c2236"/>`).join("")}
        <rect x="0" y="598" width="1920" height="4" fill="#1c2236"/>
        <g transform="translate(960 250)"><circle r="72" fill="#0b0e18" stroke="#8a90a2" stroke-width="5"/>
          ${Array.from({ length: 12 }, (_, i) => `<line x1="0" y1="-60" x2="0" y2="${i % 3 ? -54 : -48}" stroke="#c9ccd8" stroke-width="${i % 3 ? 2 : 4}" transform="rotate(${i * 30})"/>`).join("")}
          <line x1="0" y1="6" x2="0" y2="-34" stroke="#f2f3f7" stroke-width="7" stroke-linecap="round" transform="rotate(90)"/>
          <line data-mh x1="0" y1="8" x2="0" y2="-52" stroke="#f2f3f7" stroke-width="4" stroke-linecap="round"/>
          <circle r="6" fill="#ff4d5e"/><text y="34" text-anchor="middle" font-family="JetBrains Mono" font-size="22" fill="#ffb3bb" style="opacity:1;white-space:normal">${h.esc(e.label || "3 AM")}</text></g>
        ${DX.map(
          (
            cx,
            k,
          ) => `<g data-lp="${k}"><line x1="${cx}" y1="340" x2="${cx}" y2="400" stroke="#3a4160" stroke-width="2"/>
          <path data-cn="${k}" d="M${cx - 30} 428 L${cx + 30} 428 L${cx + 170} 760 L${cx - 170} 760 Z" fill="url(#${q}cone)"/>
          <path d="M${cx - 34} 428 C ${cx - 30} 404, ${cx + 30} 404, ${cx + 34} 428 Z" fill="#262c40" stroke="#4a5270" stroke-width="2"/>
          <ellipse data-bl="${k}" cx="${cx}" cy="430" rx="22" ry="6" fill="#ffd696"/>
          <ellipse data-pool="${k}" cx="${cx}" cy="762" rx="190" ry="22" fill="rgba(255,214,150,0.14)"/></g>`,
        ).join("")}
        ${DX.map((cx, k) => mon(cx, k)).join("")}
        ${person(DX[1], 1, "#2b6cb0")}${person(DX[3], 3, "#2f7a6a")}${founder}
        ${DX.map((cx) => `<rect x="${cx - 140}" y="718" width="280" height="16" rx="4" fill="#232a3e" stroke="#3a4160" stroke-width="2"/><rect x="${cx - 128}" y="734" width="10" height="80" fill="#1a2030"/><rect x="${cx + 118}" y="734" width="10" height="80" fill="#1a2030"/>`).join("")}
        ${mug(DX[1])}${mug(DX[3])}
        <rect data-dark x="0" y="170" width="1920" height="650" fill="#02030a" opacity="0"/>
        ${[1, 2, 3].map((d, i) => `<g data-bt="${i}" opacity="0"><ellipse data-bg="${i}" cx="${DX[d] + 44}" cy="680" rx="80" ry="60" fill="${BC[i]}" opacity="0.12"/><g transform="translate(${DX[d] - 2} 612)"><g data-bs="${i}">${bot(i)}</g></g></g>`).join("")}
        ${
          tk
            ? `<text data-tkn x="1740" y="${e.tickets.y != null ? e.tickets.y : 262}" text-anchor="end" font-family="Bebas Neue" font-size="150" fill="#fff" style="opacity:0;white-space:normal;filter:drop-shadow(0 0 24px rgba(255,77,94,0.5))">${h.esc(String(tk.from || 0))}</text>
        <text data-tkl x="1740" y="${(e.tickets.y != null ? e.tickets.y : 262) + 38}" text-anchor="end" font-family="JetBrains Mono" font-size="22" fill="#ffb3bb" style="opacity:0;white-space:normal">${h.esc(tk.label || "tickets in the support queue")}</text>`
            : ""
        }
      </svg></div>`;
    },
    setup: (node, e, c) => {
      const $ = (s) => node.querySelector(s),
        $$ = (s) => Array.from(node.querySelectorAll(s));
      const DX = [360, 660, 960, 1260, 1560];
      const BC = ["#22d3ee", "#ffc857", "#3ddc84"],
        BD = [1, 2, 3];
      const pop = (t, t0, k) => (t > t0 ? Math.exp(-(t - t0) * k) : 0);
      const cl = (v) => Math.min(1, Math.max(0, v));
      const slumpAt = c.T(e.slump, null),
        sleptAt = c.T(e.slept, null),
        foundAt = c.T(e.founder, null),
        decAt = c.T(e.decide, foundAt != null ? foundAt + 0.8 : null),
        lightsAt = c.T(e.lights, null),
        agentsAt = c.T(e.agents, null);
      const OFF = DX.map((_, k) =>
        lightsAt != null ? lightsAt + k * 0.3 : 1e9,
      );
      const tk = e.tickets,
        tn = $("[data-tkn]"),
        tl = $("[data-tkl]");
      const tkA = tk ? c.T(tk.at, c.tIn + 0.4) : 0,
        tkC = tk ? c.T(tk.count, tkA) : 0,
        tkB = tk ? c.T(tk.until, tkC + 2.5) : 0;
      const fmt = (n) => Math.round(n / 10) * 10;
      const mh = $("[data-mh]"),
        fo = $("[data-fo]"),
        fr = $("[data-fr]"),
        dark = $("[data-dark]");
      const wins = $$(`.${c.p}of${e.__i}k-win`);
      const wb = wins.map((w) => +w.getAttribute("opacity"));
      return (t) => {
        wins.forEach((w, i) => {
          if (i % 7 === 0)
            w.setAttribute(
              "opacity",
              (
                wb[i] *
                (0.4 + 0.6 * (Math.sin(t * 1.3 + i) > -0.6 ? 1 : 0))
              ).toFixed(2),
            );
        });
        mh.setAttribute(
          "transform",
          `rotate(${(-12 + 12 * c.tw(t, c.tIn, c.DUR, (x) => x)).toFixed(2)})`,
        );
        if (tn) {
          const a = c.tw(t, tkA, tkA + 0.5, c.E.outExpo);
          const v =
            (tk.from || 0) +
            ((tk.to != null ? tk.to : tk.from) - (tk.from || 0)) *
              c.tw(t, tkC, tkB, c.E.out3);
          const s = fmt(v).toLocaleString("en-US");
          if (tn.textContent !== s) tn.textContent = s;
          const dim =
            lightsAt != null
              ? 1 - 0.6 * c.tw(t, lightsAt - 0.3, lightsAt + 0.3)
              : 1;
          tn.style.opacity = (a * dim).toFixed(3);
          tl.style.opacity = (c.tw(t, tkA + 0.3, tkA + 0.7) * dim).toFixed(3);
        }
        [1, 3].forEach((k, j) => {
          const sl =
            slumpAt != null
              ? c.tw(
                  t,
                  slumpAt - 0.2 + j * 0.25,
                  slumpAt + 0.6 + j * 0.25,
                  c.E.io3,
                )
              : 0;
          const cx = DX[k] + 44;
          $(`[data-pb="${k}"]`).setAttribute(
            "transform",
            `rotate(${(sl * 32 + 2 * Math.sin(t * 1.2 + j) * sl).toFixed(2)} ${cx} 720)`,
          );
          const out = c.tw(t, OFF[k] - 0.1, OFF[k] + 0.3);
          $(`[data-pp="${k}"]`).setAttribute("opacity", (1 - out).toFixed(3));
          const zp = ((t - (sleptAt || 0) + j * 0.6) % 1.6) / 1.6,
            zon = sleptAt != null && t > sleptAt ? 1 - out : 0;
          const z1 = $(`[data-z="${k}"]`),
            z2 = $(`[data-zz="${k}"]`);
          z1.style.opacity = (zon * Math.sin(Math.PI * cl(zp))).toFixed(3);
          z1.setAttribute(
            "transform",
            `translate(${(zp * 10).toFixed(1)} ${(-zp * 26).toFixed(1)})`,
          );
          const zp2 = (zp + 0.5) % 1;
          z2.style.opacity = (zon * Math.sin(Math.PI * zp2)).toFixed(3);
          z2.setAttribute(
            "transform",
            `translate(${(zp2 * 10).toFixed(1)} ${(-zp2 * 26).toFixed(1)})`,
          );
        });
        if (foundAt != null) {
          const st = c.tw(t, foundAt - 0.1, foundAt + 0.5, c.E.outBack),
            fout = c.tw(t, OFF[2] - 0.2, OFF[2] + 0.2);
          fo.setAttribute("transform", `translate(0 ${(-54 * st).toFixed(1)})`);
          fo.setAttribute("opacity", (1 - fout).toFixed(3));
          fr.setAttribute(
            "r",
            (
              34 +
              (decAt != null ? 6 * pop(t, decAt, 2) : 0) +
              2 * Math.sin(t * 3)
            ).toFixed(1),
          );
          fr.setAttribute(
            "stroke-width",
            (3 + (decAt != null ? 5 * pop(t, decAt, 1.5) : 0)).toFixed(2),
          );
        }
        dark.setAttribute(
          "opacity",
          (lightsAt != null ? 0.42 * c.tw(t, OFF[0], OFF[4] + 0.3) : 0).toFixed(
            3,
          ),
        );
        DX.forEach((cx, k) => {
          const off = c.tw(t, OFF[k], OFF[k] + 0.18),
            fl = t > OFF[k] - 0.12 && t < OFF[k] ? 0.5 : 0,
            on = 1 - Math.max(off, fl);
          $(`[data-cn="${k}"]`).setAttribute(
            "opacity",
            (on * (0.85 + 0.15 * Math.sin(t * 7 + k))).toFixed(3),
          );
          $(`[data-bl="${k}"]`).setAttribute(
            "fill",
            on > 0.5 ? "#ffd696" : "#2a3040",
          );
          $(`[data-pool="${k}"]`).setAttribute("opacity", on.toFixed(3));
          const bi = BD.indexOf(k),
            lit =
              bi >= 0 && agentsAt != null
                ? c.tw(
                    t,
                    agentsAt - 0.2 + bi * 0.28,
                    agentsAt + 0.1 + bi * 0.28,
                  )
                : 0,
            human = k === 1 || k === 2 || k === 3;
          const ms = $(`[data-ms="${k}"]`);
          ms.setAttribute("fill", lit > 0 ? BC[bi] : "#4f8cff");
          ms.setAttribute(
            "opacity",
            (lit > 0 ? 0.18 + 0.4 * lit : (human ? 0.3 : 0.1) * on).toFixed(3),
          );
          for (let j = 0; j < 3; j++) {
            const ml = $(`[data-ml="${k}_${j}"]`);
            ml.setAttribute("fill", lit > 0 ? "#fff" : "#bcd2ff");
            ml.setAttribute(
              "opacity",
              (lit > 0
                ? 0.3 + 0.5 * lit * (0.5 + 0.5 * Math.sin(t * 6 + j * 2 + k))
                : (human ? 0.25 : 0.08) * on
              ).toFixed(3),
            );
          }
        });
        BD.forEach((d, i) => {
          const t0 = agentsAt != null ? agentsAt - 0.2 + i * 0.28 : 1e9,
            a = c.tw(t, t0, t0 + 0.35, c.E.outBack);
          $(`[data-bt="${i}"]`).setAttribute("opacity", cl(a * 2).toFixed(3));
          $(`[data-bs="${i}"]`).setAttribute(
            "transform",
            `translate(46 ${(92 - 92 * (0.6 + 0.4 * cl(a)) + 3 * Math.sin(t * 2.4 + i)).toFixed(1)}) scale(${(0.6 + 0.4 * a).toFixed(3)}) translate(-46 0)`,
          );
          $(`[data-bg="${i}"]`).setAttribute(
            "opacity",
            ((0.12 + 0.2 * pop(t, t0 + 0.3, 2)) * cl(a)).toFixed(3),
          );
        });
      };
    },
  };

  // ---------- the moderation belt: post tiles ride a conveyor through a cyan scanner gate; flagged ones divert to an officer ----------
  const CNV_TH = [
    ["linear-gradient(160deg,#ff9f43,#ff5c8a)", 0],
    ["linear-gradient(160deg,#22d3ee,#4f8cff)", 1],
    ["linear-gradient(160deg,#a78bff,#ff5c8a)", 2],
    ["linear-gradient(160deg,#3ddc84,#22d3ee)", 0],
    ["linear-gradient(160deg,#ffc857,#ff9f43)", 3],
  ];
  X.conveyor = {
    css: (p) => `
      .${p}-cvw { position: relative; width: 1920px; height: 650px; transform-origin: 0 0; }
      .${p}-cvs { position: absolute; left: 0; top: 0; width: 1920px; height: 650px; overflow: visible; }
      .${p}-cvt { position: absolute; left: 0; top: 0; width: 130px; height: 160px; margin: -80px 0 0 -65px; border-radius: 16px; background: #101422; border: 2px solid rgba(255,255,255,0.16); overflow: hidden; box-shadow: 0 16px 30px rgba(0,0,0,0.5); opacity: 0; }
      .${p}-cvh { position: absolute; left: 8px; right: 8px; top: 8px; height: 86px; border-radius: 10px; overflow: hidden; }
      .${p}-cvl { position: absolute; left: 10px; height: 9px; border-radius: 5px; background: rgba(201,204,216,0.5); }
      .${p}-cva { position: absolute; left: 10px; top: 104px; width: 22px; height: 22px; border-radius: 50%; }
      .${p}-cvc { position: absolute; left: 0; top: 0; width: 130px; height: 38px; margin: -19px 0 0 -65px; border-radius: 19px; display: flex; align-items: center; justify-content: center; gap: 6px; font-family: "JetBrains Mono", monospace; font-weight: 500; font-size: 22px; white-space: nowrap; opacity: 0; background: rgba(8,26,30,0.95); border: 2px solid rgba(34,211,238,0.7); color: #bff4fb; }
      .${p}-cvc[data-fl="1"] { background: rgba(40,26,6,0.95); border: 2px solid #ffc857; color: #ffe2a0; }
      .${p}-cvp { position: absolute; height: 52px; padding: 0 22px; border-radius: 26px; display: flex; align-items: center; gap: 12px; font-family: "JetBrains Mono", monospace; font-size: 24px; letter-spacing: 0.14em; white-space: nowrap; opacity: 0; }
      .${p}-cvp i { width: 12px; height: 12px; border-radius: 50%; display: block; }`,
    markup: (e, p, h) => {
      const q = `${p}cv${e.__i}`,
        S = e.scale || 1,
        n = e.n || 16;
      const rk = window.KIT.rng(404);
      const th = (k) => {
        const [bg, ty] = CNV_TH[k % CNV_TH.length];
        const art =
          ty === 0
            ? `<svg width="114" height="86" viewBox="0 0 114 86" style="position:absolute;left:0;top:0"><path d="M0 86 L30 46 L52 66 L78 30 L114 86 Z" fill="rgba(6,7,12,0.45)"/><circle cx="86" cy="22" r="9" fill="rgba(255,255,255,0.7)"/></svg>`
            : ty === 1
              ? `<svg width="114" height="86" viewBox="0 0 114 86" style="position:absolute;left:0;top:0"><circle cx="57" cy="43" r="20" fill="rgba(6,7,12,0.45)"/><path d="M51 33 L67 43 L51 53 Z" fill="#fff"/></svg>`
              : ty === 2
                ? `<svg width="114" height="86" viewBox="0 0 114 86" style="position:absolute;left:0;top:0"><circle cx="57" cy="36" r="16" fill="rgba(6,7,12,0.4)"/><path d="M27 86 C 30 62, 44 56, 57 56 C 70 56, 84 62, 87 86 Z" fill="rgba(6,7,12,0.4)"/></svg>`
                : `<svg width="114" height="86" viewBox="0 0 114 86" style="position:absolute;left:0;top:0"><rect x="14" y="18" width="70" height="9" rx="4" fill="rgba(6,7,12,0.5)"/><rect x="14" y="36" width="86" height="9" rx="4" fill="rgba(6,7,12,0.4)"/><rect x="14" y="54" width="54" height="9" rx="4" fill="rgba(6,7,12,0.4)"/></svg>`;
        return `<div class="${p}-cvh" style="background:${bg}">${art}</div>`;
      };
      const cards = Array.from(
        { length: n },
        (_, k) => `<div class="${p}-cvt" data-cc="${k}">${th(k)}
          <div class="${p}-cva" style="background:${["#ffc857", "#a78bff", "#22d3ee", "#ff8a96", "#3ddc84"][k % 5]}"></div>
          <div class="${p}-cvl" style="left:40px;top:110px;width:${(50 + rk() * 30).toFixed(0)}px"></div><div class="${p}-cvl" style="top:136px;width:${(70 + rk() * 36).toFixed(0)}px"></div></div>
        <div class="${p}-cvc" data-cs="${k}"></div>`,
      ).join("");
      const rollers = Array.from(
        { length: 16 },
        (_, k) =>
          `<circle cx="${100 + k * 116}" cy="612" r="11" fill="#0b0e18" stroke="#2a3046" stroke-width="3"/>`,
      ).join("");
      const lrollers = Array.from(
        { length: 5 },
        (_, k) =>
          `<circle cx="${1150 + k * 100}" cy="842" r="9" fill="#0b0e18" stroke="#3a3220" stroke-width="3"/>`,
      ).join("");
      const arch =
        "M766 600 V 310 Q 766 284 792 284 H 928 Q 954 284 954 310 V 600";
      return `<div style="position:relative;width:${Math.round(1920 * S)}px;height:${Math.round(650 * S)}px"><div class="${p}-cvw" style="transform:scale(${S})">
        <svg class="${p}-cvs" viewBox="0 220 1920 650">
          <defs><linearGradient id="${q}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22d3ee" stop-opacity="0.32"/><stop offset="1" stop-color="#22d3ee" stop-opacity="0.04"/></linearGradient>
            <filter id="${q}f" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter></defs>
          <g data-rail><rect x="40" y="560" width="1840" height="36" rx="18" fill="#141826" stroke="#2a3046" stroke-width="2"/>
            <line data-dash x1="56" y1="578" x2="1864" y2="578" stroke="rgba(143,176,255,0.28)" stroke-width="4" stroke-dasharray="18 22"/>${rollers}
            <text x="60" y="656" font-family="JetBrains Mono" font-weight="500" font-size="22" letter-spacing="3" fill="#8a90a2" style="opacity:1;white-space:normal">${h.esc(e.beltLabel || "EVERY POST →")}</text></g>
          <g data-lane opacity="0">
            <path d="M1000 596 C 1060 600, 1080 800, 1150 818" fill="none" stroke="#3a3220" stroke-width="30" stroke-linecap="round"/>
            <path d="M1000 596 C 1060 600, 1080 800, 1150 818" fill="none" stroke="rgba(255,200,87,0.35)" stroke-width="3" stroke-dasharray="10 10"/>
            <rect x="1120" y="800" width="480" height="30" rx="15" fill="#1d1a14" stroke="#5a4a22" stroke-width="2"/>
            <line data-ldash x1="1134" y1="815" x2="1586" y2="815" stroke="rgba(255,200,87,0.35)" stroke-width="4" stroke-dasharray="16 20"/>${lrollers}</g>
          <g data-arch>
            <rect data-cur x="782" y="326" width="156" height="234" fill="url(#${q}g)"/>
            <rect data-sweep x="782" y="326" width="156" height="4" fill="#22d3ee" style="filter:drop-shadow(0 0 8px #22d3ee)"/>
            <path d="${arch}" fill="none" stroke="#22d3ee" stroke-width="26" stroke-opacity="0.18" filter="url(#${q}f)"/>
            <path d="${arch}" fill="none" stroke="#0e2a33" stroke-width="30" stroke-linejoin="round"/>
            <path d="${arch}" fill="none" stroke="#22d3ee" stroke-width="4" stroke-linejoin="round"/>
            ${[0, 1, 2, 3, 4].map((k) => `<circle cx="766" cy="${350 + k * 50}" r="4" fill="#22d3ee"/><circle cx="954" cy="${350 + k * 50}" r="4" fill="#22d3ee"/>`).join("")}</g>
          <g data-off opacity="0" transform="translate(1690 0)">
            <rect x="-110" y="790" width="230" height="16" rx="6" fill="#2a2418" stroke="#5a4a22" stroke-width="2"/>
            <rect x="-96" y="806" width="12" height="50" fill="#2a2418"/><rect x="84" y="806" width="12" height="50" fill="#2a2418"/>
            <path d="M-58 790 C -56 734, -34 714, 0 714 C 34 714, 56 734, 58 790 Z" fill="#ffc857" fill-opacity="0.9"/>
            <circle cx="0" cy="678" r="30" fill="#ffc857"/>
            <path d="M-34 678 A 34 34 0 0 1 34 678" fill="none" stroke="#151a26" stroke-width="6" stroke-linecap="round"/>
            <rect x="-41" y="668" width="13" height="23" rx="5" fill="#151a26"/><rect x="28" y="668" width="13" height="23" rx="5" fill="#151a26"/>
            <path d="M-35 686 Q -32 710, -10 708" fill="none" stroke="#151a26" stroke-width="4" stroke-linecap="round"/><circle cx="-8" cy="708" r="5" fill="#151a26"/>
            <g data-lens opacity="0"><circle cx="-88" cy="730" r="22" fill="rgba(255,200,87,0.15)" stroke="#ffc857" stroke-width="5"/><path d="M-72 746 L -58 760" stroke="#ffc857" stroke-width="7" stroke-linecap="round"/></g></g>
        </svg>
        <div class="${p}-cvp" data-ai style="left:860px;top:8px;transform:translateX(-50%);background:rgba(8,26,30,0.95);border:2px solid #22d3ee;color:#bff4fb;box-shadow:0 0 30px rgba(34,211,238,0.35)"><i style="background:#22d3ee;box-shadow:0 0 10px #22d3ee"></i>${h.esc(e.scannerLabel || "SCANNER = AI")}</div>
        <div class="${p}-cvp" data-hu style="left:1690px;top:366px;transform:translateX(-50%);background:rgba(36,26,6,0.95);border:2px solid #ffc857;color:#ffe2a0;box-shadow:0 0 30px rgba(255,200,87,0.3)"><i style="background:#ffc857;box-shadow:0 0 10px #ffc857"></i>${h.esc(e.officerLabel || "OFFICER = HUMAN")}</div>
        ${cards}</div></div>`;
    },
    setup: (node, e, c) => {
      const $ = (s) => node.querySelector(s);
      const n = e.n || 16,
        v = e.speed || 190,
        SP = 200,
        AX = 860,
        BY = 476 - 220,
        LY = 730 - 220;
      const run0 = c.tIn;
      const scanT = c.T(e.scan, run0 + 0.4),
        offT = c.T(e.officer, null),
        flagT = c.T(e.flag, null);
      const x0 = AX - v * (scanT + 0.35 - run0);
      const kf =
        flagT != null
          ? Math.max(1, Math.round(((flagT - 0.5 - run0) * v - 1000 + x0) / SP))
          : -1;
      const flagged = kf > 0 ? [kf, kf + 4, kf + 7] : [];
      const rail = $("[data-rail]"),
        dash = $("[data-dash]"),
        ldash = $("[data-ldash]"),
        lane = $("[data-lane]"),
        arch = $("[data-arch]"),
        cur = $("[data-cur]"),
        sweep = $("[data-sweep]"),
        ai = $("[data-ai]"),
        off = $("[data-off]"),
        hu = $("[data-hu]"),
        lensEl = $("[data-lens]");
      const cards = Array.from({ length: n }, (_, k) => ({
        el: $(`[data-cc="${k}"]`),
        ch: $(`[data-cs="${k}"]`),
        fl: flagged.includes(k),
      }));
      const cp = (x) => Math.min(1, Math.max(0, x));
      return (t) => {
        const run = Math.max(0, t - run0);
        const bl = c.tw(t, run0, run0 + 0.7, c.E.out3),
          ar = c.tw(t, scanT - 0.4, scanT + 0.1),
          of = offT != null ? c.tw(t, offT - 0.15, offT + 0.4) : 0;
        rail.setAttribute("opacity", bl.toFixed(3));
        rail.setAttribute(
          "transform",
          `translate(${((1 - bl) * -200).toFixed(1)} 0)`,
        );
        dash.setAttribute("stroke-dashoffset", (-(run * v) % 40).toFixed(1));
        ldash.setAttribute("stroke-dashoffset", (-(run * 120) % 36).toFixed(1));
        arch.setAttribute("opacity", ar.toFixed(3));
        arch.setAttribute(
          "transform",
          `translate(0 ${((1 - c.E.outBack(ar)) * 80).toFixed(1)})`,
        );
        sweep.setAttribute(
          "y",
          (326 + 228 * (0.5 - 0.5 * Math.cos(t * 3.4))).toFixed(1),
        );
        sweep.setAttribute("opacity", (ar * 0.9).toFixed(3));
        cur.setAttribute(
          "opacity",
          (ar * (0.7 + 0.3 * Math.sin(t * 5))).toFixed(3),
        );
        ai.style.opacity = cp(ar * 2).toFixed(3);
        ai.style.transform = `translateX(-50%) translateY(${((1 - ar) * -20).toFixed(1)}px)`;
        lane.setAttribute("opacity", of.toFixed(3));
        off.setAttribute("opacity", of.toFixed(3));
        off.setAttribute(
          "transform",
          `translate(${(1690 + (1 - c.E.out3(of)) * 120).toFixed(1)} 0)`,
        );
        hu.style.opacity = cp(of * 2).toFixed(3);
        hu.style.transform = `translateX(-50%) translateY(${((1 - of) * 20).toFixed(1)}px)`;
        let lens = 0;
        cards.forEach((cd, k) => {
          const x = x0 + v * run - k * SP,
            isF = cd.fl && of > 0.5;
          let cx = x,
            cy = BY,
            s = 1,
            op = bl * cp((x + 80) / 120) * (1 - cp((x - 1800) / 100));
          if (isF) {
            const pp = cp((x - 1000) / 180);
            cy = BY + (LY - BY) * c.E.io3(pp);
            s = 1 - 0.15 * pp;
            cx = Math.min(x, 1540);
            if (x > 1540) op *= 1 - cp((x - 1540) / 120);
            if (x > 1380) lens = Math.max(lens, 1 - Math.abs(x - 1560) / 220);
          }
          const inA = Math.max(0, 1 - Math.abs(x - AX) / 90) * ar;
          cd.el.style.opacity = op.toFixed(3);
          cd.el.style.transform = `translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px) scale(${s.toFixed(3)})`;
          cd.el.style.borderColor =
            isF && x > 900
              ? "#ffc857"
              : inA > 0.05
                ? `rgba(34,211,238,${(0.3 + 0.7 * inA).toFixed(2)})`
                : "rgba(255,255,255,0.16)";
          cd.el.style.boxShadow = `0 16px 30px rgba(0,0,0,0.5), 0 0 ${(30 * inA + (isF && x > 900 ? 26 : 0)).toFixed(0)}px ${isF && x > 900 ? "rgba(255,200,87,0.5)" : "rgba(34,211,238,0.6)"}`;
          const txt = cd.fl
            ? (0.71 + (k % 3) * 0.06).toFixed(2) + " ⚑"
            : "0.0" + (1 + ((k * 7) % 8)) + " ✓";
          if (cd.ch.textContent !== txt) {
            cd.ch.textContent = txt;
            cd.ch.setAttribute("data-fl", cd.fl ? "1" : "0");
          }
          const ca = c.tw(x, AX + 10, AX + 60, c.E.outBack) * ar;
          cd.ch.style.opacity = (cp(ca * 2) * op).toFixed(3);
          cd.ch.style.transform = `translate(${cx.toFixed(1)}px, ${(cy - 80 * s - 32).toFixed(1)}px) scale(${(0.7 + 0.3 * Math.max(0, ca)).toFixed(3)})`;
        });
        lensEl.setAttribute("opacity", (of * lens).toFixed(3));
      };
    },
  };

  // ---------- the balance: a see-saw with two hanging cards that tips one way, then the other, then hunts for level ----------
  X.balance = {
    css: (p) => `
      .${p}-blw { position: relative; width: 1240px; height: 420px; }
      .${p}-bls { position: absolute; left: 0; top: 0; width: 1240px; height: 420px; overflow: visible; }
      .${p}-blp { position: absolute; left: 0; top: 0; width: 440px; height: 130px; border-radius: 22px; background: linear-gradient(180deg, rgba(20,24,38,0.98), rgba(10,12,22,0.98)); border: 2px solid rgba(255,255,255,0.2); display: flex; align-items: center; gap: 18px; padding: 0 20px; box-sizing: border-box; opacity: 0; }
      .${p}-blt { font-family: "Bebas Neue", sans-serif; font-size: 60px; line-height: 0.9; color: #fff; white-space: nowrap; padding-top: 6px; }
      .${p}-bli { font-family: "DM Sans", sans-serif; font-size: 26px; color: #c9ccd8; white-space: nowrap; margin-top: 4px; }
      .${p}-blm { width: 84px; height: 96px; flex: none; overflow: visible; }`,
    markup: (e, p, h) => {
      const L = e.left || { title: "TOO STRICT", sub: "real work looks fake" },
        R = e.right || { title: "TOO LOOSE", sub: "fakes look real" };
      const thumbs = [
        `<rect x="2" y="2" width="80" height="92" rx="10" fill="#1d2a3a" stroke="#3ddc84" stroke-width="2"/><path d="M8 80 L32 50 L48 64 L62 52 L78 80 Z" fill="#4f8cff" opacity="0.7"/><circle cx="60" cy="28" r="9" fill="#ffc857"/><rect x="6" y="6" width="44" height="24" rx="8" fill="#ff4d5e"/><text x="28" y="24" text-anchor="middle" font-family="JetBrains Mono" font-size="15" font-weight="700" fill="#fff" style="opacity:1;white-space:normal">AI?</text>`,
        `<rect x="2" y="2" width="80" height="92" rx="10" fill="#140d2c" stroke="#ff4d5e" stroke-width="2"/><circle cx="42" cy="38" r="15" fill="#5b4bd0"/><path d="M14 94 C 16 66, 28 58, 42 58 C 56 58, 68 66, 70 94 Z" fill="#5b4bd0"/><path d="M40 30 H52 M30 46 H46" stroke="#22d3ee" stroke-width="2" opacity="0.8"/><circle cx="66" cy="18" r="13" fill="#3ddc84"/><path d="M60 18 L65 23 L73 13" fill="none" stroke="#06070c" stroke-width="3" stroke-linecap="round"/>`,
      ];
      const pan = (s, k) =>
        `<div class="${p}-blp" data-pan="${k}"><svg class="${p}-blm" viewBox="0 0 84 96">${thumbs[k]}</svg><div><div class="${p}-blt">${h.esc(s.title)}</div><div class="${p}-bli">${h.esc(s.sub || "")}</div></div></div>`;
      return `<div class="${p}-blw"><svg class="${p}-bls" viewBox="340 400 1240 420">
        <path d="M900 790 L1020 790 L990 760 L930 760 Z" fill="#1a2034" stroke="rgba(255,255,255,0.3)" stroke-width="2"/>
        <rect x="954" y="430" width="12" height="332" fill="#262c40" stroke="rgba(255,255,255,0.25)" stroke-width="2"/>
        <g data-beam><rect x="560" y="424" width="800" height="12" rx="6" fill="#ffc857"/><circle cx="560" cy="430" r="10" fill="#ffc857"/><circle cx="1360" cy="430" r="10" fill="#ffc857"/></g>
        <circle cx="960" cy="430" r="18" fill="#0e1330" stroke="#ffc857" stroke-width="4"/>
        <path data-chl d="" stroke="rgba(255,200,87,0.6)" stroke-width="2" fill="none"/><path data-chr d="" stroke="rgba(255,200,87,0.6)" stroke-width="2" fill="none"/></svg>
        ${pan(L, 0)}${pan(R, 1)}</div>`;
    },
    setup: (node, e, c) => {
      const $ = (s) => node.querySelector(s);
      const beam = $("[data-beam]"),
        pans = [$('[data-pan="0"]'), $('[data-pan="1"]')],
        ch = [$("[data-chl]"), $("[data-chr]")];
      const lA = c.T(e.left && e.left.at, c.tIn + 0.8),
        rA = c.T(e.right && e.right.at, lA + 1.5),
        lvl = c.T(e.level, rA + 1.8),
        hotL = c.T(e.leftHot, null),
        hotR = c.T(e.rightHot, null);
      const pop = (t, t0, k) => (t > t0 ? Math.exp(-(t - t0) * k) : 0);
      return (t) => {
        const tilt =
          9 * c.tw(t, lA - 0.1, lA + 0.5, c.E.outBack) -
          18 * c.tw(t, rA - 0.1, rA + 0.5, c.E.outBack) +
          9 * c.tw(t, lvl, lvl + 1, c.E.io3);
        const ang = tilt + 1.2 * Math.sin(t * 2.2) * c.tw(t, lvl, lvl + 1);
        beam.setAttribute("transform", `rotate(${(-ang).toFixed(2)} 960 430)`);
        const rad = (ang * Math.PI) / 180;
        [-1, 1].forEach((s, k) => {
          const ex = 960 + s * 400 * Math.cos(rad),
            ey = 430 - s * 400 * Math.sin(rad);
          ch[k].setAttribute(
            "d",
            `M${ex.toFixed(1)} ${ey.toFixed(1)} L${(ex - 180).toFixed(1)} ${(ey + 120).toFixed(1)} M${ex.toFixed(1)} ${ey.toFixed(1)} L${(ex + 180).toFixed(1)} ${(ey + 120).toFixed(1)}`,
          );
          const t0 = k ? rA : lA,
            a = c.tw(t, t0 - 0.2, t0 + 0.2, c.E.outBack),
            el = pans[k];
          el.style.opacity = Math.min(1, Math.max(0, a) * 2).toFixed(3);
          el.style.transform = `translate(${(ex - 220 - 340).toFixed(1)}px, ${(ey + 120 - 400).toFixed(1)}px) scale(${(0.8 + 0.2 * Math.min(1, Math.max(0, a))).toFixed(3)})`;
          const hotT = k ? hotR : hotL,
            hot = hotT != null ? pop(t, hotT, 1.2) : 0,
            rgb = k ? "255,77,94" : "61,220,132";
          el.style.borderColor = `rgba(${rgb},${(0.3 + 0.6 * hot).toFixed(2)})`;
          el.style.boxShadow = `0 20px 50px rgba(0,0,0,0.5), 0 0 ${(50 * hot).toFixed(0)}px rgba(${rgb},0.5)`;
        });
      };
    },
  };

  // ---------- a magnifier that glides over something, circling flaws with callout labels ----------
  X.magnifier = {
    absolute: true,
    markup: (e, p, h) => {
      const r = e.r || 150,
        col = h.color(e.color, "#22d3ee"),
        fc = h.color(e.calloutColor, "#ffc857");
      const calls = (e.callouts || [])
        .map((k, i) => {
          const w = Math.max(90, k.text.length * 15 + 30),
            // `lx`, `ly`: the label plate's top-left in frame pixels (otherwise beside the spot)
            dx = k.lx != null ? k.lx - k.x : k.side === "right" ? 90 : -90 - w,
            dy = k.ly != null ? k.ly - k.y : -72,
            lx = dx > 0 ? 30 : -30;
          return `<g data-mc="${i}" opacity="0" transform="translate(${k.x} ${k.y})"><circle r="22" fill="none" stroke="${fc}" stroke-width="4" stroke-dasharray="6 5"/>
          <path d="M${lx} -10 L ${dx + (dx > 0 ? 0 : w)} ${dy + 20}" stroke="${fc}" stroke-width="3"/>
          <rect x="${dx}" y="${dy}" width="${w}" height="40" rx="10" fill="#2a2008" stroke="${fc}" stroke-width="2"/>
          <text x="${dx + w / 2}" y="${dy + 28}" text-anchor="middle" font-family="JetBrains Mono" font-size="22" fill="${fc}" style="opacity:1;white-space:normal">${h.esc(k.text)}</text></g>`;
        })
        .join("");
      return `<svg width="1920" height="1080" viewBox="0 0 1920 1080" style="position:absolute;left:0;top:0;overflow:visible;pointer-events:none" data-layout-allow-overlap data-layout-allow-overflow>${calls}
        <g data-ml opacity="0"><circle r="${r}" fill="${col}" fill-opacity="0.06" stroke="${col}" stroke-width="6"/><circle r="${r + 14}" fill="none" stroke="${col}" stroke-width="2" stroke-dasharray="6 10" opacity="0.6"/><path d="M${r * 0.71} ${r * 0.71} L ${r * 1.17} ${r * 1.17}" stroke="${col}" stroke-width="18" stroke-linecap="round"/></g></svg>`;
    },
    setup: (node, e, c) => {
      const lens = node.querySelector("[data-ml]");
      const marks = Array.from(node.querySelectorAll("[data-mc]"));
      const from = e.from || [960, 540],
        to = e.to || from;
      const a0 = c.T(e.at, c.tIn),
        a1 = c.T(e.until, a0 + 2);
      const calls = (e.callouts || []).map((k) => ({
        at: c.T(k.at, a1),
        out: k.out != null ? c.T(k.out, null) : null,
      }));
      return (t) => {
        const lp = c.tw(t, a0, a1, c.E.io3);
        const lx =
            from[0] +
            (to[0] - from[0]) * lp +
            Math.sin(t * 1.7) * 14 * (1 - lp * 0.6),
          ly = from[1] + (to[1] - from[1]) * lp + Math.cos(t * 1.3) * 10;
        lens.setAttribute("opacity", c.tw(t, a0, a0 + 0.4).toFixed(3));
        lens.setAttribute(
          "transform",
          `translate(${lx.toFixed(1)} ${ly.toFixed(1)})`,
        );
        marks.forEach((m, i) => {
          const k = calls[i],
            pp = c.tw(t, k.at - 0.1, k.at + 0.25, c.E.outBack),
            x = k.out != null ? c.tw(t, k.out - 0.3, k.out) : 0;
          m.setAttribute(
            "opacity",
            (Math.min(1, Math.max(0, pp) * 2) * (1 - x)).toFixed(3),
          );
        });
      };
    },
  };

  // ---------- the series agent: the bot inside a LOOK, DECIDE, DO, CHECK loop ring with a comet, a name tag and a job line ----------
  const AGT_KIND = [
    { k: "TRIAGE", c: "#ffc857", lt: "#ffe2a0", job: "support tickets" },
    { k: "OPS", c: "#22d3ee", lt: "#bff4ff", job: "servers + alerts" },
    { k: "COST", c: "#3ddc84", lt: "#c9f7dc", job: "the cloud bill" },
  ];
  const agtPt = (a, R) => [
    R * Math.sin((a * Math.PI) / 180),
    -R * Math.cos((a * Math.PI) / 180),
  ];
  const agtLoop = (R, c, sw) => {
    let s = `<circle r="${R}" fill="none" stroke="${c}" stroke-opacity="0.13" stroke-width="${sw}"/>`;
    for (let k = 0; k < 4; k++) {
      const a0 = k * 90 + 8,
        a1 = k * 90 + 78,
        p0 = agtPt(a0, R),
        p1 = agtPt(a1, R),
        rad = (a1 * Math.PI) / 180;
      const tx = Math.cos(rad),
        ty = Math.sin(rad),
        nx = Math.sin(rad),
        ny = -Math.cos(rad),
        hs = sw * 1.6;
      s += `<path data-as="${k}" d="M${p0[0].toFixed(1)} ${p0[1].toFixed(1)} A ${R} ${R} 0 0 1 ${p1[0].toFixed(1)} ${p1[1].toFixed(1)}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round" opacity="0.28"/>`;
      s += `<path data-ah="${k}" d="M${(p1[0] + tx * hs * 1.3).toFixed(1)} ${(p1[1] + ty * hs * 1.3).toFixed(1)} L${(p1[0] + nx * hs).toFixed(1)} ${(p1[1] + ny * hs).toFixed(1)} L${(p1[0] - nx * hs).toFixed(1)} ${(p1[1] - ny * hs).toFixed(1)} Z" fill="${c}" opacity="0.28"/>`;
    }
    return (
      s +
      `<circle data-acm r="${(sw * 1.25).toFixed(1)}" fill="#fff" opacity="0" style="filter:drop-shadow(0 0 8px ${c})"/>`
    );
  };
  X.agent = {
    enter: "pop",
    css: (p) => `
      .${p}-agw { position: relative; }
      .${p}-agb { position: absolute; left: 0; top: 0; width: 240px; height: 340px; transform-origin: 0 0; }
      .${p}-agr { position: absolute; left: 0; top: 0; width: 240px; height: 240px; overflow: visible; }
      .${p}-agt { position: absolute; left: 50px; top: 46px; width: 140px; height: 140px; }
      .${p}-agt > div { position: absolute; left: 0; top: 0; width: 140px; height: 140px; }
      .${p}-agg { position: absolute; left: 20px; top: 252px; width: 200px; height: 52px; border-radius: 26px; background: rgba(8,10,20,0.94); border: 2px solid; display: flex; align-items: center; justify-content: center; gap: 10px; font-family: "Bebas Neue", sans-serif; font-size: 36px; letter-spacing: 0.06em; padding-top: 5px; box-sizing: border-box; white-space: nowrap; }
      .${p}-agg i { width: 12px; height: 12px; border-radius: 50%; display: block; flex: none; margin-top: -5px; }
      .${p}-agj { position: absolute; left: -40px; top: 314px; width: 320px; text-align: center; font-family: "JetBrains Mono", monospace; font-size: 22px; white-space: nowrap; }`,
    markup: (e, p, h) => {
      const A = AGT_KIND[e.agent || 0] || AGT_KIND[0];
      const col = e.color ? h.color(e.color, A.c) : A.c,
        lt = e.color ? col : A.lt;
      const S = e.scale || 1;
      const bot = (c2, mood) =>
        window.KIT ? window.KIT.bot({ c: c2, s: 140, mood }) : "";
      const tag = e.tag != null ? e.tag : A.k,
        job = e.job != null ? e.job : A.job;
      return `<div class="${p}-agw" style="width:${Math.round(240 * S)}px;height:${Math.round(340 * S)}px"><div class="${p}-agb" data-ag style="transform:scale(${S})">
        <svg class="${p}-agr" viewBox="-120 -120 240 240" style="left:0;top:0"><g transform="translate(0 0)"><circle data-ahl r="96" fill="${col}" opacity="0.1" style="filter:blur(14px)"/>${agtLoop(104, col, 7)}</g></svg>
        <div class="${p}-agt"><div data-ab0>${bot(col, e.mood || "happy")}</div><div data-ab1 style="opacity:0">${bot("#ff4d5e", "wow")}</div></div>
        <div class="${p}-agg" data-atag style="border-color:${col};color:${lt};box-shadow:0 0 22px ${col}55"><i style="background:${col};box-shadow:0 0 10px ${col}"></i>${h.esc(tag)}</div>
        <div class="${p}-agj" data-ajob data-layout-allow-overflow style="color:${lt}">${h.esc(job)}</div></div></div>`;
    },
    setup: (node, e, c) => {
      const $ = (s) => node.querySelector(s);
      const A = AGT_KIND[e.agent || 0] || AGT_KIND[0];
      const col = e.color ? e.color : A.c;
      const body = $("[data-ag]"),
        b0 = $("[data-ab0]"),
        b1 = $("[data-ab1]"),
        hl = $("[data-ahl]"),
        tag = $("[data-atag]"),
        job = $("[data-ajob]"),
        cm = $("[data-acm]");
      const segs = [0, 1, 2, 3].map((k) => [
        $(`[data-as="${k}"]`),
        $(`[data-ah="${k}"]`),
      ]);
      const loopAt = e.loop != null ? c.T(e.loop, null) : null,
        speed = e.speed || 0.9,
        alarmAt = e.alarm != null ? c.T(e.alarm, null) : null,
        dimAt = e.dim != null ? c.T(e.dim, null) : null,
        tagAt = e.tagAt != null ? c.T(e.tagAt, null) : null,
        jobAt = e.jobAt != null ? c.T(e.jobAt, null) : null;
      const idx = e.agent || 0;
      const R = 104;
      return (t) => {
        const al = alarmAt != null ? c.tw(t, alarmAt, alarmAt + 0.3) : 0,
          dm = dimAt != null ? 0.55 * c.tw(t, dimAt, dimAt + 0.4) : 0;
        const bob = Math.sin(t * 2.4 + idx * 1.7) * 4;
        body.style.filter =
          dm > 0.01
            ? `grayscale(${(0.8 * dm).toFixed(2)}) brightness(${(1 - 0.55 * dm).toFixed(2)})`
            : "none";
        const fl = al > 0 ? al * (0.75 + 0.25 * Math.sin(t * 14)) : 0;
        b0.style.transform =
          b1.style.transform = `translateY(${bob.toFixed(1)}px)`;
        b1.style.opacity = fl.toFixed(3);
        b0.style.opacity = (1 - 0.85 * fl).toFixed(3);
        b1.style.filter = `drop-shadow(0 0 ${(18 * fl).toFixed(0)}px rgba(255,77,94,0.9))`;
        const ph = loopAt != null && t >= loopAt ? (t - loopAt) * speed : -1;
        const cur = ph < 0 ? -1 : Math.floor(ph) % 4;
        const lc = al > 0.5 ? "#ff4d5e" : col;
        segs.forEach(([s0, h0], k) => {
          const lit = k === cur ? 1 : ph >= 0 ? 0.42 : 0.28;
          s0.setAttribute("opacity", lit.toFixed(3));
          h0.setAttribute("opacity", lit.toFixed(3));
          s0.setAttribute("stroke", lc);
          h0.setAttribute("fill", lc);
        });
        if (ph < 0) cm.setAttribute("opacity", 0);
        else {
          const a = ((ph % 4) * 90 * Math.PI) / 180;
          cm.setAttribute("cx", (R * Math.sin(a)).toFixed(1));
          cm.setAttribute("cy", (-R * Math.cos(a)).toFixed(1));
          cm.setAttribute("opacity", "1");
        }
        hl.setAttribute(
          "opacity",
          ((0.1 + 0.3 * al) * (0.85 + 0.15 * Math.sin(t * 3 + idx))).toFixed(3),
        );
        hl.setAttribute("fill", lc);
        tag.style.opacity = (
          tagAt != null ? c.tw(t, tagAt, tagAt + 0.3) : 1
        ).toFixed(3);
        job.style.opacity = (
          jobAt != null ? c.tw(t, jobAt, jobAt + 0.3) : 1
        ).toFixed(3);
        tag.style.borderColor = lc;
      };
    },
  };

  // ---------- two regions: MAIN (live, 6 racks) and STANDBY (a pilot light, 2 racks) with a copy line and a failover arrow ----------
  // A beat track: a number (held) or keyframes [{ at, to, dur }] that ease from the field's start value.
  const trackAt = (c, spec, init) => {
    if (spec == null) return () => init;
    if (typeof spec === "number") return () => spec;
    const ks = spec.map((k) => ({
      at: c.T(k.at, 0),
      to: k.to != null ? k.to : 1,
      dur: k.dur || 0.5,
    }));
    return (t) => {
      let v = init;
      ks.forEach((k) => {
        v += (k.to - v) * c.tw(t, k.at, k.at + k.dur, c.E.io3);
      });
      return v;
    };
  };
  X.regions = {
    css: (p) => `
      .${p}-rgnw { position: relative; width: 1520px; height: 440px; transform-origin: 0 0; }
      .${p}-rgnt { position: absolute; top: 0; width: 600px; height: 440px; border-radius: 28px; overflow: hidden; background: linear-gradient(180deg, rgba(16,22,42,0.97), rgba(8,11,22,0.97)); border: 2px solid rgba(79,140,255,0.55); box-shadow: 0 40px 100px rgba(0,0,0,0.6); }
      .${p}-rgnh { position: absolute; left: 26px; right: 22px; top: 20px; height: 58px; display: flex; align-items: center; gap: 14px; }
      .${p}-rgnh b { font-family: "Bebas Neue", sans-serif; font-weight: 400; font-size: 58px; line-height: 0.9; padding-top: 6px; color: #fff; white-space: nowrap; }
      .${p}-rgnh i { width: 14px; height: 14px; border-radius: 50%; display: block; flex: none; }
      .${p}-rgnh em { margin-left: auto; height: 40px; padding: 0 14px; border-radius: 20px; display: flex; align-items: center; font-style: normal; font-size: 22px; white-space: nowrap; font-family: "JetBrains Mono", monospace; }
      .${p}-rgnm { position: absolute; left: 0; top: 84px; width: 600px; height: 210px; overflow: visible; }
      .${p}-rgnk { position: absolute; left: 0; top: 300px; width: 600px; height: 120px; overflow: visible; }
      .${p}-rgne { position: absolute; left: 24px; top: 300px; width: 552px; height: 116px; border-radius: 16px; border: 3px dashed #ff4d5e; background: rgba(60,8,16,0.55); display: flex; align-items: center; justify-content: center; font-family: "JetBrains Mono", monospace; font-size: 30px; color: #ffd0d5; white-space: nowrap; opacity: 0; }
      .${p}-rgnd { position: absolute; inset: 0; background: #04050a; opacity: 0; }
      .${p}-rgna { position: absolute; top: 0; left: 0; width: 600px; height: 440px; border-radius: 30px; border: 3px solid #ff4d5e; box-shadow: 0 0 26px rgba(255,77,94,0.6); opacity: 0; }
      .${p}-rgnl { position: absolute; left: 600px; top: 0; width: 360px; height: 440px; overflow: visible; }`,
    markup: (e, p, h) => {
      const rr = window.KIT.rng(1311);
      const LAND = (() => {
        let d = "";
        for (let y = 14; y < 200; y += 15)
          for (let x = 14; x < 590; x += 15) {
            const u = x / 90,
              v = y / 60;
            const f =
              Math.sin(u * 2 + 1.3) * Math.cos(v * 1.7) +
              0.6 * Math.sin(u * 3.1 - v * 2.1 + 0.5) +
              0.4 * Math.cos(u * 4.3 + v * 3.4);
            if (f > 0.15) d += `M${x - 2.2} ${y - 2.2}h4.4v4.4h-4.4z`;
          }
        return d;
      })();
      const clus = (cx, cy) =>
        Array.from({ length: 16 }, () => {
          const x = cx + (rr() - 0.5) * 90,
            y = cy + (rr() - 0.5) * 60,
            s = 5 + rr() * 4;
          return `M${x.toFixed(1)} ${y.toFixed(1)}h${s.toFixed(1)}v${s.toFixed(1)}h-${s.toFixed(1)}z`;
        }).join("");
      const rack = (
        x,
        id,
        c,
      ) => `<g data-g="${id}" transform="translate(${x} 10)"><rect width="72" height="98" rx="8" fill="#0b1020" stroke="${c}" stroke-width="2.5"/>
        ${[0, 1, 2, 3].map((k) => `<rect x="10" y="${12 + k * 21}" width="52" height="13" rx="3" fill="${c}" fill-opacity="0.16"/><circle data-g="${id}-l${k}" cx="54" cy="${18.5 + k * 21}" r="3.2" fill="${c}"/>`).join("")}</g>`;
      const tile = (
        side,
        x,
        c,
        ttl,
        chip,
        extra,
      ) => `<div class="${p}-rgnt" data-g="${side}" style="left:${x}px;border-color:${c}99">
        <div class="${p}-rgnh">${extra}<b>${h.esc(ttl)}</b><em style="background:rgba(8,12,26,0.9);border:1.5px solid ${c}aa;color:#e6f0ff">${h.esc(chip)}</em></div>
        <svg class="${p}-rgnm" viewBox="0 0 600 210"><path d="${LAND}" fill="${side === "m" ? "rgba(120,175,255,0.5)" : "rgba(120,220,180,0.42)"}"/><path data-g="${side}red" d="${LAND}" fill="#ff6b78" opacity="0"/>
          <circle data-g="${side}cg" cx="300" cy="104" r="70" fill="${side === "m" ? "rgba(255,200,87,0.3)" : "rgba(61,220,132,0.3)"}" style="filter:blur(14px)"/>
          <path data-g="${side}cl" d="${clus(300, 104)}" fill="${side === "m" ? "#ffd27a" : "#5ff0a0"}"/></svg>
        <svg class="${p}-rgnk" viewBox="0 0 600 120">${
          side === "m"
            ? [0, 1, 2, 3, 4, 5]
                .map((k) => rack(36 + k * 90, `mr${k}`, "#4f8cff"))
                .join("")
            : [0, 1, 2, 3, 4, 5]
                .map(
                  (k) =>
                    `<rect x="${36 + k * 90}" y="10" width="72" height="98" rx="8" fill="none" stroke="rgba(61,220,132,0.22)" stroke-width="2" stroke-dasharray="6 6"/>`,
                )
                .join("") +
              [0, 1]
                .map((k) => rack(216 + k * 90, `sr${k}`, "#3ddc84"))
                .join("")
        }</svg>
        ${side === "s" ? `<div class="${p}-rgne" data-g="emp">${h.esc(e.emptyText || "STANDBY: 0 SERVERS")}</div>` : ""}
        <div class="${p}-rgnd" data-g="${side}dim"></div></div>`;
      const flame = `<svg width="40" height="48" viewBox="-20 -26 40 48" style="flex:none;overflow:visible"><g data-g="fl"><path d="M0 -22 C 10 -10, 14 -2, 12 6 C 10 15, 4 19, 0 19 C -4 19, -10 15, -12 6 C -14 -2, -6 -8, 0 -22 Z" fill="#3ddc84"/><path d="M0 -6 C 5 0, 6 5, 5 9 C 4 13, 2 15, 0 15 C -2 15, -4 13, -5 9 C -6 5, -3 1, 0 -6 Z" fill="#ffe08a"/></g>
        <path data-g="smk" d="M0 16 C -6 8, 6 2, 0 -6 C -6 -14, 4 -18, 0 -26" fill="none" stroke="#8a90a2" stroke-width="3" stroke-linecap="round" opacity="0"/></svg>`;
      const S = e.scale || 1;
      return `<div style="position:relative;width:${Math.round(1520 * S)}px;height:${Math.round(440 * S)}px"><div class="${p}-rgnw" style="transform:scale(${S})">
        <div class="${p}-rgna" data-g="ar0"></div><div class="${p}-rgna" data-g="ar1"></div>
        ${tile("m", 0, "#4f8cff", e.mainTitle || "MAIN", e.mainChip || "region 1 · live", `<i data-g="md" style="background:#4f8cff;box-shadow:0 0 12px #4f8cff"></i>`)}
        ${tile("s", 920, "#3ddc84", e.standbyTitle || "STANDBY", e.standbyChip || "dr-standby", flame)}
        <svg class="${p}-rgnl" viewBox="0 0 360 440">
          <text x="160" y="128" text-anchor="middle" font-family="JetBrains Mono" font-size="22" letter-spacing="3" fill="#9beeff" data-g="syt" opacity="0" style="opacity:0;white-space:normal">${h.esc(e.copyText || "COPY")}</text>
          <path data-g="sy" d="M0 150 L320 150" fill="none" stroke="#22d3ee" stroke-width="3" stroke-dasharray="10 9" opacity="0" style="filter:drop-shadow(0 0 6px rgba(34,211,238,0.8))"/>
          <circle data-g="pk0" r="6" fill="#e9fdff" opacity="0"/><circle data-g="pk1" r="6" fill="#e9fdff" opacity="0"/>
          <text x="160" y="228" text-anchor="middle" font-family="JetBrains Mono" font-size="22" letter-spacing="3" fill="#ffd0d5" data-g="fot" opacity="0" style="opacity:0;white-space:normal">${h.esc(e.failoverText || "FAILOVER")}</text>
          <path data-g="fo" pathLength="1" d="M0 250 C 120 250, 230 262, 360 356" fill="none" stroke="#ff4d5e" stroke-width="10" stroke-linecap="round" stroke-dasharray="0 1" style="filter:drop-shadow(0 0 12px rgba(255,77,94,0.8))"/>
          <path data-g="foh" d="M0 -16 L26 0 L0 16 Z" fill="#ff4d5e" opacity="0"/></svg></div></div>`;
    },
    setup: (node, e, c) => {
      const q = (x) => node.querySelector(`[data-g="${x}"]`);
      const clamp = (v) => Math.min(1, Math.max(0, v));
      const pop = (t, t0, k) => (t > t0 ? Math.exp(-(t - t0) * k) : 0);
      const trk = {
        alarm: trackAt(c, e.alarm, 0),
        mainDark: trackAt(c, e.mainDark, 0),
        sbDim: trackAt(c, e.sbDim, 0),
        sync: trackAt(c, e.sync, 0),
        fail: trackAt(c, e.fail, 0),
        servers: trackAt(c, e.servers, 1),
        flame: trackAt(c, e.flame, 1),
        empty: trackAt(c, e.empty, 0),
        glow: trackAt(c, e.glow, 0),
      };
      const hitAt = e.hit != null ? c.T(e.hit, null) : null;
      return (t) => {
        const al = clamp(trk.alarm(t)),
          md = clamp(trk.mainDark(t));
        const mainIn = c.tw(t, c.tIn, c.tIn + 0.6, c.E.outExpo),
          sbIn = c.tw(t, c.tIn + 0.2, c.tIn + 0.8, c.E.outExpo);
        [
          ["m", mainIn, -1],
          ["s", sbIn, 1],
        ].forEach(([k, a, d]) => {
          const el = q(k);
          el.style.opacity = clamp(a * 1.6).toFixed(3);
          el.style.transform = `translateX(${((1 - a) * 70 * d).toFixed(1)}px) scale(${(0.94 + 0.06 * a).toFixed(4)})`;
        });
        const fl = al * (0.7 + 0.3 * Math.sin(t * 11));
        q("mred").setAttribute("opacity", (0.85 * fl).toFixed(3));
        q("m").style.borderColor =
          al > 0.02
            ? `rgba(255,77,94,${(0.5 + 0.5 * fl).toFixed(2)})`
            : "rgba(79,140,255,0.6)";
        q("m").style.boxShadow =
          `0 40px 100px rgba(0,0,0,0.6), 0 0 ${(70 * fl).toFixed(0)}px rgba(255,77,94,${(0.5 * fl).toFixed(2)})`;
        q("md").style.background = al > 0.3 ? "#ff4d5e" : "#4f8cff";
        q("md").style.boxShadow =
          `0 0 12px ${al > 0.3 ? "#ff4d5e" : "#4f8cff"}`;
        q("mcl").setAttribute("fill", al > 0.3 ? "#ff8a96" : "#ffd27a");
        q("mcg").setAttribute(
          "fill",
          al > 0.3
            ? `rgba(255,77,94,${(0.25 + 0.2 * fl).toFixed(2)})`
            : "rgba(255,200,87,0.3)",
        );
        for (let k = 0; k < 2; k++) {
          const ph = (t * 0.9 + k * 0.5) % 1,
            el = q("ar" + k);
          el.style.opacity = (al * (1 - ph) * 0.9).toFixed(3);
          el.style.transform = `scale(${(1 + 0.16 * ph).toFixed(4)})`;
        }
        for (let k = 0; k < 6; k++)
          for (let j = 0; j < 4; j++) {
            const on =
              al > 0.3
                ? Math.sin(t * 23 + k * 3 + j * 5) > 0.2
                  ? 1
                  : 0.15
                : 0.55 + 0.45 * Math.sin(t * (3 + j) + k * 2);
            const l = q(`mr${k}-l${j}`);
            l.setAttribute("opacity", on.toFixed(2));
            l.setAttribute("fill", al > 0.3 ? "#ff4d5e" : "#7fb0ff");
          }
        q("mdim").style.opacity = (0.82 * md).toFixed(3);
        const sv = clamp(trk.servers(t)),
          gl = clamp(trk.glow(t));
        for (let k = 0; k < 2; k++) {
          q("sr" + k).setAttribute("opacity", sv.toFixed(3));
          for (let j = 0; j < 4; j++)
            q(`sr${k}-l${j}`).setAttribute(
              "opacity",
              (0.5 + 0.5 * Math.sin(t * (2 + j) + k * 3)).toFixed(2),
            );
        }
        q("sdim").style.opacity = (0.72 * clamp(trk.sbDim(t))).toFixed(3);
        q("s").style.boxShadow =
          `0 40px 100px rgba(0,0,0,0.6), 0 0 ${(60 * gl).toFixed(0)}px rgba(61,220,132,${(0.4 * gl).toFixed(2)})`;
        q("scg").setAttribute(
          "opacity",
          (0.4 + 0.6 * sv * (0.85 + 0.15 * Math.sin(t * 3)) + 0.4 * gl).toFixed(
            3,
          ),
        );
        const fm = clamp(trk.flame(t)),
          fk = 0.92 + 0.08 * Math.sin(t * 13) * Math.sin(t * 7.1);
        q("fl").setAttribute(
          "transform",
          `scale(${(Math.max(0.01, fm) * fk).toFixed(3)} ${(Math.max(0.01, fm) * (2 - fk)).toFixed(3)})`,
        );
        q("fl").setAttribute("opacity", Math.min(1, fm * 3).toFixed(3));
        q("smk").setAttribute(
          "opacity",
          (fm < 0.5
            ? 0.8 * (1 - fm * 2) * (0.6 + 0.4 * Math.sin(t * 2))
            : 0
          ).toFixed(3),
        );
        const em = clamp(trk.empty(t));
        q("emp").style.opacity = em.toFixed(3);
        q("emp").style.transform =
          `scale(${(1 + 0.05 * (hitAt != null ? pop(t, hitAt, 6) : 0)).toFixed(4)})`;
        q("emp").style.borderColor =
          `rgba(255,77,94,${(0.6 + 0.4 * Math.sin(t * 8)).toFixed(2)})`;
        q("s").style.borderColor =
          em > 0.02
            ? `rgba(255,77,94,${(0.45 + 0.4 * em).toFixed(2)})`
            : "rgba(61,220,132,0.6)";
        const sy = clamp(trk.sync(t));
        q("sy").setAttribute("opacity", sy.toFixed(3));
        q("syt").style.opacity = sy.toFixed(3);
        q("sy").style.strokeDashoffset = (-t * 60).toFixed(1);
        ["pk0", "pk1"].forEach((id, k) => {
          const u = (t * 0.7 + k * 0.5) % 1;
          q(id).setAttribute("cx", (320 * u).toFixed(1));
          q(id).setAttribute("cy", "150");
          q(id).setAttribute(
            "opacity",
            (sy > 0.98 ? Math.sin(u * Math.PI) : 0).toFixed(3),
          );
        });
        const fo = clamp(trk.fail(t));
        q("fo").setAttribute("stroke-dasharray", `${fo.toFixed(3)} 1`);
        q("fot").style.opacity = Math.min(1, fo * 4).toFixed(3);
        const BZ = (u) => {
          const v = 1 - u;
          return {
            x: 3 * v * v * u * 120 + 3 * v * u * u * 230 + u * u * u * 360,
            y:
              v * v * v * 250 +
              3 * v * v * u * 250 +
              3 * v * u * u * 262 +
              u * u * u * 356,
          };
        };
        const pp = BZ(Math.max(0.001, fo)),
          p2 = BZ(Math.max(0, fo - 0.02)),
          ang = (Math.atan2(pp.y - p2.y, pp.x - p2.x) * 180) / Math.PI;
        q("foh").setAttribute("opacity", fo > 0.01 ? "1" : "0");
        q("foh").setAttribute(
          "transform",
          `translate(${pp.x.toFixed(1)} ${pp.y.toFixed(1)}) rotate(${ang.toFixed(1)})`,
        );
      };
    },
  };

  // ---------- the logbook: rows of time, agent, action and reason that write in one by one and scroll ----------
  const LGB_AG = { TRIAGE: "#ffc857", OPS: "#22d3ee", COST: "#3ddc84" };
  X.logbook = {
    css: (p) => `
      .${p}-lgbw { position: relative; border-radius: 26px; background: linear-gradient(180deg, rgba(18,22,34,0.97), rgba(9,11,19,0.97)); border: 2px solid rgba(255,255,255,0.12); box-shadow: 0 30px 80px rgba(0,0,0,0.55); overflow: hidden; box-sizing: border-box; }
      .${p}-lgbh { position: absolute; left: 0; top: 0; right: 0; height: 84px; background: rgba(255,255,255,0.035); border-bottom: 1.5px solid rgba(255,255,255,0.1); }
      .${p}-lgbt { position: absolute; left: 32px; top: 24px; font-family: "JetBrains Mono", monospace; font-size: 26px; color: #f2f3f7; white-space: nowrap; line-height: 36px; display: flex; align-items: center; gap: 14px; }
      .${p}-lgbt i { width: 14px; height: 14px; border-radius: 50%; background: #ff4d5e; display: block; box-shadow: 0 0 10px #ff4d5e; }
      .${p}-lgbc { position: absolute; right: 32px; top: 28px; font-family: "JetBrains Mono", monospace; font-size: 22px; color: #8a90a2; white-space: nowrap; line-height: 30px; }
      .${p}-lgbv { position: absolute; left: 0; top: 96px; right: 0; overflow: hidden; }
      .${p}-lgbl { position: absolute; left: 0; top: 0; right: 0; }
      .${p}-lgbr { position: absolute; left: 18px; right: 18px; height: 58px; border-radius: 12px; font-family: "JetBrains Mono", monospace; font-size: 22px; line-height: 58px; padding-left: 18px; white-space: nowrap; color: #c9ccd8; box-sizing: border-box; opacity: 0; }
      .${p}-lgbr[data-key="1"] { background: rgba(255,77,94,0.14); border: 2px solid rgba(255,77,94,0.75); color: #fff; }
      .${p}-lgbr[data-bad="1"] { color: #ffb3bb; }`,
    markup: (e, p, h) => {
      const W = e.w || 1100,
        rows = e.rows || [],
        vis = e.visible || 9,
        PITCH = 66;
      const H = 96 + vis * PITCH - 8;
      const html = rows
        .map((r, k) => {
          const c1 = r.color
            ? h.color(r.color, "#c9ccd8")
            : LGB_AG[r.agent] || "#c9ccd8";
          return `<div class="${p}-lgbr" data-lr="${k}" ${r.key ? 'data-key="1"' : ""} ${r.bad ? 'data-bad="1"' : ""} style="top:${k * PITCH}px"><span style="color:#8a90a2">${h.esc(r.time)}</span> <span style="color:${c1}">${h.esc(r.agent)}</span> · ${h.esc(r.action)} · <span data-rs style="color:#8a90a2">reason: "${h.esc(r.reason)}"</span></div>`;
        })
        .join("");
      return `<div class="${p}-lgbw" style="width:${W}px;height:${H}px"><div class="${p}-lgbh"><div class="${p}-lgbt"><i></i>${h.esc(e.title || "NIGHT 9 · LOGBOOK")}</div><div class="${p}-lgbc">${h.esc(e.columns || "time · agent · action · reason")}</div></div>
        <div class="${p}-lgbv" style="height:${vis * PITCH - 8}px"><div class="${p}-lgbl" data-ll>${html}</div></div></div>`;
    },
    setup: (node, e, c) => {
      const rows = e.rows || [],
        vis = e.visible || 9,
        PITCH = 66;
      const els = Array.from(node.querySelectorAll("[data-lr]")),
        rss = Array.from(node.querySelectorAll("[data-rs]")),
        list = node.querySelector("[data-ll]");
      const at = rows.map((r, k) => c.T(r.at, c.tIn + 0.6 + k * 0.45));
      const rsAt = e.reasonAt != null ? c.T(e.reasonAt, null) : null;
      return (t) => {
        els.forEach((el, k) => {
          const u = c.tw(t, at[k], at[k] + 0.32, c.E.lin);
          el.style.opacity = u > 0 ? "1" : "0";
          el.style.clipPath = `inset(0 ${((1 - u) * 100).toFixed(1)}% 0 0)`;
        });
        let scr = 0;
        for (let k = vis; k < rows.length; k++)
          scr += c.tw(t, at[k] - 0.1, at[k] + 0.3, c.E.io3);
        list.style.transform = `translateY(${(-scr * PITCH).toFixed(1)}px)`;
        // rows scrolled above the window fade out before they would be cut by its edge
        els.forEach((el, k) => {
          const top = k * PITCH - scr * PITCH;
          if (top < 0) el.style.opacity = "0";
          else if (top < 24 && el.style.opacity !== "0")
            el.style.opacity = Math.min(1, top / 24).toFixed(2);
        });
        const on = rsAt != null ? c.tw(t, rsAt - 0.1, rsAt + 0.4) : 0;
        rss.forEach((r, k) => {
          r.style.color =
            on > 0.5 ? (rows[k].key ? "#ffd0d5" : "#ffc857") : "#8a90a2";
        });
      };
    },
  };

  // ---------- the risk pyramid: tiers that build from the bottom, one can glow ----------
  const PYR_DEF = [
    { name: "MINIMAL", sub: "spam filters, games", color: "#3ddc84" },
    { name: "LIMITED", sub: "chatbots: say it's an AI", color: "#ffc857" },
    { name: "HIGH", sub: "hiring, credit", color: "#ffb020" },
    { name: "BANNED", sub: "", color: "#ff4d5e" },
  ];
  X.pyramid = {
    markup: (e, p, h) => {
      const tiers = e.tiers && e.tiers.length ? e.tiers : PYR_DEF,
        n = tiers.length,
        S = (e.w || 800) / 800;
      const top = 10,
        base = 540,
        cx = 400,
        wTop = 150,
        wBase = 780;
      const yAt = (k) => base - (k * (base - top)) / n,
        wAt = (y) => wTop + ((wBase - wTop) * (y - top)) / (base - top);
      const body = tiers
        .map((ti, k) => {
          const col = h.color(ti.color, PYR_DEF[k % 4].color),
            y0 = yAt(k + 1) + 5,
            y1 = yAt(k) - 5,
            w0 = wAt(y0),
            w1 = wAt(y1),
            cy = (y0 + y1) / 2;
          return `<g data-pt="${k}" opacity="0"><polygon points="${cx - w0 / 2},${y0} ${cx + w0 / 2},${y0} ${cx + w1 / 2},${y1} ${cx - w1 / 2},${y1}" fill="${col}" fill-opacity="0.16" stroke="${col}" stroke-width="3"/>
            <text x="${cx}" y="${(cy + (ti.sub ? 4 : 18)).toFixed(0)}" text-anchor="middle" font-family="Bebas Neue" font-size="${k === n - 1 ? 48 : 54}" fill="${col}" style="opacity:1;white-space:normal">${h.esc(ti.name)}</text>
            ${ti.sub ? `<text x="${cx}" y="${(cy + 40).toFixed(0)}" text-anchor="middle" font-family="DM Sans" font-weight="500" font-size="24" fill="#c9ccd8" style="opacity:1;white-space:normal">${h.esc(ti.sub)}</text>` : ""}</g>`;
        })
        .join("");
      return `<svg width="${Math.round(800 * S)}" height="${Math.round(560 * S)}" viewBox="0 0 800 560" style="overflow:visible" data-layout-allow-overflow>${body}</svg>`;
    },
    setup: (node, e, c) => {
      const tiers = e.tiers && e.tiers.length ? e.tiers : PYR_DEF;
      const gs = Array.from(node.querySelectorAll("[data-pt]"));
      const at = c.T(e.at, c.tIn);
      const ats = tiers.map((ti, k) => c.T(ti.at, at + k * 0.22));
      const gl = e.glow
        ? {
            k: e.glow.tier,
            a: c.T(e.glow.at, at + 1),
            u: e.glow.until != null ? c.T(e.glow.until, null) : null,
          }
        : null;
      return (t) => {
        gs.forEach((g, k) => {
          const q = c.tw(t, ats[k], ats[k] + 0.3, c.E.outBack);
          let glow = 0;
          if (gl && gl.k === k)
            glow =
              c.tw(t, gl.a, gl.a + 0.5) *
              (gl.u != null ? 1 - c.tw(t, gl.u - 0.5, gl.u) : 1);
          g.setAttribute(
            "opacity",
            Math.min(1, Math.max(0, q) * 1.5).toFixed(3),
          );
          g.setAttribute(
            "transform",
            `translate(0 ${((1 - Math.min(1, q)) * 40).toFixed(1)})`,
          );
          g.style.filter =
            glow > 0.01
              ? `drop-shadow(0 0 ${(18 * glow).toFixed(0)}px rgba(255,200,87,0.8))`
              : "none";
        });
      };
    },
  };

  // ---------- the ID badge: a lanyard card with a photo slot, a name and an access strip; it drops in and sways ----------
  X.idbadge = {
    enter: "drop",
    css: (p) => `
      .${p}-idbw { position: relative; transform-origin: 180px 60px; }
      .${p}-idbc { position: absolute; left: 0; top: 60px; width: 360px; height: 420px; border-radius: 26px; background: linear-gradient(180deg, #f2f3f7, #d9dce6); box-shadow: 0 40px 90px rgba(0,0,0,0.6); overflow: hidden; color: #10131c; }
      .${p}-idbn { position: absolute; left: 0; top: 236px; width: 360px; text-align: center; font-family: "Bebas Neue", sans-serif; font-size: 64px; color: #10131c; white-space: nowrap; }
      .${p}-idba { position: absolute; left: 40px; top: 320px; width: 280px; height: 48px; border-radius: 12px; background: #10131c; color: #ffe2a0; display: flex; align-items: center; justify-content: center; font-family: "JetBrains Mono", monospace; font-size: 22px; white-space: nowrap; }`,
    markup: (e, p, h) => {
      const S = e.scale || 1;
      const lan = h.color(e.lanyard, "#ff4d5e");
      return `<div style="position:relative;width:${Math.round(360 * S)}px;height:${Math.round(480 * S)}px"><div class="${p}-idbw" data-idb style="width:360px;height:480px;transform:scale(${S});transform-origin:180px 60px">
        <svg width="360" height="80" viewBox="0 0 360 80" style="position:absolute;left:0;top:0;overflow:visible" data-layout-ignore><path d="M128 -100 L 160 70 M 232 -100 L 200 70" stroke="${lan}" stroke-width="16" stroke-linecap="round"/><rect x="150" y="54" width="60" height="26" rx="6" fill="#b9bfcc"/></svg>
        <div class="${p}-idbc"><svg width="360" height="230" viewBox="0 0 360 230" style="position:absolute;left:0;top:0"><rect x="0" y="0" width="360" height="66" fill="#10131c"/><rect x="150" y="18" width="60" height="12" rx="6" fill="#2a3046"/><circle cx="180" cy="146" r="66" fill="#c8ccd8"/><circle cx="180" cy="128" r="26" fill="#6b7184"/><path d="M136 196 C 140 168, 220 168, 224 196 Z" fill="#6b7184"/></svg>
          <div class="${p}-idbn">${h.esc(e.name || "NEW HIRE")}</div><div class="${p}-idba" data-ida>${h.esc(e.access || "Access: building")}</div></div></div></div>`;
    },
    setup: (node, e, c) => {
      const w = node.querySelector("[data-idb]"),
        ac = node.querySelector("[data-ida]");
      const S = e.scale || 1;
      const then = e.then
        ? { at: c.T(e.then.at, null), text: e.then.text }
        : null;
      return (t) => {
        w.style.transform = `scale(${S}) rotate(${(Math.sin(t * 1.6) * 2.5 * c.tw(t, c.tIn, c.tIn + 0.5)).toFixed(2)}deg)`;
        if (then && t >= then.at && ac.textContent !== then.text)
          ac.textContent = then.text;
        if (then && t < then.at && ac.textContent === then.text)
          ac.textContent = e.access || "Access: building";
      };
    },
  };

  // ---------- the sandbox: a dashed copy of the product where a practice night runs with fake alarms and tickets ----------
  X.sandbox = {
    css: (p) => `
      .${p}-sbxw { position: relative; }
      .${p}-sbxl { position: absolute; left: 30px; top: 22px; font-family: "JetBrains Mono", monospace; font-size: 22px; color: #c9ccd8; white-space: nowrap; line-height: 30px; }
      .${p}-sbxn { position: absolute; right: 26px; top: 16px; height: 44px; padding: 0 18px 0 12px; border-radius: 22px; background: rgba(20,24,44,0.95); border: 1.5px solid rgba(201,204,216,0.5); color: #dfe3ff; font-family: "JetBrains Mono", monospace; font-size: 22px; display: flex; align-items: center; gap: 10px; white-space: nowrap; opacity: 0; }
      .${p}-sbxf { position: absolute; width: 470px; height: 82px; border-radius: 16px; background: rgba(14,18,32,0.96); border: 2px dashed rgba(201,204,216,0.5); opacity: 0; }
      .${p}-sbxf b { position: absolute; left: 80px; top: 10px; font-family: "DM Sans", sans-serif; font-weight: 700; font-size: 26px; color: #f2f3f7; white-space: nowrap; }
      .${p}-sbxf span { position: absolute; left: 80px; top: 44px; font-family: "JetBrains Mono", monospace; font-size: 22px; color: #9aa0b2; white-space: nowrap; }
      .${p}-sbxf em { position: absolute; right: 14px; top: 23px; height: 36px; padding: 0 12px; border-radius: 8px; font-family: "JetBrains Mono", monospace; font-style: normal; font-size: 22px; display: flex; align-items: center; background: rgba(201,204,216,0.14); color: #c9ccd8; }
      .${p}-sbxi { position: absolute; left: 14px; top: 14px; width: 54px; height: 54px; border-radius: 12px; display: flex; align-items: center; justify-content: center; }
      .${p}-sbxd { position: absolute; height: 70px; border-radius: 14px; padding: 6px; box-sizing: border-box; background: repeating-linear-gradient(135deg, #ffb020 0 18px, #14161c 18px 36px); box-shadow: 0 18px 40px rgba(0,0,0,0.5); opacity: 0; transform-origin: 50% 0; }
      .${p}-sbxd div { height: 58px; border-radius: 9px; background: #14161c; display: flex; align-items: center; justify-content: center; gap: 14px; font-family: "Bebas Neue", sans-serif; font-size: 44px; color: #ffd27a; padding: 4px 24px 0; box-sizing: border-box; white-space: nowrap; }
      .${p}-sbxp { position: absolute; width: 330px; height: 92px; border-radius: 26px; background: rgba(10,34,22,0.97); border: 3px solid #3ddc84; box-shadow: 0 0 50px rgba(61,220,132,0.35); display: flex; align-items: center; justify-content: center; gap: 18px; opacity: 0; font-family: "Bebas Neue", sans-serif; font-size: 64px; color: #c9f7dc; padding-top: 6px; box-sizing: border-box; }`,
    markup: (e, p, h) => {
      const W = e.w || 1260,
        H = e.h || 654;
      const bell = `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#ff4d5e" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/></svg>`;
      const tick = `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#ffb020" stroke-width="2.2" stroke-linejoin="round"><path d="M3 7h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4z"/><path d="M14 7v12" stroke-dasharray="2 2"/></svg>`;
      const items = (e.items || [])
        .map(
          (f, k) =>
            `<div class="${p}-sbxf" data-sf="${k}" style="left:${W - 470 - 40}px;top:${130 + k * 100}px"><div class="${p}-sbxi" style="background:${f.kind === "ticket" ? "rgba(255,176,32,0.16)" : "rgba(255,77,94,0.16)"}">${f.kind === "ticket" ? tick : bell}</div><b>${h.esc(f.title)}</b><span>${h.esc(f.sub || "")}</span><em>FAKE</em></div>`,
        )
        .join("");
      const moon = `<svg width="24" height="24" viewBox="0 0 24 24"><path d="M15 3a9 9 0 1 0 6 15A7.5 7.5 0 0 1 15 3z" fill="#dfe3ff"/></svg>`;
      const fire = `<svg width="34" height="34" viewBox="0 0 24 24"><path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3-1-3 0-6 1-9z" fill="#ff4d5e"/></svg>`;
      return `<div class="${p}-sbxw" style="width:${W}px;height:${H}px">
        <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="position:absolute;left:0;top:0;overflow:visible"><rect data-sz x="2" y="2" width="${W - 4}" height="${H - 4}" rx="30" fill="rgba(160,170,210,0.035)" stroke="#c9ccd8" stroke-opacity="0.55" stroke-width="3" stroke-dasharray="18 14"/></svg>
        <div class="${p}-sbxl">${h.esc(e.label || "SANDBOX · A COPY OF GLIMPSE")}</div>
        <div class="${p}-sbxn" data-sn>${moon}${h.esc(e.night || "PRACTICE NIGHT")}</div>
        ${items}
        ${e.pass ? `<div class="${p}-sbxp" data-sp style="left:${(W - 330) / 2}px;top:${H - 130}px">${h.esc(e.pass.text || "✓ PASS")}</div>` : ""}
        ${e.drill ? `<div class="${p}-sbxd" data-sd style="left:${(W - 440) / 2}px;top:-82px;width:440px"><div>${fire}${h.esc(e.drill.text || "DRILL · ROBOTS")}</div></div>` : ""}</div>`;
    },
    setup: (node, e, c) => {
      const $ = (s) => node.querySelector(s);
      const sn = $("[data-sn]"),
        sd = $("[data-sd]"),
        sp = $("[data-sp]");
      const fs = Array.from(node.querySelectorAll("[data-sf]"));
      const nAt = c.T(e.nightAt, c.tIn + 0.4),
        at = (e.items || []).map((f, k) => c.T(f.at, c.tIn + 0.8 + k * 0.6)),
        dAt = e.drill ? c.T(e.drill.at, c.tIn + 2) : 0,
        pAt = e.pass ? c.T(e.pass.at, c.tIn + 3) : 0;
      const pop = (t, t0, k) => (t > t0 ? Math.exp(-(t - t0) * k) : 0);
      return (t) => {
        const q = c.tw(t, nAt, nAt + 0.4, c.E.outBack);
        sn.style.opacity = Math.min(1, Math.max(0, q) * 2).toFixed(3);
        sn.style.transform = `translateY(${((1 - Math.min(1, q)) * -16).toFixed(1)}px)`;
        fs.forEach((f, k) => {
          const a = c.tw(t, at[k], at[k] + 0.4, c.E.outBack);
          f.style.opacity = Math.min(1, Math.max(0, a) * 1.5).toFixed(3);
          f.style.transform = `translateX(${((1 - Math.min(1, a)) * 60).toFixed(1)}px) scale(${(1 + 0.05 * pop(t, at[k] + 0.3, 5)).toFixed(3)})`;
        });
        if (sd) {
          const d = c.tw(t, dAt - 0.25, dAt + 0.35, c.E.outBack);
          sd.style.opacity = Math.min(1, Math.max(0, d) * 2).toFixed(3);
          sd.style.transform = `translateY(${((1 - Math.min(1, d)) * -50 + 128).toFixed(1)}px) rotate(${(Math.sin((t - dAt) * 6) * 4 * pop(t, dAt, 1.6)).toFixed(2)}deg)`;
        }
        if (sp) {
          const a = c.tw(t, pAt, pAt + 0.4, c.E.outBack);
          sp.style.opacity = Math.min(1, Math.max(0, a) * 2).toFixed(3);
          sp.style.transform = `scale(${(0.8 + 0.2 * Math.min(1.05, Math.max(0, a))).toFixed(3)})`;
        }
      };
    },
  };

  // ---------- the hospital corridor at night: doors with light switches, a hazard-striped generator room and a lit ward ----------
  X.hospital = {
    css: (p) => `
      .${p}-hspw { position: relative; width: 1680px; height: 620px; border-radius: 26px; overflow: hidden; border: 2px solid rgba(255,255,255,0.1); box-sizing: border-box; transform-origin: 0 0; }
      .${p}-hsps { position: absolute; left: 0; top: 0; width: 1680px; height: 620px; overflow: visible; }
      .${p}-hspk { position: absolute; left: 24px; top: 8px; font-family: "JetBrains Mono", monospace; font-size: 22px; color: #c9ccd8; white-space: nowrap; line-height: 30px; }
      .${p}-hspd { position: absolute; top: 262px; width: 150px; text-align: center; font-family: "JetBrains Mono", monospace; font-size: 22px; color: #c9ccd8; white-space: nowrap; }
      .${p}-hspg { position: absolute; left: 1140px; top: 150px; width: 200px; text-align: center; font-family: "Bebas Neue", sans-serif; font-size: 34px; line-height: 1; color: #ffe2a0; white-space: nowrap; }
      .${p}-hspg span { display: inline-block; margin-top: 8px; padding: 4px 18px 0; border-radius: 14px; border: 2px solid #ffc857; font-family: "JetBrains Mono", monospace; font-size: 22px; color: #ffe2a0; }`,
    markup: (e, p, h) => {
      const q = `${p}hs${e.__i}`;
      const labels = e.labels || ["HALL", "VENDING", "STORE"];
      const DOORS = [
        { x: 200, w: 150, sw: 370 },
        { x: 520, w: 150, sw: 690 },
        { x: 840, w: 150, sw: 1010 },
        { x: 1140, w: 200, sw: 1362, gen: true },
      ];
      const lampX = (d) => d.x + d.w / 2;
      const S = e.scale || 1;
      const svg = `<defs><linearGradient id="${q}wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2236"/><stop offset="1" stop-color="#121726"/></linearGradient>
          <linearGradient id="${q}cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4d6" stop-opacity="0.32"/><stop offset="1" stop-color="#fff4d6" stop-opacity="0"/></linearGradient>
          <pattern id="${q}hz" width="24" height="24" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="12" height="24" fill="#ffb020"/><rect x="12" width="12" height="24" fill="#14161c"/></pattern></defs>
        <rect width="1680" height="620" fill="url(#${q}wall)"/><rect width="1680" height="40" fill="#0b0e18"/>
        <rect y="540" width="1680" height="80" fill="#0e1220"/><line x1="0" y1="540" x2="1680" y2="540" stroke="#2a3048" stroke-width="4"/>
        ${Array.from({ length: 14 }, (_, k) => `<line x1="${k * 130}" y1="540" x2="${k * 130 - 60}" y2="620" stroke="#1d2236" stroke-width="2"/>`).join("")}
        <rect x="0" y="440" width="1680" height="10" fill="#26304a"/>
        ${DOORS.map(
          (
            d,
            k,
          ) => `<g><path data-cn="${k}" d="M${lampX(d) - 18} 64 L${lampX(d) + 18} 64 L${lampX(d) + 150} 540 L${lampX(d) - 150} 540 Z" fill="url(#${q}cone)"/>
          <rect x="${lampX(d) - 30}" y="40" width="60" height="16" rx="4" fill="#2a3048"/><rect data-lp="${k}" x="${lampX(d) - 24}" y="54" width="48" height="10" rx="5" fill="#fff4d6"/>
          ${d.gen ? `<rect x="${d.x - 8}" y="232" width="${d.w + 16}" height="316" rx="8" fill="url(#${q}hz)"/>` : ""}
          <rect x="${d.x}" y="240" width="${d.w}" height="300" rx="6" fill="${d.gen ? "#20242e" : "#2b3550"}" stroke="#3a4566" stroke-width="3"/>
          <rect x="${d.x + 20}" y="296" width="${d.w - 40}" height="70" rx="6" fill="${d.gen ? "#0c0f16" : "#16203a"}" stroke="#3a4566" stroke-width="2"/>
          <circle cx="${d.x + d.w - 22}" cy="${d.gen ? 410 : 400}" r="7" fill="#8a90a2"/>
          ${d.gen ? `<g transform="translate(${lampX(d)} 330)"><path data-bolt d="M-10 -24 L6 -24 L-2 -4 L12 -4 L-8 26 L-2 4 L-14 4 Z" fill="#ffc857"/></g>` : ""}
          <rect x="${d.sw - 16}" y="370" width="32" height="54" rx="6" fill="#d9dce6" stroke="#8a90a2" stroke-width="2"/><rect data-sw="${k}" x="${d.sw - 7}" y="380" width="14" height="18" rx="3" fill="#3ddc84"/></g>`,
        ).join("")}
        <g><rect x="1400" y="180" width="250" height="250" rx="12" fill="#0b0e18" stroke="#3a4566" stroke-width="4"/><rect data-wlit x="1406" y="186" width="238" height="238" rx="8" fill="#ffe7a8"/>
          ${[0, 1].map((j) => `<g transform="translate(${1430 + j * 112} 330)"><rect width="88" height="30" rx="6" fill="#8a90a2"/><rect x="0" y="-16" width="26" height="18" rx="5" fill="#f2f3f7"/><rect x="6" y="30" width="6" height="50" fill="#5b6383"/><rect x="76" y="30" width="6" height="50" fill="#5b6383"/></g>`).join("")}
          ${[0, 1].map((j) => `<g transform="translate(${1440 + j * 112} 214)"><rect width="66" height="46" rx="5" fill="#0d1018" stroke="#5b6383" stroke-width="2"/><path data-hb="${j}" d="M4 24 h16 l5 -12 l6 24 l5 -12 h26" fill="none" stroke="#22d3ee" stroke-width="3"/></g>`).join("")}
          <rect data-wred x="1406" y="186" width="238" height="238" rx="8" fill="#ff4d5e" opacity="0"/></g>`;
      return `<div style="position:relative;width:${Math.round(1680 * S)}px;height:${Math.round(620 * S)}px"><div class="${p}-hspw" style="transform:scale(${S})"><svg class="${p}-hsps" viewBox="0 0 1680 620">${svg}</svg>
        <div class="${p}-hspk">${h.esc(e.title || "CITY HOSPITAL · NIGHT")}</div>
        ${labels.map((l, i) => `<div class="${p}-hspd" style="left:${[200, 520, 840][i]}px">${h.esc(l)}</div>`).join("")}
        <div class="${p}-hspg" data-hg>${h.esc(e.generator || "BACKUP GENERATOR")}<br><span data-hgi>idle</span></div>
        <div class="${p}-hspd" style="left:1400px;width:250px;top:440px;color:#ffe2a0">${h.esc(e.ward || "WARD 3")}</div></div></div>`;
    },
    setup: (node, e, c) => {
      const $ = (s) => node.querySelector(s);
      const flips = (e.flips || []).map((a) => c.T(a, 1e9));
      while (flips.length < 4) flips.push(1e9);
      const genAt = e.generatorAt != null ? c.T(e.generatorAt, null) : null;
      const alarmAt = e.alarm != null ? c.T(e.alarm, flips[3]) : flips[3];
      const pop = (t, t0, k) => (t > t0 ? Math.exp(-(t - t0) * k) : 0);
      const hg = $("[data-hg]"),
        hgi = $("[data-hgi]"),
        bolt = $("[data-bolt]"),
        wlit = $("[data-wlit]"),
        wred = $("[data-wred]");
      const hb = [0, 1].map((j) => $(`[data-hb="${j}"]`));
      return (t) => {
        flips.forEach((f, k) => {
          const off = t >= f;
          $(`[data-sw="${k}"]`).setAttribute("y", off ? "398" : "380");
          $(`[data-sw="${k}"]`).setAttribute(
            "fill",
            off ? "#5b6383" : "#3ddc84",
          );
          const fl =
            k === 3
              ? off
                ? Math.max(0, 1 - c.tw(t, f, f + 0.3))
                : 1
              : off
                ? 0
                : 1;
          $(`[data-cn="${k}"]`).setAttribute("opacity", fl.toFixed(3));
          $(`[data-lp="${k}"]`).setAttribute(
            "fill",
            off ? "#3a4058" : "#fff4d6",
          );
        });
        bolt.setAttribute("fill", t >= flips[3] ? "#3a4058" : "#ffc857");
        const gw = genAt != null ? c.tw(t, genAt - 0.2, genAt + 0.3) : 0;
        hg.style.filter =
          gw > 0.01
            ? `drop-shadow(0 0 ${(14 * gw).toFixed(0)}px rgba(255,200,87,0.7))`
            : "none";
        hg.style.transform = `scale(${(1 + (genAt != null ? 0.08 * pop(t, genAt, 4) : 0)).toFixed(3)})`;
        const off3 = t >= flips[3];
        hgi.textContent = off3 ? "off" : "idle";
        hgi.style.color = off3 ? "#ffb3bb" : "#ffe2a0";
        hgi.style.borderColor = off3 ? "#ff4d5e" : "#ffc857";
        const a = c.tw(t, alarmAt, alarmAt + 0.4);
        wlit.setAttribute("opacity", (1 - 0.7 * a).toFixed(3));
        wred.setAttribute(
          "opacity",
          (a * (0.45 + 0.2 * Math.sin(t * 9))).toFixed(3),
        );
        hb.forEach((b) => {
          b.setAttribute("stroke", a > 0.5 ? "#ff4d5e" : "#22d3ee");
          b.setAttribute(
            "d",
            a > 0.5
              ? "M4 24 h16 l5 -4 l6 8 l5 -4 h26"
              : "M4 24 h16 l5 -12 l6 24 l5 -12 h26",
          );
        });
      };
    },
  };

  // ---------- S2E12 props: the buyer's tower, a call, the due-diligence clipboard, an exhibit, the orchard, a passport, home-screen tiles and a pie coin ----------
  {
    const cl = (v) => Math.min(1, Math.max(0, v));
    const ob = (v) => Math.min(1, Math.max(0, v) * 2);
    const pop = (t, t0, k) => (t > t0 ? Math.exp(-(t - t0) * k) : 0);
    const rng = (seed) => {
      let s = seed || 1;
      return () => (s = (s * 16807) % 2147483647) / 2147483647;
    };
    const f1 = (v) => (+v).toFixed(1);

    // A grey glass skyscraper, never a logo: tapered body, antenna with a red tip lamp, lit windows (data-tw).
    const towerSvg = (id, w, h, seed) => {
      const top = h * 0.1,
        x0 = w * 0.22,
        x1 = w * 0.78,
        xb0 = w * 0.14,
        xb1 = w * 0.86,
        rr = rng(seed || 77);
      let s = `<defs><linearGradient id="${id}-g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5b6276"/><stop offset="0.45" stop-color="#2c3142"/><stop offset="0.55" stop-color="#3a4054"/><stop offset="1" stop-color="#1a1e2a"/></linearGradient>
        <linearGradient id="${id}-r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="rgba(255,255,255,0.28)"/><stop offset="0.4" stop-color="rgba(255,255,255,0)"/></linearGradient></defs>
        <line x1="${w / 2}" y1="0" x2="${w / 2}" y2="${f1(top)}" stroke="#7d8496" stroke-width="4"/><circle cx="${w / 2}" cy="4" r="14" fill="#ff4d5e" opacity="0.25" data-lg/><circle data-led cx="${w / 2}" cy="4" r="6" fill="#ff4d5e"/>
        <path d="M${f1(x0)} ${f1(top)} L${f1(x1)} ${f1(top)} L${f1(xb1)} ${h} L${f1(xb0)} ${h} Z" fill="url(#${id}-g)" stroke="#8a91a6" stroke-width="2"/>`;
      for (let y = top + 18; y < h - 10; y += 22) {
        const u = (y - top) / (h - top),
          a = x0 + (xb0 - x0) * u,
          b = x1 + (xb1 - x1) * u;
        s += `<line x1="${f1(a)}" y1="${f1(y)}" x2="${f1(b)}" y2="${f1(y)}" stroke="rgba(200,210,235,0.16)" stroke-width="1.5"/>`;
        for (let k = 1; k < 6; k++)
          if (rr() < 0.22) {
            const xx = a + (b - a) * (k / 6) - 6;
            s += `<rect data-tw x="${f1(xx)}" y="${f1(y + 4)}" width="12" height="12" fill="#ffe2a0" opacity="0.5"/>`;
          }
      }
      for (let k = 1; k < 6; k++)
        s += `<line x1="${f1(x0 + ((x1 - x0) * k) / 6)}" y1="${f1(top)}" x2="${f1(xb0 + ((xb1 - xb0) * k) / 6)}" y2="${h}" stroke="rgba(200,210,235,0.12)" stroke-width="1.5"/>`;
      return `${s}<path d="M${f1(x0)} ${f1(top)} L${f1(w * 0.5)} ${f1(top)} L${f1(w * 0.32)} ${h} L${f1(xb0)} ${h} Z" fill="url(#${id}-r)"/>`;
    };

    X.tower = {
      css: (p) => `
        .${p}-twrw { position: relative; }
        .${p}-twrl { position: absolute; left: 0; right: 0; bottom: -58px; text-align: center; font-family: "JetBrains Mono", monospace; font-size: 22px; letter-spacing: 0.14em; color: #c9ccd8; white-space: nowrap; }`,
      markup: (e, p, h) => {
        const w = e.w || 240,
          ht = e.h || 580;
        return `<div class="${p}-twrw" style="width:${w}px;height:${ht}px"><svg width="${w}" height="${ht}" viewBox="0 0 ${w} ${ht}" style="overflow:visible" data-layout-ignore>
          <circle cx="${w / 2}" cy="${ht * 0.55}" r="${Math.round(ht * 0.42)}" fill="rgba(180,190,220,0.06)" style="filter:blur(20px)"/>${towerSvg(`${p}twr${e.__i}`, w, ht, e.seed)}</svg>
          ${e.label ? `<div class="${p}-twrl">${h.esc(e.label)}</div>` : ""}</div>`;
      },
      setup: (node, e) => {
        const wins = Array.from(node.querySelectorAll("[data-tw]")),
          led = node.querySelector("[data-led]"),
          lg = node.querySelector("[data-lg]");
        return (t) => {
          if (e.flicker !== false)
            wins.forEach((w, k) =>
              w.setAttribute(
                "opacity",
                (
                  0.25 +
                  0.5 * (Math.sin(t * 0.7 + k * 1.9) > 0.2 ? 1 : 0.3)
                ).toFixed(2),
              ),
            );
          const b = 0.3 + 0.7 * (Math.sin(t * 3) > 0 ? 1 : 0.2);
          led.setAttribute("opacity", b.toFixed(2));
          lg.setAttribute("opacity", (0.3 * b).toFixed(2));
        };
      },
    };

    // A phone call that ends: avatar with the buyer's tower, a name, a timer counting up to `to`, then
    // "CALL ENDED" and a greyed red button.
    X.call = {
      css: (p) => `
        .${p}-cald { position: relative; width: 320px; height: 640px; border-radius: 46px; background: linear-gradient(180deg, #1a1d33, #0b0d19); border: 3px solid #3a3f52; box-shadow: 0 40px 90px rgba(0,0,0,0.6); overflow: hidden; box-sizing: border-box; }
        .${p}-caldb { position: absolute; inset: 0; background: radial-gradient(ellipse 80% 50% at 50% 24%, rgba(34,211,238,0.16), rgba(0,0,0,0)); }
        .${p}-caldr { position: absolute; left: 88px; top: 70px; width: 140px; height: 140px; border-radius: 50%; border: 3px solid rgba(34,211,238,0.6); opacity: 0; box-sizing: border-box; }
        .${p}-calda { position: absolute; left: 88px; top: 70px; width: 140px; height: 140px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #3a4156, #181b2b 80%); border: 3px solid #5b6276; box-sizing: border-box; overflow: hidden; }
        .${p}-caldn { position: absolute; left: 0; right: 0; top: 240px; text-align: center; font-family: "Bebas Neue", sans-serif; font-size: 56px; color: #fff; white-space: nowrap; }
        .${p}-calds { position: absolute; left: 0; right: 0; top: 308px; text-align: center; font-family: "JetBrains Mono", monospace; font-size: 22px; color: #9aa0b2; white-space: nowrap; }
        .${p}-caldt { position: absolute; left: 0; right: 0; top: 346px; text-align: center; font-family: "Bebas Neue", sans-serif; font-size: 84px; color: #fff; white-space: nowrap; }
        .${p}-caldx { position: absolute; left: 0; right: 0; top: 448px; text-align: center; font-family: "JetBrains Mono", monospace; font-size: 24px; letter-spacing: 0.12em; color: #ff8a96; white-space: nowrap; opacity: 0; }
        .${p}-calde { position: absolute; left: 110px; top: 508px; width: 96px; height: 96px; border-radius: 50%; background: #e0334a; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 40px rgba(224,51,74,0.5); }`,
      markup: (e, p, h) => {
        const id = `${p}cal${e.__i}`;
        const av =
          !e.avatar || e.avatar === "tower"
            ? `<svg width="140" height="140" viewBox="0 0 140 140"><g transform="translate(34 12) scale(0.26)">${towerSvg(id, 280, 480, 77).replace(/data-tw|data-led|data-lg/g, "data-x")}</g></svg>`
            : `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;color:#c9ccd8">${h.icon(e.avatar, 70, 1.6)}</div>`;
        return `<div class="${p}-cald"><div class="${p}-caldb"></div><div class="${p}-caldr" data-ring></div><div class="${p}-calda">${av}</div>
          <div class="${p}-caldn">${h.esc(e.name || "THE BUYER")}</div><div class="${p}-calds" data-st>on a call</div><div class="${p}-caldt" data-tm>19:52</div>
          <div class="${p}-caldx" data-ex>${h.esc(e.endedLabel || "CALL ENDED")}</div>
          <div class="${p}-calde" data-btn><svg width="46" height="46" viewBox="0 0 24 24"><path d="M3 14.5c5-4.6 13-4.6 18 0l-2.4 2.6-3.6-1.4v-2.4a12 12 0 0 0-6 0v2.4l-3.6 1.4z" fill="#fff"/></svg></div></div>`;
      },
      setup: (node, e, c) => {
        const $ = (s) => node.querySelector(s);
        const ring = $("[data-ring]"),
          st = $("[data-st]"),
          tm = $("[data-tm]"),
          ex = $("[data-ex]"),
          btn = $("[data-btn]"),
          bd = node.firstElementChild;
        const from = e.from != null ? e.from : 1192,
          to = e.to != null ? e.to : 1200;
        const endAt = c.T(e.ended, c.tIn + 2);
        return (t) => {
          const u = cl((t - c.tIn) / Math.max(0.1, endAt - c.tIn)),
            s = Math.round(from + (to - from) * u);
          const txt = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
          if (tm.textContent !== txt) tm.textContent = txt;
          const done = c.tw(t, endAt, endAt + 0.25);
          tm.style.color = done > 0.5 ? "#ff8a96" : "#fff";
          const stx = done > 0.5 ? e.status || "20 minutes" : "on a call";
          if (st.textContent !== stx) st.textContent = stx;
          ex.style.opacity = done.toFixed(3);
          btn.style.filter =
            done > 0.5 ? "grayscale(0.7) brightness(0.6)" : "none";
          bd.style.filter = done > 0.5 ? "brightness(0.7)" : "none";
          const ph = (t * 0.9) % 1;
          ring.style.opacity = (done > 0.5 ? 0 : 0.7 * (1 - ph)).toFixed(3);
          ring.style.transform = `scale(${(1 + 0.5 * ph).toFixed(3)})`;
        };
      },
    };

    // The due-diligence clipboard: grey board with a metal clip, a count "n / 214" with a bar, and the
    // question being asked with a checkbox that ticks on a beat. `size: "full"` lists every question as a row.
    X.clipboard = {
      css: (p) => `
        .${p}-cbd { position: relative; }
        .${p}-cbdb { position: absolute; inset: 0; border-radius: 26px; background: linear-gradient(180deg, #2a2f3e, #171b26); border: 1.5px solid rgba(255,255,255,0.12); box-shadow: 0 40px 90px rgba(0,0,0,0.6); }
        .${p}-cbdc { position: absolute; left: 50%; top: -18px; border-radius: 12px; background: linear-gradient(180deg, #d9dde8, #8a91a6); box-shadow: 0 6px 14px rgba(0,0,0,0.5); }
        .${p}-cbdc i { position: absolute; top: 12px; height: 14px; border-radius: 7px; background: #3a4052; }
        .${p}-cbdp { position: absolute; border-radius: 10px; background: linear-gradient(180deg, #f4f5f9, #e4e7ef); overflow: hidden; color: #141826; }
        .${p}-cbdh { position: absolute; white-space: nowrap; color: #141826; }
        .${p}-cbdn { position: absolute; white-space: nowrap; color: #141826; font-family: "Bebas Neue", sans-serif; line-height: 0.9; }
        .${p}-cbdn small { color: #6a7084; }
        .${p}-cbdg { position: absolute; border-radius: 5px; background: #d3d7e2; overflow: hidden; }
        .${p}-cbdg i { position: absolute; left: 0; top: 0; bottom: 0; width: 100%; background: linear-gradient(90deg, #1fae5c, #3ddc84); transform-origin: 0 50%; transform: scaleX(0); display: block; }
        .${p}-cbdw { position: absolute; left: 0; right: 0; bottom: 0; overflow: hidden; }
        .${p}-cbdr { position: absolute; left: 0; right: 0; height: 84px; }
        .${p}-cbdx { position: absolute; left: 20px; top: 12px; width: 34px; height: 34px; border-radius: 9px; border: 3px solid #9aa0b2; background: #fff; box-sizing: border-box; }
        .${p}-cbdx svg { position: absolute; left: -3px; top: -5px; width: 38px; height: 38px; overflow: visible; }
        .${p}-cbdq { position: absolute; left: 70px; top: 10px; font-family: "DM Sans", sans-serif; font-weight: 600; color: #141826; white-space: nowrap; }
        .${p}-cbdt { position: absolute; left: 70px; top: 50px; height: 28px; padding: 0 10px; border-radius: 8px; background: #10233a; color: #9beeff; font-family: "JetBrains Mono", monospace; font-size: 20px; line-height: 28px; white-space: nowrap; }
        .${p}-cbdy { position: absolute; right: -22px; top: -22px; height: 40px; padding: 0 16px; border-radius: 20px; background: #ffc857; color: #2a1a00; font-family: "JetBrains Mono", monospace; font-weight: 700; font-size: 18px; letter-spacing: 0.1em; display: flex; align-items: center; white-space: nowrap; box-shadow: 0 8px 20px rgba(0,0,0,0.4); opacity: 0; }`,
      markup: (e, p, h) => {
        const full = e.size === "full",
          W = e.w || (full ? 640 : 460),
          H = e.h || (full ? 740 : 250);
        const L = full
          ? {
              pt: 46,
              pl: 22,
              h1: "font-size:54px;font-family:'Bebas Neue',sans-serif;line-height:0.9;left:26px;top:20px",
              n: "right:26px;top:22px;font-size:64px",
              bar: "left:28px;right:28px;top:122px;height:10px",
              win: 146,
              qf: 28,
              cw: 180,
              ch: 56,
            }
          : {
              pt: 36,
              pl: 16,
              h1: "font-size:22px;font-family:'JetBrains Mono',monospace;letter-spacing:0.14em;left:22px;top:18px",
              n: "left:22px;top:48px;font-size:72px",
              bar: "left:22px;right:22px;top:118px;height:8px",
              win: 132,
              qf: 24,
              cw: 130,
              ch: 44,
            };
        const items = e.items || [];
        const rows = items
          .map(
            (
              it,
              i,
            ) => `<div class="${p}-cbdr" data-row="${i}" style="top:${i * 84}px;opacity:0"><div class="${p}-cbdx" data-bx="${i}"><svg viewBox="0 0 38 38"><path data-tk="${i}" pathLength="1" stroke-dasharray="0 1" d="M7 19 L 16 28 L 33 6" fill="none" stroke="#1fae5c" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" opacity="0"/></svg></div>
              <div class="${p}-cbdq" style="font-size:${L.qf}px;width:${full ? 500 : 340}px${full ? "" : ";left:68px;top:8px"}">${h.esc(it.text)}</div>${full && it.tag ? `<div class="${p}-cbdt">${h.esc(it.tag)}</div>` : ""}</div>`,
          )
          .join("");
        return `<div class="${p}-cbd" style="width:${W}px;height:${H}px"><div class="${p}-cbdb"></div>
          <div class="${p}-cbdc" style="width:${L.cw}px;height:${L.ch}px;margin-left:${-L.cw / 2}px"><i style="left:${L.cw / 2 - 24}px;width:48px"></i></div>
          <div class="${p}-cbdp" style="left:${L.pl}px;right:${L.pl}px;top:${L.pt}px;bottom:${L.pl}px">
            <div class="${p}-cbdh" style="${L.h1}">${h.esc(e.label || "DUE DILIGENCE")}</div>
            ${full ? `<div class="${p}-cbdh" style="left:28px;top:84px;font-family:'JetBrains Mono',monospace;font-size:22px;color:#5a6074">${e.total || 214} questions</div>` : ""}
            <div class="${p}-cbdn" style="${L.n}"><span data-n>0</span><small style="font-size:${full ? 34 : 30}px"> / ${e.total || 214}</small></div>
            <div class="${p}-cbdg" style="${L.bar}"><i data-bar></i></div>
            <div class="${p}-cbdw" style="top:${L.win}px"><div data-rows style="position:absolute;left:0;right:0;top:0">${rows}</div></div></div>
          ${e.copy ? `<div class="${p}-cbdy" data-copy>${h.esc(e.copy)}</div>` : ""}</div>`;
      },
      setup: (node, e, c) => {
        const $ = (s) => node.querySelector(s);
        const full = e.size === "full",
          total = e.total || 214;
        const items = (e.items || []).map((it, i) => {
          const at = c.T(it.at, c.tIn + 0.3 + i * 1.2);
          return { at, tick: c.T(it.tick, at + 0.9) };
        });
        const cnt = e.count || {};
        const c0 = cnt.from || 0,
          c1 = cnt.value != null ? cnt.value : c0,
          ca = c.T(cnt.at, c.tIn + 0.3),
          cu = c.T(cnt.until, ca + 1.2);
        const copyAt = e.copy ? c.T(e.copyAt, c.tIn + 0.6) : 0;
        const nEl = $("[data-n]"),
          bar = $("[data-bar]"),
          rowsEl = $("[data-rows]"),
          cp = $("[data-copy]");
        const rows = items.map((_, i) => ({
          row: $(`[data-row="${i}"]`),
          bx: $(`[data-bx="${i}"]`),
          tk: $(`[data-tk="${i}"]`),
        }));
        return (t) => {
          const n = Math.round(c0 + (c1 - c0) * c.tw(t, ca, cu, c.E.out3));
          if (nEl.textContent !== String(n)) nEl.textContent = String(n);
          bar.style.transform = `scaleX(${cl(n / total).toFixed(4)})`;
          nEl.parentNode.style.transform = `scale(${(1 + 0.08 * pop(t, cu, 5) * (c1 !== c0 ? 1 : 0)).toFixed(4)})`;
          nEl.parentNode.style.transformOrigin = full ? "100% 50%" : "0 50%";
          let cur = 0;
          items.forEach((it, i) => {
            if (i > 0) cur += cl((t - it.at) / 0.35);
          });
          rowsEl.style.transform = `translateY(${(-(full ? Math.max(0, cur - 5) : cur) * 84).toFixed(1)}px)`;
          rows.forEach((r, i) => {
            const tk = cl((t - items[i].tick) / 0.35);
            r.tk.setAttribute("stroke-dasharray", `${tk.toFixed(3)} 1`);
            r.tk.setAttribute("opacity", tk > 0.01 ? "1" : "0");
            r.bx.style.borderColor = tk > 0.5 ? "#1fae5c" : "#9aa0b2";
            r.bx.style.background = tk > 0.5 ? "#dff7e9" : "#fff";
            r.row.style.opacity = (
              full
                ? i === 0
                  ? 1
                  : cl((t - items[i].at) / 0.3)
                : cl(1 - Math.abs(cur - i) * 1.5)
            ).toFixed(3);
          });
          if (cp) {
            const a = c.tw(t, copyAt, copyAt + 0.3, c.E.outBack);
            cp.style.opacity = ob(a).toFixed(3);
            cp.style.transform = `rotate(6deg) scale(${(0.7 + 0.3 * Math.min(1.05, Math.max(0, a))).toFixed(3)})`;
          }
        };
      },
    };

    // An exhibit: a labelled dark-glass drawer that slides open and pours a cone of cyan light, raising a
    // miniature of the episode (a tiny screen with an icon) into the beam. Several `items` stand side by side.
    X.exhibit = {
      css: (p) => `
        .${p}-exbt { position: relative; transform-origin: 0 0; }
        .${p}-exbs { position: absolute; width: 300px; height: 104px; }
        .${p}-exbl { position: absolute; left: 20px; top: -300px; width: 260px; height: 300px; transform-origin: 50% 100%; opacity: 0; background: linear-gradient(0deg, rgba(34,211,238,0.36), rgba(34,211,238,0.10) 50%, rgba(34,211,238,0)); clip-path: polygon(14% 100%, 86% 100%, 100% 0%, 0% 0%); filter: blur(3px); }
        .${p}-exbo { position: absolute; inset: 0; border-radius: 10px; background: linear-gradient(180deg, #02030a, #070a16); box-shadow: inset 0 6px 16px rgba(0,0,0,0.9), inset 0 0 0 1px rgba(143,176,255,0.12); overflow: hidden; }
        .${p}-exbo i { position: absolute; left: 10%; right: 10%; top: 4px; height: 70px; border-radius: 50%; background: radial-gradient(closest-side, rgba(150,240,255,0.95), rgba(34,211,238,0.35) 55%, rgba(34,211,238,0)); filter: blur(6px); opacity: 0; display: block; }
        .${p}-exbf { position: absolute; inset: 0; border-radius: 10px; overflow: hidden; background: linear-gradient(180deg, rgba(34,46,78,0.92), rgba(12,17,32,0.96) 55%, rgba(8,11,22,0.98)); border: 1.5px solid rgba(150,190,255,0.28); box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 10px 24px rgba(0,0,0,0.5); }
        .${p}-exbe { position: absolute; left: 18px; top: 12px; font-family: "Bebas Neue", sans-serif; font-size: 38px; color: #e6f0ff; white-space: nowrap; letter-spacing: 0.04em; }
        .${p}-exbn { position: absolute; left: 18px; top: 60px; font-family: "JetBrains Mono", monospace; font-size: 22px; color: #9fb7d6; white-space: nowrap; }
        .${p}-exbh { position: absolute; right: 18px; top: 38px; width: 38px; height: 12px; border-radius: 6px; background: linear-gradient(180deg, #9aa6c2, #4a536b); box-shadow: 0 2px 4px rgba(0,0,0,0.6); }
        .${p}-exbd { position: absolute; right: 22px; top: 16px; width: 8px; height: 8px; border-radius: 50%; background: #22d3ee; box-shadow: 0 0 8px #22d3ee; opacity: 0.35; }
        .${p}-exbm { position: absolute; left: 70px; top: 0; width: 160px; height: 100px; border-radius: 12px; overflow: hidden; border: 2px solid rgba(150,240,255,0.7); background: linear-gradient(135deg, #17325a, #0c1630 70%); box-shadow: 0 0 40px rgba(34,211,238,0.5); opacity: 0; display: flex; align-items: center; justify-content: center; color: #9beeff; }
        .${p}-exbm b { position: absolute; left: 10px; bottom: 8px; width: 90px; height: 8px; border-radius: 4px; background: rgba(155,238,255,0.35); }
        .${p}-exbm em { position: absolute; left: 10px; bottom: 22px; width: 60px; height: 8px; border-radius: 4px; background: rgba(155,238,255,0.2); }`,
      markup: (e, p, h) => {
        const S = e.scale || 1.3,
          items = e.items || [],
          n = Math.max(1, items.length),
          gap = e.gap != null ? e.gap : 60,
          W = n * 300 + (n - 1) * gap,
          H = 360;
        const one = (
          it,
          k,
        ) => `<div class="${p}-exbs" style="left:${k * (300 + gap)}px;top:${H - 104}px" data-ex="${k}">
            <div class="${p}-exbl" data-lt></div><div class="${p}-exbm" data-mini style="top:-130px">${h.icon(it.icon || "folder", 48, 1.5)}<em></em><b></b></div>
            <div class="${p}-exbo"><i data-in></i></div>
            <div class="${p}-exbf" data-face><div class="${p}-exbe">${h.esc(it.code)}</div><div class="${p}-exbn">${h.esc(it.title || "")}</div><div class="${p}-exbh"></div><div class="${p}-exbd" data-led></div></div></div>`;
        return `<div style="position:relative;width:${Math.round(W * S)}px;height:${Math.round(H * S)}px"><div class="${p}-exbt" style="width:${W}px;height:${H}px;transform:scale(${S})">${items.map(one).join("")}</div></div>`;
      },
      setup: (node, e, c) => {
        const items = (e.items || []).map((it, k) => ({
          at: c.T(it.at, c.tIn + 0.3 + k * 0.5),
          out: it.out != null ? c.T(it.out, null) : null,
          els: {
            lt: node.querySelector(`[data-ex="${k}"] [data-lt]`),
            mini: node.querySelector(`[data-ex="${k}"] [data-mini]`),
            face: node.querySelector(`[data-ex="${k}"] [data-face]`),
            inn: node.querySelector(`[data-ex="${k}"] [data-in]`),
            led: node.querySelector(`[data-ex="${k}"] [data-led]`),
          },
        }));
        return (t) => {
          items.forEach((it, k) => {
            const o = c.tw(t, it.at, it.at + 0.5, c.E.outBack),
              op = Math.min(1, Math.max(0, o)),
              r = c.tw(t, it.at + 0.25, it.at + 0.95, c.E.out3),
              ph = Math.sin(t * 2.2 + k);
            const { lt, mini, face, inn, led } = it.els;
            face.style.transform = `translateY(${(op * 58).toFixed(1)}px) scale(${(1 + 0.07 * op).toFixed(4)})`;
            face.style.borderColor = `rgba(${Math.round(150 - 116 * op)},${Math.round(190 + 21 * op)},${Math.round(255 - 17 * op)},${(0.28 + 0.6 * op).toFixed(2)})`;
            face.style.boxShadow = `inset 0 1px 0 rgba(255,255,255,0.18), 0 ${(10 + 20 * op).toFixed(0)}px ${(24 + 30 * op).toFixed(0)}px rgba(0,0,0,0.6), 0 0 ${(30 * op).toFixed(0)}px rgba(34,211,238,${(0.35 * op).toFixed(2)})`;
            inn.style.opacity = op.toFixed(3);
            lt.style.opacity = (
              op *
              (0.85 + 0.15 * Math.sin(t * 3 + k))
            ).toFixed(3);
            lt.style.transform = `scaleY(${(0.2 + 0.8 * op).toFixed(3)})`;
            led.style.opacity = (0.35 + 0.65 * op).toFixed(3);
            mini.style.opacity = ob(r).toFixed(3);
            mini.style.transform = `translateY(${((1 - r) * 100 + ph * 5).toFixed(1)}px) scale(${(0.5 + 0.5 * r).toFixed(3)}) rotate(${(ph * 1.2).toFixed(2)}deg)`;
          });
        };
      },
    };

    // The orchard (S2E12): a night orchard in frame pixels. A wicker basket of this year's apples, four
    // trees (users, growth, coming back, the team), saplings, three team avatars with a lantern, a hanging
    // price sign. Beats: basket, users, growth, back, team, wind, sign. Put it on `layer: "world"` to let
    // the camera push into the basket and pull back out to the whole orchard.
    X.orchard = {
      absolute: true,
      css: (p) => `
        .${p}-orcw { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; }
        .${p}-orcs { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; overflow: visible; }
        .${p}-orcb { position: absolute; left: 140px; top: 540px; width: 220px; height: 48px; border-radius: 24px; background: rgba(8,10,20,0.92); border: 2px solid #ff6b5e; color: #ffd0c8; font-family: "Bebas Neue", sans-serif; font-size: 30px; display: flex; align-items: center; justify-content: center; white-space: nowrap; padding-top: 4px; box-sizing: border-box; opacity: 0; }
        .${p}-orct { position: absolute; width: 340px; text-align: center; opacity: 0; white-space: nowrap; }
        .${p}-orct b { display: inline-flex; align-items: center; height: 52px; padding: 4px 18px 0; box-sizing: border-box; border-radius: 14px; background: rgba(8,12,18,0.94); border: 2px solid #3ddc84; color: #c9f7dc; font-family: "Bebas Neue", sans-serif; font-weight: 400; font-size: 36px; box-shadow: 0 0 24px rgba(61,220,132,0.3); }
        .${p}-orct span { display: block; margin-top: 8px; font-family: "JetBrains Mono", monospace; font-size: 22px; color: #c9ccd8; }
        .${p}-orcg { position: absolute; width: 360px; height: 150px; transform-origin: 180px 0; opacity: 0; }
        .${p}-orcq { position: absolute; left: 30px; top: 40px; width: 300px; height: 100px; border-radius: 16px; background: linear-gradient(180deg, #fff6d6, #ffd27a); color: #4a3000; box-shadow: 0 16px 40px rgba(0,0,0,0.5); }
        .${p}-orcq b { position: absolute; left: 0; top: 4px; width: 300px; text-align: center; font-family: "Bebas Neue", sans-serif; font-weight: 400; font-size: 54px; line-height: 0.9; padding-top: 6px; }
        .${p}-orcq span { position: absolute; left: 0; top: 68px; width: 300px; text-align: center; font-family: "DM Sans", sans-serif; font-size: 22px; }`,
      markup: (e, p, h) => {
        const q = `${p}orc${e.__i}`,
          GY = e.ground || 770,
          TX = [600, 920, 1240, 1590],
          r = rng(12);
        const crown = (rr, n, seed, c0, c1) => {
          const g = rng(seed);
          let s = "";
          for (let k = 0; k < n; k++) {
            const a = (k / n) * Math.PI * 2,
              d = rr * (0.42 + g() * 0.18),
              cr = rr * (0.5 + g() * 0.16);
            s += `<circle cx="${f1(Math.cos(a) * d)}" cy="${f1(Math.sin(a) * d * 0.8)}" r="${f1(cr)}" fill="${k % 2 ? c0 : c1}"/>`;
          }
          return `${s}<circle r="${f1(rr * 0.62)}" fill="${c1}"/><circle cx="${f1(-rr * 0.25)}" cy="${f1(-rr * 0.3)}" r="${f1(rr * 0.35)}" fill="#4fb87a" opacity="0.35"/>`;
        };
        const apple = (x, y, id, s) =>
          `<g transform="translate(${f1(x)} ${f1(y)})"><g data-ap="${id}"><circle r="${f1(11 * s)}" fill="#ff5b4f"/><circle cx="${f1(-3.5 * s)}" cy="${f1(-3.5 * s)}" r="${f1(3.4 * s)}" fill="#ffd0c8" opacity="0.8"/><path d="M0 ${f1(-10 * s)} q 2 -6 6 -7" stroke="#5a3a1a" stroke-width="2.5" fill="none"/></g></g>`;
        const AP = TX.map((_, i) => {
          const g = rng(300 + i);
          return Array.from({ length: 16 }, () => {
            const a = g() * Math.PI * 2,
              d = Math.sqrt(g()) * 86;
            return { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.72, o: g() };
          });
        });
        const tree = (
          i,
        ) => `<g transform="translate(${TX[i]} ${GY})"><g data-ts="${i}">
          <path d="M-14 0 C -12 -60, -18 -120, -6 -176 L 8 -176 C 16 -120, 12 -60, 16 0 Z" fill="#4a3424"/><path d="M-4 -120 C -30 -150, -50 -160, -70 -190" stroke="#4a3424" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M4 -140 C 30 -165, 50 -175, 70 -205" stroke="#4a3424" stroke-width="11" fill="none" stroke-linecap="round"/>
          <circle data-th="${i}" cy="-290" r="170" fill="#3ddc84" opacity="0" style="filter:blur(30px)"/>
          <g transform="translate(0 -290)">${crown(122, 7, 40 + i, "#1d6b45", "#24804f")}${AP[i].map((a, k) => apple(a.x, a.y, `${i}-${k}`, 1)).join("")}</g></g></g>`;
        let back = "";
        for (let k = -12; k < 40; k++) {
          const x = -40 + k * 78 + r() * 30,
            hh = 120 + r() * 80,
            rr = 46 + r() * 26;
          back += `<g transform="translate(${x.toFixed(0)} ${GY - 40})" opacity="${(0.55 + r() * 0.3).toFixed(2)}"><rect x="-5" y="${f1(-hh * 0.6)}" width="10" height="${f1(hh * 0.6)}" fill="#151a26"/><circle cy="${f1(-hh * 0.75)}" r="${rr.toFixed(0)}" fill="#12203a"/><circle cx="${f1(rr * 0.5)}" cy="${f1(-hh * 0.6)}" r="${(rr * 0.7).toFixed(0)}" fill="#12203a"/></g>`;
        }
        const SAP = [
          [-150, 8],
          [150, 4],
          [-240, 14],
          [240, 10],
        ];
        const AV = [
          ["DA", "#4f8cff"],
          ["MI", "#ffc857"],
          ["JO", "#ff5c8a"],
        ];
        const labels = e.labels || [
          ["USERS", "people who use it"],
          ["GROWTH", "how fast they grow"],
          ["COMING BACK", "week after week"],
          ["THE TEAM", "survives what’s next"],
        ];
        return `<div class="${p}-orcw"><svg class="${p}-orcs" viewBox="0 0 1920 1080" data-layout-ignore><defs><linearGradient id="${q}-hl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16243a"/><stop offset="1" stop-color="#0a0e1c"/></linearGradient>
            <linearGradient id="${q}-bk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b98a52"/><stop offset="1" stop-color="#6e4a26"/></linearGradient></defs>
          ${back}
          <path d="M-1200 ${GY - 20} L-60 ${GY - 20} Q 500 ${GY - 70} 960 ${GY - 30} T 1980 ${GY - 40} L3100 ${GY - 40} L3100 1500 L-1200 1500 Z" fill="url(#${q}-hl)"/>
          <path d="M-1200 ${GY - 20} L-60 ${GY - 20} Q 500 ${GY - 70} 960 ${GY - 30} T 1980 ${GY - 40} L3100 ${GY - 40}" fill="none" stroke="rgba(255,159,67,0.35)" stroke-width="3"/>
          ${TX.map((x) => `<ellipse cx="${x}" cy="${GY + 6}" rx="150" ry="16" fill="rgba(0,0,0,0.4)"/>`).join("")}
          ${SAP.map(([dx, sd], k) => `<g transform="translate(${TX[1] + dx} ${GY})"><g data-sp="${k}"><rect x="-3" y="-60" width="6" height="60" fill="#4a3424"/><g transform="translate(0 -74)">${crown(32, 5, 90 + sd, "#1d6b45", "#2a8c57")}</g></g></g>`).join("")}
          ${[0, 1, 2, 3].map(tree).join("")}
          <g data-loop transform="translate(${TX[2]} ${GY - 290})" opacity="0"><circle r="166" fill="none" stroke="#3ddc84" stroke-width="4" stroke-dasharray="14 12" opacity="0.6"/><g data-lpa><path d="M166 0 l -14 -22 l 28 0 Z" fill="#3ddc84"/></g></g>
          <g data-crate transform="translate(${TX[2] + 110} ${GY - 4})" opacity="0"><rect x="-44" y="-40" width="88" height="40" rx="6" fill="#6e4a26" stroke="#b98a52" stroke-width="3"/><path d="M-44 -20 L44 -20" stroke="#b98a52" stroke-width="2"/></g>
          ${AV.map(([n, c], k) => `<g data-av="${k}"><circle r="30" fill="${c}" stroke="#05060b" stroke-width="3"/><text y="10" text-anchor="middle" font-family="Bebas Neue" font-size="30" fill="#06070c" style="opacity:1;white-space:normal">${n}</text><rect x="-22" y="34" width="44" height="40" rx="14" fill="${c}" opacity="0.85"/></g>`).join("")}
          <g data-stake opacity="0"><rect x="${TX[3] + 40}" y="${GY - 190}" width="10" height="190" fill="#b98a52"/><path d="M${TX[3] + 45} ${GY - 160} L${TX[3] + 8} ${GY - 150}" stroke="#c9ccd8" stroke-width="4"/></g>
          <g data-lant transform="translate(${TX[3] + 110} ${GY - 92})" opacity="0"><circle r="40" fill="#ffc857" opacity="0.35" style="filter:blur(10px)"/><rect x="-11" y="-16" width="22" height="30" rx="5" fill="#ffd27a" stroke="#7a5200" stroke-width="2.5"/></g>
          ${[0, 1, 2, 3, 4].map((k) => `<path data-wd="${k}" d="M0 0 q 60 -18 120 0 t 120 0" fill="none" stroke="#c9e8ff" stroke-width="3" stroke-linecap="round" opacity="0"/>`).join("")}
          <g data-bask transform="translate(250 ${GY})" opacity="0"><ellipse cy="8" rx="130" ry="14" fill="rgba(0,0,0,0.45)"/>
            ${Array.from({ length: 9 }, (_, k) => apple(-84 + (k % 5) * 42 + (k >= 5 ? 21 : 0), k >= 5 ? -118 : -96, `b${k}`, 1.5)).join("")}
            <path d="M-120 -90 L120 -90 L96 0 L-96 0 Z" fill="url(#${q}-bk)" stroke="#4a3000" stroke-width="3"/>
            ${[0, 1, 2].map((k) => `<path d="M-112 ${-66 + k * 24} L112 ${-66 + k * 24}" stroke="#4a3000" stroke-width="2" opacity="0.6"/>`).join("")}
            <path d="M-100 -90 Q 0 -200 100 -90" fill="none" stroke="#6e4a26" stroke-width="10"/></g></svg>
          <div class="${p}-orcb" data-bl style="top:${GY - 230}px">${h.esc(e.basketLabel || "THIS YEAR")}</div>
          ${TX.map((x, i) => `<div class="${p}-orct" data-tl="${i}" style="left:${x - 170 + (i === 3 ? 10 : 0)}px;top:${GY + 22}px"><b>${h.esc(labels[i][0])}</b><span>${h.esc(labels[i][1])}</span></div>`).join("")}
          <div class="${p}-orcg" data-tag style="left:${e.signX != null ? e.signX : 1440}px;top:${e.signY != null ? e.signY : 130}px"><svg width="360" height="60" viewBox="0 0 360 60" style="position:absolute;left:0;top:0"><path d="M60 0 L 100 44 M 300 0 L 260 44" stroke="#b98a52" stroke-width="5" stroke-linecap="round"/></svg>
            <div class="${p}-orcq"><b>${h.esc(e.sign || "$1.2 BILLION")}</b><span>${h.esc(e.signSub || "for the orchard")}</span></div></div></div>`;
      },
      setup: (node, e, c) => {
        const $ = (s) => node.querySelector(s);
        const $$ = (s) => Array.from(node.querySelectorAll(s));
        const GY = e.ground || 770,
          TX = [600, 920, 1240, 1590];
        const bkA = c.T(e.basket, c.tIn + 0.2),
          apA = c.T(e.apples, bkA + 0.3),
          LW = [
            c.T(e.users, c.tIn + 1.6),
            c.T(e.growth, c.tIn + 3),
            c.T(e.back, c.tIn + 4.5),
            c.T(e.team, c.tIn + 6),
          ],
          wind = c.T(e.wind, LW[3] + 1.2),
          sign = c.T(e.signAt, LW[3] + 3),
          unwind = sign;
        const ZOOM1 = c.T(e.pullback, LW[0] - 0.6);
        const AP = TX.map((_, i) => {
          const g = rng(300 + i);
          return Array.from({ length: 16 }, () => {
            g();
            g();
            return g();
          });
        });
        const ap = (id) => $(`[data-ap="${id}"]`);
        const apples = TX.map((_, i) =>
          Array.from({ length: 16 }, (_, k) => ap(`${i}-${k}`)),
        );
        const bApples = Array.from({ length: 9 }, (_, k) => ap(`b${k}`));
        const ts = $$("[data-ts]"),
          th = $$("[data-th]"),
          tl = $$("[data-tl]"),
          sp = $$("[data-sp]"),
          av = $$("[data-av]"),
          wd = $$("[data-wd]");
        const loop = $("[data-loop]"),
          lpa = $("[data-lpa]"),
          crate = $("[data-crate]"),
          stake = $("[data-stake]"),
          lant = $("[data-lant]"),
          bask = $("[data-bask]"),
          bl = $("[data-bl]"),
          tag = $("[data-tag]");
        return (t) => {
          const bk = c.tw(t, bkA, bkA + 0.7, c.E.outExpo);
          bask.setAttribute(
            "transform",
            `translate(250 ${(GY + (1 - bk) * 30).toFixed(1)})`,
          );
          bask.setAttribute("opacity", bk.toFixed(3));
          bApples.forEach((a, k) =>
            a.setAttribute(
              "transform",
              `scale(${Math.max(0, c.tw(t, apA + k * 0.06, apA + 0.4 + k * 0.06, c.E.outBack)).toFixed(3)})`,
            ),
          );
          const blv = c.tw(t, apA + 0.2, apA + 0.6, c.E.outBack);
          bl.style.opacity = ob(blv).toFixed(3);
          bl.style.transform = `scale(${(0.8 + 0.2 * Math.min(1.05, blv)).toFixed(3)})`;
          for (let i = 0; i < 4; i++) {
            const on = c.tw(t, LW[i] - 0.2, LW[i] + 0.3, c.E.outBack),
              sway = Math.sin(t * 1.1 + i) * 1.2;
            let sc = 1,
              wn = 0;
            if (i === 1)
              sc = 0.62 + 0.46 * c.tw(t, LW[1] - 0.1, LW[1] + 0.9, c.E.outBack);
            if (i === 3)
              wn =
                5 *
                c.tw(t, wind - 0.2, wind + 0.3) *
                (0.6 + 0.4 * Math.sin(t * 7)) *
                (1 - 0.7 * c.tw(t, unwind, unwind + 0.6));
            ts[i].setAttribute(
              "transform",
              `rotate(${(sway + wn).toFixed(2)}) scale(${sc.toFixed(4)})`,
            );
            th[i].setAttribute(
              "opacity",
              (
                0.32 * Math.min(1, on) * (0.8 + 0.2 * Math.sin(t * 2.4 + i)) +
                0.25 * pop(t, LW[i], 3)
              ).toFixed(3),
            );
            tl[i].style.opacity = ob(on).toFixed(3);
            tl[i].style.transform =
              `translateY(${((1 - Math.min(1, on)) * 20).toFixed(1)}px)`;
            for (let k = 0; k < 16; k++) {
              const o = AP[i][k];
              let v;
              if (i === 0)
                v = c.tw(
                  t,
                  LW[0] - 0.2 + k * 0.04,
                  LW[0] + 0.15 + k * 0.04,
                  c.E.outBack,
                );
              else if (i === 2) {
                const base =
                  k < 9
                    ? c.tw(
                        t,
                        ZOOM1 - 0.3 + o * 0.4,
                        ZOOM1 + o * 0.4,
                        c.E.outBack,
                      )
                    : 0;
                const cyc = t > LW[2] ? ((t - LW[2]) * 0.7 + o) % 1 : -1;
                v =
                  cyc < 0
                    ? base
                    : cyc < 0.55
                      ? 1
                      : cyc < 0.7
                        ? 1 - (cyc - 0.55) / 0.15
                        : (cyc - 0.7) / 0.3;
                if (t > LW[2] && k >= 9) v *= c.tw(t, LW[2], LW[2] + 0.5);
              } else
                v =
                  k < 7
                    ? c.tw(
                        t,
                        ZOOM1 - 0.3 + o * 0.5,
                        ZOOM1 + o * 0.5,
                        c.E.outBack,
                      ) * (i === 1 ? c.tw(t, LW[1], LW[1] + 0.6) : 1)
                    : i === 1
                      ? c.tw(
                          t,
                          LW[1] + 0.4 + o * 0.4,
                          LW[1] + 0.8 + o * 0.4,
                          c.E.outBack,
                        )
                      : 0;
              let dy = 0;
              if (i === 2 && t > LW[2]) {
                const cyc = ((t - LW[2]) * 0.7 + o) % 1;
                if (cyc >= 0.55 && cyc < 0.7) dy = ((cyc - 0.55) / 0.15) * 60;
              }
              apples[i][k].setAttribute(
                "transform",
                `translate(0 ${dy.toFixed(1)}) scale(${Math.max(0, v).toFixed(3)})`,
              );
            }
          }
          sp.forEach((s, k) =>
            s.setAttribute(
              "transform",
              `scale(${Math.max(0, c.tw(t, LW[1] + 0.3 + k * 0.15, LW[1] + 0.8 + k * 0.15, c.E.outBack)).toFixed(3)})`,
            ),
          );
          const lp = c.tw(t, LW[2] - 0.2, LW[2] + 0.3);
          loop.setAttribute("opacity", (lp * 0.9).toFixed(3));
          crate.setAttribute("opacity", lp.toFixed(3));
          lpa.setAttribute(
            "transform",
            `rotate(${(((t - LW[2]) * 160) % 360).toFixed(1)})`,
          );
          av.forEach((a, k) => {
            const pr = c.tw(
                t,
                LW[3] - 0.3 + k * 0.15,
                LW[3] + 0.5 + k * 0.15,
                c.E.outExpo,
              ),
              bob = Math.abs(Math.sin(t * 6 + k)) * 6 * (1 - pr);
            a.setAttribute(
              "transform",
              `translate(${(TX[3] - 170 + k * 66 + (1 - pr) * 240).toFixed(1)} ${(GY - 76 - bob).toFixed(1)})`,
            );
            a.setAttribute("opacity", ob(pr).toFixed(3));
          });
          stake.setAttribute(
            "opacity",
            c.tw(t, LW[3] + 0.5, LW[3] + 0.9).toFixed(3),
          );
          lant.setAttribute(
            "opacity",
            (
              c.tw(t, LW[3] + 0.3, LW[3] + 0.8) *
              (0.85 + 0.15 * Math.sin(t * 9) * Math.sin(t * 5.3))
            ).toFixed(3),
          );
          wd.forEach((w, k) => {
            const ph = ((t - wind) * 0.9 + k / 5) % 1,
              on =
                c.tw(t, wind - 0.2, wind + 0.2) *
                (1 - c.tw(t, unwind + 0.4, unwind + 1.0));
            w.setAttribute(
              "transform",
              `translate(${(1880 - ph * 520).toFixed(1)} ${(380 + k * 64).toFixed(1)})`,
            );
            w.setAttribute(
              "opacity",
              (on * Math.sin(ph * Math.PI) * 0.7).toFixed(3),
            );
          });
          const tg = c.tw(t, sign, sign + 0.5, c.E.outBack);
          tag.style.opacity = ob(tg).toFixed(3);
          tag.style.transform = `translateY(${((1 - Math.min(1, tg)) * -60).toFixed(1)}px) rotate(${(6 * Math.exp(-Math.max(0, t - sign) * 1.6) * Math.sin((t - sign) * 6)).toFixed(2)}deg)`;
        };
      },
    };

    // A Glimpse passport: the sunset cover (globe, GLIMPSE) beside a page that collects stamps, each slammed
    // on its beat. `stamps` [{ text, color, at }] (default one: DATA STAYS HERE).
    X.passport = {
      markup: (e, p, h) => {
        const q = `${p}ppt${e.__i}`,
          S = e.scale || 1;
        const stamps = e.stamps || [{ text: "DATA STAYS HERE", color: "cyan" }];
        const dark = {
          "#22d3ee": "#0e7f93",
          "#ffc857": "#a86a00",
          "#3ddc84": "#178a4a",
          "#ff4d5e": "#a3202e",
        };
        const sx = stamps
          .map((s, k) => {
            const c = h.color(s.color, "#22d3ee"),
              y = stamps.length === 1 ? 160 : 62 + k * 100;
            return `<g data-st="${k}" transform="translate(385 ${y})" opacity="0"><g data-sr transform="rotate(${s.rotate != null ? s.rotate : [-6, 5, -3][k % 3]})"><rect x="-104" y="-32" width="208" height="64" rx="10" fill="${c}" fill-opacity="0.1" stroke="${c}" stroke-width="5"/><text x="0" y="11" text-anchor="middle" font-family="Bebas Neue" font-size="${s.size || 32}" fill="${dark[c] || c}" style="opacity:1;white-space:normal">${h.esc(s.text)}</text></g></g>`;
          })
          .join("");
        return `<div style="width:${Math.round(500 * S)}px;height:${Math.round(320 * S)}px"><svg width="${Math.round(500 * S)}" height="${Math.round(320 * S)}" viewBox="0 0 500 320" style="overflow:visible;filter:drop-shadow(0 26px 40px rgba(0,0,0,0.55))"><defs><linearGradient id="${q}-cv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff9f43"/><stop offset="0.55" stop-color="#ff5c8a"/><stop offset="1" stop-color="#a78bff"/></linearGradient></defs>
          <rect x="0" y="0" width="250" height="320" rx="16" fill="url(#${q}-cv)"/><rect x="0" y="0" width="250" height="320" rx="16" fill="none" stroke="rgba(255,236,190,0.4)" stroke-width="3"/>
          <g transform="translate(125 120)" fill="none" stroke="#fff4d6" stroke-width="3" opacity="0.9"><circle r="54"/><ellipse rx="22" ry="54"/><path d="M-54 0 H54 M-46 -28 H46 M-46 28 H46"/></g>
          <text x="125" y="230" text-anchor="middle" font-family="Bebas Neue" font-size="46" fill="#fff4d6" style="opacity:1;white-space:normal">PASSPORT</text><text x="125" y="268" text-anchor="middle" font-family="JetBrains Mono" font-size="22" letter-spacing="6" fill="#fff4d6" style="opacity:1;white-space:normal">GLIMPSE</text>
          <rect x="250" y="0" width="250" height="320" rx="16" fill="#f3ead8"/><rect x="250" y="0" width="30" height="320" fill="rgba(90,70,30,0.12)"/>${sx}</svg></div>`;
      },
      setup: (node, e, c) => {
        const stamps = (e.stamps || [{ text: "x" }]).map((s, k) => ({
          at: c.T(s.at, c.tIn + 0.8 + k * 0.7),
          g: node.querySelector(`[data-st="${k}"]`),
          r: node.querySelector(`[data-st="${k}"] [data-sr]`),
        }));
        const base = stamps.map(
          (s) =>
            (s.r.getAttribute("transform").match(/rotate\(([-\d.]+)\)/) || [
              0, 0,
            ])[1],
        );
        return (t) =>
          stamps.forEach((s, k) => {
            const u = c.tw(t, s.at, s.at + 0.22, c.E.in3);
            s.g.setAttribute("opacity", Math.min(1, u * 1.6).toFixed(3));
            const sc =
              t < s.at + 0.22
                ? 2.2 - 1.2 * u
                : 1 + 0.03 * Math.sin((t - s.at) * 3);
            s.r.setAttribute(
              "transform",
              `rotate(${(+base[k] - 14 * (1 - u)).toFixed(1)}) scale(${sc.toFixed(3)})`,
            );
          });
      },
    };

    // A phone home screen: twelve app tiles (the kit's icons), each with a small iceberg tip under it that
    // glints on in turn from `glints`.
    X.tiles = {
      css: (p) => `
        .${p}-tls { position: relative; width: 300px; height: 620px; border-radius: 46px; background: #0b0d16; border: 3px solid #3a3f52; box-shadow: 0 40px 90px rgba(0,0,0,0.6), 0 0 80px rgba(255,140,170,0.2); box-sizing: border-box; }
        .${p}-tlss { position: absolute; left: 12px; top: 12px; width: 270px; height: 590px; border-radius: 36px; overflow: hidden; background: linear-gradient(180deg, #1c1640, #6a3070 60%, #ff8a6a); }
        .${p}-tlsk { position: absolute; left: 50%; top: 10px; width: 84px; height: 24px; margin-left: -42px; border-radius: 12px; background: #05060b; }
        .${p}-tlst { position: absolute; width: 66px; height: 66px; border-radius: 18px; display: flex; align-items: center; justify-content: center; color: #fff; box-shadow: 0 8px 18px rgba(0,0,0,0.4); }
        .${p}-tlsn { position: absolute; width: 44px; height: 26px; opacity: 0; }`,
      markup: (e, p, h) => {
        const APPS = [
          ["post", "#ff9f43"],
          ["chat", "#22d3ee"],
          ["pay", "#3ddc84"],
          ["stream", "#ff5c8a"],
          ["order", "#ffc857"],
          ["photos", "#a78bff"],
          ["like", "#ff4d5e"],
          ["money", "#2fd1c5"],
          ["store", "#4f8cff"],
          ["clock", "#c084fc"],
          ["shield", "#3ddc84"],
          ["server", "#ff9f43"],
        ];
        const S = e.scale || 1;
        const cells = APPS.map(([ic, col], i) => {
          const x = 24 + (i % 3) * 78,
            y = 66 + Math.floor(i / 3) * 124;
          return `<div class="${p}-tlst" style="left:${x}px;top:${y}px;background:linear-gradient(135deg, ${col}, #1a1430 135%)">${h.icon(ic, 32, 2.2)}</div>
            <svg class="${p}-tlsn" data-tip="${i}" viewBox="0 0 44 26" style="left:${x + 11}px;top:${y + 68}px;overflow:visible"><path d="M12 9 L21 1 L24 4 L27 2 L33 9 Z" fill="#fff"/><path d="M4 9 H40 L33 22 L22 25 L11 22 Z" fill="rgba(140,215,250,0.85)"/><path d="M0 9 H44" stroke="#9beeff" stroke-opacity="0.8" stroke-width="1.5"/></svg>`;
        }).join("");
        return `<div style="width:${Math.round(300 * S)}px;height:${Math.round(620 * S)}px"><div class="${p}-tls" style="transform:scale(${S});transform-origin:0 0"><div class="${p}-tlss"><div class="${p}-tlsk"></div>${cells}</div></div></div>`;
      },
      setup: (node, e, c) => {
        const tips = Array.from(node.querySelectorAll("[data-tip]"));
        const g0 = c.T(e.glints, c.tIn + 1);
        return (t) =>
          tips.forEach((tp, i) => {
            const a = c.tw(t, g0 + i * 0.12, g0 + i * 0.12 + 0.35, c.E.outBack);
            tp.style.opacity = ob(a).toFixed(3);
            tp.style.transform = `translateY(${((1 - Math.min(1, Math.max(0, a))) * 6).toFixed(1)}px) scale(${(0.7 + 0.3 * Math.min(1.1, Math.max(0, a))).toFixed(3)})`;
          });
      },
    };

    // A coin sliced into a pie: a gold coin with a price on its face; each slice pulls out, takes its colour
    // and gets a label with its share. `slices` [{ label, value (percent), color, at, display }].
    X.coin = {
      css: (p) => `
        .${p}-coinw { position: relative; }
        .${p}-coinl { position: absolute; white-space: nowrap; font-family: "DM Sans", sans-serif; font-weight: 700; font-size: 26px; color: #f2f3f7; opacity: 0; }
        .${p}-coinl small { display: block; font-family: "JetBrains Mono", monospace; font-weight: 400; font-size: 18px; color: #c9ccd8; letter-spacing: 0.08em; }`,
      markup: (e, p, h) => {
        const R = e.r || 170,
          pad = 280,
          W = R * 2 + pad * 2,
          H = R * 2 + 60;
        const sl = e.slices || [];
        return `<div class="${p}-coinw" style="width:${W}px;height:${H}px"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="position:absolute;left:0;top:0;overflow:visible">
          <defs><radialGradient id="${p}cn${e.__i}" cx="0.38" cy="0.32" r="0.8"><stop offset="0" stop-color="#ffe9a8"/><stop offset="0.55" stop-color="#ffc857"/><stop offset="1" stop-color="#b87f10"/></radialGradient></defs>
          <circle cx="${W / 2}" cy="${R + 30}" r="${R}" fill="url(#${p}cn${e.__i})" stroke="#8a5d08" stroke-width="8"/><circle cx="${W / 2}" cy="${R + 30}" r="${R - 22}" fill="none" stroke="#b87f10" stroke-width="4" stroke-dasharray="3 9"/>
          ${sl.map((s, k) => `<g data-sl="${k}"><path data-sp d="" fill="${h.color(s.color, "#22d3ee")}" fill-opacity="0.92" stroke="#06070c" stroke-width="3"/></g>`).join("")}
          <circle cx="${W / 2}" cy="${R + 30}" r="${Math.round(R * 0.5)}" fill="url(#${p}cn${e.__i})" stroke="#8a5d08" stroke-width="5"/>
          <text x="${W / 2}" y="${R + 30 + Math.round(R * 0.15)}" text-anchor="middle" font-family="Bebas Neue" font-size="${Math.round(R * 0.42)}" fill="#5a3a00" style="opacity:1;white-space:normal">${h.esc(e.text || "$9.99")}</text></svg>
          ${sl.map((s, k) => `<div class="${p}-coinl" data-lb="${k}">${h.esc(s.label)}<small>${h.esc(s.display || s.value + "%")}</small></div>`).join("")}</div>`;
      },
      setup: (node, e, c) => {
        const R = e.r || 170,
          pad = 280,
          W = R * 2 + pad * 2,
          cx = W / 2,
          cy = R + 30;
        const sl = e.slices || [];
        const tot = sl.reduce((a, s) => a + s.value, 0) || 100;
        let acc = 0;
        const parts = sl.map((s, k) => {
          const a0 = (acc / tot) * Math.PI * 2 - Math.PI / 2;
          acc += s.value;
          const a1 = (acc / tot) * Math.PI * 2 - Math.PI / 2;
          return {
            a0,
            a1,
            dx: s.dx || 0,
            dy: s.dy || 0,
            at: c.T(s.at, c.tIn + 0.6 + k * 0.7),
            g: node.querySelector(`[data-sl="${k}"]`),
            path: node.querySelector(`[data-sl="${k}"] [data-sp]`),
            lb: node.querySelector(`[data-lb="${k}"]`),
          };
        });
        return (t) =>
          parts.forEach((q) => {
            const u = c.tw(t, q.at, q.at + 0.7, c.E.out3),
              span = (q.a1 - q.a0) * u,
              mid = q.a0 + (q.a1 - q.a0) / 2,
              ex = 16 * pop(t, q.at, 0.0) * u;
            const a1 = q.a0 + span;
            const r0 = R * 0.5,
              big = span > Math.PI ? 1 : 0;
            if (u <= 0.002) q.path.setAttribute("d", "");
            else {
              const X0 = cx + Math.cos(q.a0) * R,
                Y0 = cy + Math.sin(q.a0) * R,
                X1 = cx + Math.cos(a1) * R,
                Y1 = cy + Math.sin(a1) * R,
                x2 = cx + Math.cos(a1) * r0,
                y2 = cy + Math.sin(a1) * r0,
                x3 = cx + Math.cos(q.a0) * r0,
                y3 = cy + Math.sin(q.a0) * r0;
              q.path.setAttribute(
                "d",
                `M${X0.toFixed(1)} ${Y0.toFixed(1)} A${R} ${R} 0 ${big} 1 ${X1.toFixed(1)} ${Y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)} A${r0} ${r0} 0 ${big} 0 ${x3.toFixed(1)} ${y3.toFixed(1)} Z`,
              );
            }
            q.g.setAttribute(
              "transform",
              `translate(${(Math.cos(mid) * ex).toFixed(1)} ${(Math.sin(mid) * ex).toFixed(1)})`,
            );
            const lx = cx + Math.cos(mid) * (R + 36),
              ly = cy + Math.sin(mid) * (R + 36);
            const right = Math.cos(mid) >= 0;
            q.lb.style.left = `${((right ? lx : lx - 260) + q.dx).toFixed(0)}px`;
            q.lb.style.top = `${(ly - 26 + q.dy).toFixed(0)}px`;
            q.lb.style.textAlign = right ? "left" : "right";
            q.lb.style.width = "260px";
            q.lb.style.opacity = ob(c.tw(t, q.at + 0.3, q.at + 0.6)).toFixed(3);
          });
      },
    };
  }

  // ---------- backdrops ----------
  const TINTS = {
    navy: ["#171c36", "#0c0f1d"],
    blue: ["#16203a", "#0a0e1a"],
    violet: ["#1d1830", "#0c0c18"],
    warm: ["#2b1c12", "#150d08"],
    green: ["#10261f", "#08130f"],
    rose: ["#2a1420", "#120a10"],
    ink: ["#14161f", "#0a0b10"],
  };
  const glows = (p, list) =>
    (list || [])
      .map(
        (g) =>
          `<div class="${p}-glw" style="left:${g.x}px;top:${g.y}px;width:${g.w || 900}px;height:${g.h || 700}px;background:${COLOR(g.color, "#4f8cff")};opacity:${g.opacity != null ? g.opacity : 0.14}"></div>`,
      )
      .join("");
  let COLOR = (c, f) => c || f;
  const glowCss = (p) =>
    `.${p}-glw { position: absolute; border-radius: 50%; filter: blur(120px); }`;
  window.COMPOSE_SETS = {
    /** A dark night backdrop with a tinted centre, optional grid, vertical lines and colour glows. */
    night: (p, o, color) => {
      COLOR = color;
      const [a, b] =
        TINTS[o.tint] ||
        (/^#/.test(o.tint || "") ? [o.tint, "#0a0b12"] : TINTS.navy);
      // sky: the night can lighten to dawn or day, now or on beats (a dawn layer, a day layer over it)
      const LEVEL = { night: 0, dawn: 1, day: 2 };
      const sky = o.sky
        ? `<div class="${p}-skd" data-sky="1"></div><div class="${p}-skn" data-sky="2"></div>`
        : "";
      return {
        world: "",
        screen: "",
        under: `${sky}${o.grid ? `<div class="${p}-grd"></div>` : ""}${o.lines ? `<div class="${p}-lns"></div>` : ""}${glows(p, o.glows)}`,
        css: `
          .${p}-grd { position: absolute; inset: 0; background-image: linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px); background-size: 60px 60px; -webkit-mask-image: radial-gradient(ellipse 70% 65% at 50% 50%, #000 30%, transparent 100%); }
          .${p}-lns { position: absolute; left: -100px; top: 0; width: 2120px; height: 1080px; background: repeating-linear-gradient(90deg, rgba(255,210,160,0.025) 0px, rgba(255,210,160,0.025) 2px, rgba(0,0,0,0) 2px, rgba(0,0,0,0) 120px); }
          .${p}-skd { position: absolute; inset: 0; opacity: 0; background: linear-gradient(180deg, #121433 0%, #262350 30%, #523c6c 56%, #a05e74 78%, #eb9a6a 100%); }
          .${p}-skn { position: absolute; inset: 0; opacity: 0; background: linear-gradient(180deg, #4b6bb4 0%, #7c90cd 40%, #b7a5cb 70%, #e3b4b0 100%); }
          ${glowCss(p)}`,
        bg: `radial-gradient(ellipse 80% 75% at 50% 45%, ${a} 0%, ${b} 56%, #05060b 100%)`,
        ambience: false,
        setup: o.sky
          ? (root, c) => {
              const dawn = root.querySelector(`.${p}-skd`),
                day = root.querySelector(`.${p}-skn`);
              const keys =
                typeof o.sky === "string"
                  ? [{ t: -1, to: LEVEL[o.sky] || 0, dur: 0.01 }]
                  : o.sky.map((k) => ({
                      t: c.T(k.at, 0),
                      to: LEVEL[k.to] || 0,
                      dur: k.dur || 2.5,
                    }));
              return (t) => {
                let v = 0;
                keys.forEach((k) => {
                  v += (k.to - v) * c.tw(t, k.t, k.t + k.dur, c.E.io3);
                });
                dawn.style.opacity = Math.min(1, v).toFixed(3);
                day.style.opacity = Math.max(0, Math.min(1, v - 1)).toFixed(3);
              };
            }
          : null,
      };
    },
    /** A dusk sea: a sunset sky over open water, the sun low on the horizon (`horizon` y, default 432). */
    sea: (p, o) => {
      const hy = o.horizon != null ? o.horizon : 432;
      return {
        world: "",
        screen: "",
        under: `<div class="${p}-seab" style="background:linear-gradient(180deg, #120f2c 0px, #2a1d4e ${Math.round(hy * 0.4)}px, #6a3070 ${Math.round(hy * 0.7)}px, #c2456e ${Math.round(hy * 0.9)}px, #ff9a5a ${hy}px, #3a2a4a ${hy + 2}px, #0f2a40 ${Math.round(hy * 1.25)}px, #06192a ${Math.round(hy * 1.75)}px, #020a14 1080px)"></div><div class="${p}-seas" style="top:${hy - 130}px"></div><div class="${p}-sead" style="top:${hy}px"></div>`,
        css: `
          .${p}-seab { position: absolute; inset: 0; }
          .${p}-seas { position: absolute; left: 1260px; width: 300px; height: 300px; border-radius: 50%; background: radial-gradient(circle, #fff1c9 0%, #ffd27a 30%, #ff9f43 52%, rgba(255,92,138,0) 72%); }
          .${p}-sead { position: absolute; left: 0; width: 1920px; height: 700px; background: linear-gradient(180deg, rgba(58,42,74,0.7), rgba(15,42,64,0.4) 20%, rgba(2,10,20,0.2) 100%); }`,
        bg: "#06192a",
        ambience: false,
      };
    },
    /** A blueprint: deep blue with a cyan grid, for architecture diagrams. */
    blueprint: (p, o, color) => {
      COLOR = color;
      return {
        world: "",
        screen: "",
        under: `<div class="${p}-bpg"></div><div class="${p}-bpm"></div>${glows(p, o.glows)}`,
        css: `
          .${p}-bpg { position: absolute; inset: 0; background-image: linear-gradient(rgba(34,211,238,0.10) 1px, transparent 1px), linear-gradient(90deg, rgba(34,211,238,0.10) 1px, transparent 1px); background-size: 48px 48px; }
          .${p}-bpm { position: absolute; inset: 0; background-image: linear-gradient(rgba(34,211,238,0.16) 1.5px, transparent 1.5px), linear-gradient(90deg, rgba(34,211,238,0.16) 1.5px, transparent 1.5px); background-size: 240px 240px; }
          ${glowCss(p)}`,
        bg: "radial-gradient(ellipse 85% 75% at 50% 45%, #10305c 0%, #0a2147 42%, #061430 78%, #040c1f 100%)",
        ambience: false,
      };
    },
  };
})();
