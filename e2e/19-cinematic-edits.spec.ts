import { expect, test } from "@playwright/test";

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
