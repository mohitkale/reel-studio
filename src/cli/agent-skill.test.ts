import { execFile } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { compileSeries } from "../series/compile";

const exec = promisify(execFile);
const root = path.resolve(__dirname, "../..");
const skills = path.join(root, "skills");
const skill = path.join(skills, "make-faceless-video");

type Board = Record<string, unknown>;
interface Helper {
  repeats(
    board: Board,
    others: { name: string; board: Board; starter?: boolean }[],
  ): string[];
  captions(timeline: unknown): string;
  postWarnings(board: Board): string[];
  describeFields(schema: unknown, path?: string): string;
  farScenes(episode: unknown): string[];
  coverWords(text: string, width: number, height: number): string;
}

const board = (...lines: string[]): Board => ({
  title: "Test",
  pack: { id: "stickman-skit", stickLook: "notebook" },
  scenes: lines.map((narration, i) => ({
    type: i ? "statement" : "hook",
    narration,
    staging: { speaker: i % 2 ? "ana" : "bob" },
  })),
});

let helper: Helper;
let work: string;
const run = async (script: string, ...args: string[]) => {
  try {
    const done = await exec(process.execPath, [script, ...args], {
      cwd: work,
      env: { ...process.env, REEL_STUDIO_DIR: root },
      maxBuffer: 1024 * 1024 * 16,
    });
    return { code: 0, text: done.stdout };
  } catch (error) {
    const e = error as { code: number; stdout: string; stderr: string };
    return { code: e.code, text: e.stdout + e.stderr };
  }
};

beforeAll(async () => {
  helper = (await import(
    /* @vite-ignore */ path.join(skill, "scripts", "reel.mjs")
  )) as Helper;
  work = mkdtempSync(path.join(os.tmpdir(), "agent-skill-"));
});
afterAll(() => rmSync(work, { recursive: true, force: true }));

describe("agent skill format", () => {
  const allowed = [
    "name",
    "description",
    "license",
    "compatibility",
    "metadata",
    "allowed-tools",
  ];

  it.each(readdirSync(skills))("%s works in any agent", (name) => {
    const text = readFileSync(path.join(skills, name, "SKILL.md"), "utf8");
    const front = /^---\n([\s\S]*?)\n---\n/.exec(text)?.[1] ?? "";
    const keys = [...front.matchAll(/^([\w-]+):/gm)].map((m) => m[1]);
    expect(keys.filter((k) => !allowed.includes(k!))).toEqual([]);
    expect(/^name: (.+)$/m.exec(front)?.[1]).toBe(name);
    const description = /^description: (.+)$/m.exec(front)?.[1] ?? "";
    expect(description.length).toBeGreaterThan(40);
    expect(description.length).toBeLessThanOrEqual(1024);
    expect(text).not.toMatch(/\$ARGUMENTS|CLAUDE_(PLUGIN|SKILL|PROJECT)/);
    for (const [, link] of text.matchAll(/\]\((?!https?:)([^)]+)\)/g)) {
      expect(link).not.toMatch(/^(\/|\.\.)/);
      expect(() =>
        readFileSync(path.join(skills, name, link!), "utf8"),
      ).not.toThrow();
    }
  });
});

describe("the helper on its own", () => {
  it("runs from a copied folder and through a link", async () => {
    const copy = path.join(work, "copied", "make-faceless-video");
    cpSync(skill, copy, { recursive: true });
    const link = path.join(work, "linked");
    // A junction needs no special rights on Windows.
    symlinkSync(copy, link, "junction");
    for (const folder of [copy, link]) {
      const done = await run(
        path.join(folder, "scripts", "reel.mjs"),
        "starters",
        "stickman-skit",
      );
      expect(done).toMatchObject({ code: 0 });
      expect(done.text).toContain("stick-notebook");
    }
  });

  it("copies a starter once and never overwrites", async () => {
    const script = path.join(skill, "scripts", "reel.mjs");
    expect((await run(script, "start", "stick-neon", "a")).code).toBe(0);
    const again = await run(script, "start", "stick-notebook", "a");
    expect(again.code).toBe(1);
    expect(again.text).toContain("already exists");
  });

  it("explains how to get Reel Studio instead of downloading it", async () => {
    const empty = path.join(work, "empty");
    mkdirSync(empty);
    const done = await run(
      path.join(skill, "scripts", "reel.mjs"),
      "where",
      "--studio",
      empty,
    );
    expect(done.code).toBe(3);
    expect(done.text).toContain("not a Reel Studio folder");
  });

  it("writes the post text without captions before a render", async () => {
    const file = path.join(work, "post", "storyboard.json");
    mkdirSync(path.dirname(file));
    writeFileSync(
      file,
      JSON.stringify({
        ...board("Nine out of 10 people do this."),
        publish: { title: "A title", hashtags: ["one"] },
      }),
    );
    const done = await run(
      path.join(skill, "scripts", "reel.mjs"),
      "publish",
      file,
    );
    expect(done.text).toContain("no captions yet");
    expect(done.text).toContain("No sources are listed");
    const post = readFileSync(
      path.join(work, "post", "publish", "post.md"),
      "utf8",
    );
    expect(post).toContain("#one");
  });
});

describe("after a render", () => {
  it("writes captions, but not for a script that changed since", async () => {
    const folder = path.join(work, "rendered");
    const file = path.join(folder, "storyboard.json");
    const voiced = path.join(folder, "build", "voiced");
    mkdirSync(voiced, { recursive: true });
    writeFileSync(
      path.join(voiced, "timeline.voiced.json"),
      JSON.stringify({
        scenes: [{ lines: [{ text: "Hello there, Bob.", start: 0, end: 1 }] }],
      }),
    );
    const script = path.join(skill, "scripts", "reel.mjs");
    writeFileSync(file, JSON.stringify(board("Hello there, Bob.")));
    const done = await run(script, "publish", file);
    expect(done).toMatchObject({ code: 0 });
    expect(
      readFileSync(path.join(folder, "publish", "captions.srt"), "utf8"),
    ).toContain("Hello there, Bob.");
    writeFileSync(file, JSON.stringify(board("Goodbye, Bob.")));
    expect((await run(script, "publish", file)).text).toContain(
      "changed after the last render",
    );
  });
});

describe("repeated content", () => {
  const one = board("My fridge is broken today.", "Is the milk still cold?");

  it("finds copied lines, even with new punctuation", () => {
    const copy = board("My fridge is broken today!", "Something new here.");
    expect(helper.repeats(copy, [{ name: "one", board: one }])[0]).toContain(
      "1 spoken line is the same",
    );
  });

  it("finds the same opening with a different ending", () => {
    const next = board("My fridge is broken again, somehow.");
    expect(
      helper.repeats(next, [{ name: "one", board: one }]).join(),
    ).toContain("opens with the same words");
  });

  it("finds one structure used again and again", () => {
    const next = board("Cats sleep all day.", "They save energy to hunt.");
    const old = [
      board("Rain smells nice.", "Soil makes that smell."),
      board("Ice floats on lakes.", "Water grows when frozen."),
    ].map((b, i) => ({ name: `v${i}`, board: b }));
    expect(helper.repeats(next, old).join()).toContain("same style");
    expect(helper.repeats(next, old.slice(0, 1))).toEqual([]);
  });

  it("leaves short everyday lines alone", () => {
    expect(
      helper.repeats(board("Oh no!"), [{ name: "x", board: board("Oh no!") }]),
    ).toEqual([]);
  });
});

describe("post kit", () => {
  it("splits long captions and keeps every word in order", () => {
    const text =
      "A fridge does not make cold, it moves the heat from inside to the back.";
    const srt = helper.captions({
      scenes: [{ lines: [{ text, start: 3661.5, end: 3665.5 }] }],
    });
    const said = srt
      .split("\n\n")
      .map((cue) => cue.trim().split("\n").slice(2).join(" "));
    expect(said.join(" ").trim()).toBe(text);
    expect(srt).toContain("01:01:01,500 -->");
    expect(srt).toContain("--> 01:01:05,500");
    for (const line of said) expect(line.length).toBeLessThanOrEqual(42);
  });

  it("breaks captions at sentences", () => {
    const srt = helper.captions({
      scenes: [
        {
          lines: [
            {
              text: "One idea is empathy. You feel what others feel.",
              start: 0,
              end: 3,
            },
          ],
        },
      ],
    });
    expect(srt).toContain("\nOne idea is empathy.\n");
    expect(srt).toContain("\nYou feel what others feel.\n");
  });

  it("keeps cover words escaped and on two lines at most", () => {
    const svg = helper.coverWords("Fish & <chips> make heat?", 1080, 1920);
    expect(svg).toContain("&#38;");
    expect(svg).not.toContain("<chips>");
    expect(svg.match(/<text/g)).toHaveLength(2);
    expect(helper.coverWords("Heat?", 1080, 1920).match(/<text/g)).toHaveLength(
      1,
    );
  });

  it("asks for missing post details", () => {
    expect(helper.postWarnings(board("Hello there.")).join()).toContain(
      "publish.title",
    );
  });

  it("explains the storyboard's fields from the real schema", () => {
    const schema = JSON.parse(
      readFileSync(path.join(root, "schemas/storyboard.v1.json"), "utf8"),
    );
    expect(helper.describeFields(schema)).toContain("- scenes");
    expect(helper.describeFields(schema, "pack.stickLook")).toContain("noir");
    expect(() => helper.describeFields(schema, "pack.nope")).toThrow(
      /Choose from: .*stickLook/,
    );
  });
});

describe("framing", () => {
  const compiled = (acting: boolean) =>
    compileSeries({
      version: 1,
      title: "Framing",
      format: "9:16",
      pack: {
        id: "stickman-skit",
        version: 1,
        stickLook: "cartoon",
        directShots: true,
      },
      scenes: [
        {
          type: "hook",
          headline: "Hello",
          narration: "Is the milk still cold?",
          staging: {
            key: "a",
            speaker: "ana",
            ...(acting ? { acting: { pose: "point" } } : {}),
          },
        },
      ],
    }).episode;

  it("warns when manual posing turns the close camera off", () => {
    expect(helper.farScenes(compiled(false))).toEqual([]);
    expect(helper.farScenes(compiled(true))).toEqual(["s01"]);
  });
});

describe("command line", () => {
  it("prints the whole schema into a pipe", async () => {
    const done = await exec(
      process.execPath,
      [path.join(root, "bin", "reel-studio.mjs"), "schema"],
      { maxBuffer: 1024 * 1024 * 16 },
    );
    expect(() => JSON.parse(done.stdout)).not.toThrow();
  }, 60_000);
});
