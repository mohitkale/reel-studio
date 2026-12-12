import { expect, test } from "@playwright/test";

test("a creator can preview, save and retime a portrait edit offline", async ({
  page,
}) => {
  const setup = await page.request.post("/api/ui-mode", {
    data: { mode: "simple", onboarded: true },
  });
  expect(setup.ok()).toBe(true);
  const origin = new URL(setup.url()).origin;
  const external: string[] = [];
  await page.route(/^https?:\/\//, (route) => {
    if (new URL(route.request().url()).origin === origin)
      return route.continue();
    external.push(route.request().url());
    return route.abort();
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  page.setDefaultTimeout(30_000);
  await Promise.all([
    page.waitForResponse("**/api/series-episodes", { timeout: 90_000 }),
    page.goto("/series", { timeout: 90_000 }),
  ]);
  await page
    .getByRole("button", { name: "Cinematic Edits", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  const play = dialog.getByRole("button", { name: "Play edit" });
  await expect(play).toBeEnabled();
  await play.click();
  const bar = dialog.getByLabel("Edit playhead");
  await expect
    .poll(async () => Number(await bar.inputValue()))
    .toBeGreaterThan(0.05);
  await bar.press("End");
  await expect(
    dialog.frameLocator("iframe").locator("[data-aspect-screen] canvas"),
  ).toBeVisible();
  await dialog.getByLabel("Starting cut").selectOption("1");
  await expect(dialog.getByLabel("Tempo", { exact: true })).toHaveValue("76");
  await dialog.getByLabel("Edit title").fill("Studio orbital test");
  await expect(play).toBeEnabled();
  await dialog.getByRole("button", { name: "Create editable copy" }).click();
  await page.waitForURL(/\/series\/ep_.*preview=1/);
  await expect(page.locator("audio").first()).toHaveAttribute("src", /preview/);
  await expect(page.getByText("Score ready", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect
    .poll(() =>
      page
        .locator("audio")
        .first()
        .evaluate((audio: HTMLAudioElement) => audio.currentTime),
    )
    .toBeGreaterThan(0.1);
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.getByRole("tab", { name: "Scenes", exact: true }).click();
  const tempo = page.getByLabel("Tempo", { exact: true });
  await expect(tempo).toHaveValue("76");
  await tempo.press("ArrowRight");
  await page.getByLabel("Camera intensity").press("Home");
  await page.getByRole("radio", { name: "Noir" }).check();
  const save = page.getByRole("button", { name: "Save", exact: true });
  await save.click();
  await expect(save).toBeDisabled();
  await expect(page.getByText("Unsaved changes", { exact: true })).toHaveCount(
    0,
  );
  await page.reload();
  await page.getByRole("tab", { name: "Scenes", exact: true }).click();
  await expect(tempo).toHaveValue("77");
  await expect(page.getByLabel("Camera intensity")).toHaveValue("0");
  await expect(page.getByRole("radio", { name: "Noir" })).toBeChecked();
  expect(external).toEqual([]);
});

test("Vinyl to Saturn draws the same pixels after backward seeks and at the seam", async ({
  page,
}) => {
  await page.addScriptTag({ path: "src/series/glimpse/kit/js/kit.js" });
  await page.addScriptTag({ path: "src/series/compose/cinematic.js" });
  const result = await page.evaluate(() => {
    const { KIT, COMPOSE_ELEMENTS } = window as unknown as {
      KIT: unknown;
      COMPOSE_ELEMENTS: {
        cinematic: {
          markup(): string;
          setup(
            node: HTMLElement,
            element: object,
            context: object,
          ): (time: number) => void;
        };
      };
    };
    const el = COMPOSE_ELEMENTS.cinematic;
    const node = document.createElement("div");
    node.innerHTML = el.markup();
    const canvas = node.querySelector("canvas")!;
    function player(motion = 1, seed = 216, palette = "solar") {
      const draw = el.setup(
        node,
        { motion, seed, palette },
        { DUR: 16, frame: { w: 270, h: 480 }, K: KIT },
      );
      return (t: number) => {
        draw(t);
        return canvas.toDataURL();
      };
    }
    const seek = player(),
      start = seek(0),
      planet = seek(10),
      portal = seek(5.2);
    const distinct = new Set([start, planet, portal]).size;
    const repeat =
      seek(10) === planet && seek(0) === start && seek(16) === start;
    const locked = player(0)(5.2) !== portal;
    const reseeded = player(1, 455)(0) !== start;
    const colour = player(1, 216, "aurora")(10) !== planet;
    return { distinct, repeat, locked, reseeded, colour };
  });
  expect(result).toEqual({
    distinct: 3,
    repeat: true,
    locked: true,
    reseeded: true,
    colour: true,
  });
});

test("a directed edit changes subjects on the beat and saves its camera path", async ({
  page,
}) => {
  const setup = await page.request.post("/api/ui-mode", {
    data: { mode: "simple", onboarded: true },
  });
  expect(setup.ok()).toBe(true);
  await Promise.all([
    page.waitForResponse("**/api/series-episodes"),
    page.goto("/series"),
  ]);
  await page
    .getByRole("button", { name: "Cinematic Edits", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByLabel("Starting cut")
    .selectOption({ label: "From Dew to Orbit · 120 BPM" });
  await expect(dialog.locator("iframe")).toHaveCount(3);
  await expect(dialog.getByRole("button", { name: "Play edit" })).toBeEnabled();
  const bar = dialog.getByLabel("Edit playhead");
  const artwork = dialog
    .frameLocator("iframe:visible")
    .locator("[data-aspect-screen] canvas")
    .first();
  await expect(artwork).toHaveAttribute("aria-label", /droplet/);
  await bar.press("End");
  await expect(artwork).toHaveAttribute("aria-label", /planet/);
  await dialog.getByRole("button", { name: "Create editable copy" }).click();
  await page.waitForURL(/\/series\/ep_.*preview=1/);
  await page.getByRole("tab", { name: "Scenes", exact: true }).click();
  const editor = page.getByRole("region", { name: "Shot direction" });
  const subject = editor.getByLabel("Subject");
  await expect(subject).toHaveValue("droplet");
  await subject.selectOption("bloom");
  await editor.getByLabel("Camera move").selectOption("crane");
  await editor.getByLabel("Beats", { exact: true }).press("ArrowRight");
  await editor.getByText("Camera path and speed").click();
  await editor.getByLabel("Roll", { exact: true }).press("ArrowRight");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Unsaved changes", { exact: true })).toHaveCount(
    0,
  );
  await page.reload();
  await page.getByRole("tab", { name: "Scenes", exact: true }).click();
  await expect(subject).toHaveValue("bloom");
  await expect(editor.getByLabel("Camera move")).toHaveValue("crane");
  await expect(editor.getByLabel("Beats", { exact: true })).toHaveValue("5");
  await expect(editor.getByLabel("Roll", { exact: true })).toHaveValue("1");
});

test("directed keyframes, reduced motion and the loop can be sampled out of order", async ({
  page,
}) => {
  for (const path of [
    "glimpse/kit/js/kit.js",
    "compose/cinematic-world.js",
    "compose/cinematic-shot.js",
  ])
    await page.addScriptTag({ path: "src/series/" + path });
  const result = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 180;
    canvas.height = 320;
    const play = (
      window as unknown as {
        cinematicShotPlayer: (
          ctx: CanvasRenderingContext2D,
          element: object,
          duration: number,
          w: number,
          h: number,
        ) => (t: number) => void;
      }
    ).cinematicShotPlayer;
    const shot = {
      subject: "atom",
      environment: "cosmos",
      light: "studio",
      beats: 4,
      effects: ["glow"],
      transition: "match",
      camera: {
        movement: "custom",
        speedRamp: [1, 3, 0.5],
        easing: "smooth",
        path: [
          { at: 0, zoom: 1, focus: [0, 0], pitch: 0, yaw: 0, roll: 0 },
          { at: 1, zoom: 1.3, focus: [0.1, 0], pitch: 10, yaw: 90, roll: 36 },
        ],
      },
    };
    function frame(motion: number) {
      const seek = play(
        canvas.getContext("2d")!,
        {
          motion,
          seed: 73,
          palette: "aurora",
          direction: { shot, bpm: 120, startBeat: 0, returnTo: shot },
        },
        2,
        180,
        320,
      );
      return (t: number) => {
        seek(t);
        return canvas.toDataURL();
      };
    }
    const moving = frame(1),
      start = moving(0),
      middle = moving(0.9);
    const locked = frame(0);
    return [
      moving(2) === start,
      moving(0.9) === middle,
      middle !== start,
      locked(0) === locked(1),
    ];
  });
  expect(result).toEqual([true, true, true, true]);
});
