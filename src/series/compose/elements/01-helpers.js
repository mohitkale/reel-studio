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

