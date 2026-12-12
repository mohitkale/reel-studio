// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { compileSeries } from "@/series/compile";
import { starterContinuation } from "@/series/continue-channels";
import {
  channelLooks,
  defaultStyle,
  starterBoard,
  starters,
  exampleCopy,
} from "@/series/channel-starters";
import { ChannelStarters } from "./channel-starters";

const { kits, save } = vi.hoisted(() => ({ kits: vi.fn(), save: vi.fn() }));
vi.mock("@/hooks/brandkits", () => ({ useBrandKits: kits }));
vi.mock("./guided-start", () => ({
  useSaveStoryboard: () => ({
    save: (build: () => unknown, options?: unknown) => save(build(), options),
  }),
}));
vi.mock("./voice-picker", () => ({ KokoroVoiceField: () => null }));

let root: Root;
let host: HTMLDivElement;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

function click(text: string) {
  const button = [...document.querySelectorAll("button")].find(
    (b) => b.textContent === text,
  );
  expect(button, text).toBeDefined();
  act(() => button!.click());
}
function openStarter() {
  act(() => root.render(<ChannelStarters />));
  click("Channel starters");
  click("Food & recipes");
  act(() => document.querySelector("summary")!.click());
}
function field(name: string) {
  return [...document.querySelectorAll("label")].find((label) =>
    label.textContent?.trim().startsWith(name),
  )!.control as HTMLInputElement | HTMLSelectElement;
}
function fill(name: string, value: string, inputType = "insertText") {
  const el = field(name);
  act(() => {
    Object.getOwnPropertyDescriptor(
      Object.getPrototypeOf(el),
      "value",
    )!.set!.call(el, value);
    el.dispatchEvent(
      el instanceof HTMLSelectElement
        ? new Event("change", { bubbles: true })
        : new InputEvent("input", { inputType, bubbles: true }),
    );
  });
}

function description(name: string) {
  return field(name)
    .getAttribute("aria-describedby")!
    .split(" ")
    .map((id) => document.getElementById(id)!.textContent)
    .join(" ");
}

function openTech() {
  kits.mockReturnValue({ data: [] });
  act(() => root.render(<ChannelStarters />));
  click("Channel starters");
  click("Tech & AI");
}

it("keeps an overlong paste through validation and switching starters", () => {
  openTech();
  fill("Process", "Record a voiceover", "insertFromPaste");
  expect(field("Process").hasAttribute("maxlength")).toBe(false);
  expect(field("Process").getAttribute("aria-invalid")).toBe("true");
  expect(description("Process")).toContain("18 / 16");
  expect(description("Process")).toContain("2 characters over. Shorten");
  expect(document.body.textContent).not.toContain("Record a voiceov.");
  click("Save and preview");
  expect(save).not.toHaveBeenCalled();
  click("All starters");
  click("Food & recipes");
  fill("Title", "New breakfast");
  click("All starters");
  click("Tech & AI");
  expect(field("Process").value).toBe("Record a voiceover");
  fill("Process", "Record audio");
  click("Save and preview");
  expect(save.mock.calls[0][0].scenes[1].narration).toContain("Record audio.");
  click("All starters");
  click("Food & recipes");
  expect(field("Title").value).toBe("New breakfast");
});

it("moves long words into voice and captions while preserving the new short label", () => {
  openTech();
  const line = "Record a voiceover for this step.";
  fill("Process", line, "insertFromPaste");
  click("Move to spoken line");
  expect(field("Spoken line for Process").value).toBe(line);
  expect(field("Spoken line for Process").closest("details")!.open).toBe(true);
  expect(field("Process").value).toBe("");
  fill("Process", "Record");
  const read = [...document.querySelectorAll("summary")].find((s) =>
    s.textContent?.includes("Read script"),
  )!;
  act(() => read.click());
  const expected = "Collect notes. " + line + " Record a take.";
  expect(read.closest("details")!.textContent).toContain(expected);
  fill("Spoken line for Process", "x".repeat(111));
  expect(description("Spoken line for Process")).toContain("1 character over");
  click("Save and preview");
  expect(save).not.toHaveBeenCalled();
  fill("Spoken line for Process", line);
  click("All starters");
  click("Tech & AI");
  expect(field("Spoken line for Process").value).toBe(line);
  click("Save and preview");
  const body = save.mock.calls[0][0].scenes[1];
  expect(body.narration).toBe(expected);
  expect(body.staging.compose.elements[0].boxes[1]).toEqual({
    text: "Record",
    at: { line: 0, word: line },
  });
});

it.each(["🎙", "e\u0301"])(
  "keeps %s intact at and beyond layout limits",
  (ending) => {
    openTech();
    const exact = "x".repeat(14) + ending;
    fill("Process", exact);
    expect(field("Process").value).toBe(exact);
    expect(description("Process")).toContain("16 / 16");
    expect(field("Process").getAttribute("aria-invalid")).toBe("false");
    fill("Process", "x" + exact);
    expect(field("Process").value).toBe("x" + exact);
    expect(description("Process")).toContain("1 character over");
    expect(field("Process").getAttribute("aria-invalid")).toBe("true");
  },
);

it("describes and enforces all starter text limits without discarding edits", () => {
  openTech();
  act(() => document.querySelector("summary")!.click());
  for (const [name, limit] of Object.entries({
    "Channel name": 40,
    Title: 50,
    Input: 16,
    Process: 16,
    Output: 16,
    "Closing line": 110,
    Handle: 40,
  })) {
    const previous = field(name).value;
    expect(field(name).hasAttribute("maxlength")).toBe(false);
    fill(name, "x".repeat(limit + 1));
    expect(description(name)).toContain("1 character over");
    expect(field(name).value).toHaveLength(limit + 1);
    click("Save and preview");
    expect(save).not.toHaveBeenCalled();
    fill(name, previous);
  }
  click("Save and preview");
  expect(save).toHaveBeenCalledOnce();
});

it("allows manual styling without a kit and restores the selected look's color", () => {
  kits.mockReturnValue({ data: [] });
  openStarter();
  expect(field("Title style").value).toBe("illustrated");
  fill("Title style", "classic");
  fill("Handle", "@test");
  expect(description("Handle")).toContain("5 / 40");
  fill("Accent color", "#654321");
  fill("Look", "Studio");
  expect(field("Accent color").value).toBe("#654321");
  click("Clear");
  expect(field("Accent color").value).toBe(channelLooks.Studio.accent);
  expect(field("Handle").value).toBe("@test");
  expect(field("Title style").value).toBe("classic");
});

it("copies only available branding and preserves the creator's draft", () => {
  kits.mockReturnValue({
    data: [
      {
        id: "kit",
        name: "Kitchen",
        tokens: { accent: "#ABC", fontFamily: "Private font" },
        handle: " @kitchen ",
        logoAssetId: "private-logo",
        isDefault: true,
      },
      {
        id: "accent",
        name: "Berry",
        tokens: { accent: "#af0333" },
        handle: "invalid\nhandle",
      },
    ],
  });
  openStarter();
  expect(field("Handle").value).toBe("");
  fill("Title", "My own recipe");
  fill("Channel name", "Recipe journal");
  fill("Title style", "still");
  click("Use Kitchen");
  expect(field("Handle").value).toBe("@kitchen");
  expect(field("Accent color").value).toBe("#aabbcc");
  fill("Handle", "@chef");
  click("Use Berry");
  expect(field("Handle").value).toBe("@chef");
  expect(field("Accent color").value).toBe("#af0333");
  expect(field("Title style").value).toBe("still");
  expect(save).not.toHaveBeenCalled();
  click("Save and preview");
  expect(save).toHaveBeenCalledOnce();
  const board = save.mock.calls[0]![0];
  expect(board).toMatchObject({
    title: "My own recipe",
    pack: {
      channel: {
        profile: { name: "Recipe journal", accent: "#af0333", handle: "@chef" },
      },
    },
  });
  expect(
    board.scenes[0].staging.compose.elements[0].illustration,
  ).toMatchObject({
    still: true,
  });
  expect(board.scenes.at(-1).staging.compose.elements[0].by).toBe("@chef");
  expect(JSON.stringify(board)).not.toMatch(/private-logo|Private font/);
});

it("requires explicit local replacement for a provider voice even without keys", () => {
  kits.mockReturnValue({ data: [] });
  const starter = starters[0];
  const { episode } = compileSeries(
    starterBoard(
      starter,
      exampleCopy(starter),
      defaultStyle(starter),
      "Weekly",
    ),
  );
  const next = starterContinuation({
    ...episode,
    voice: {
      provider: "elevenlabs",
      language: "en",
      voiceId: "A".repeat(20),
      speed: 1,
    },
  })!;
  act(() => root.render(<ChannelStarters next={next} defaultOpen />));
  click("Use sample");
  click("Save and preview");
  expect(save).not.toHaveBeenCalled();
  const label = [...document.querySelectorAll("label")].find((el) =>
    el.textContent?.includes("Use local af_heart"),
  )!;
  act(() => label.querySelector("input")!.click());
  click("Save and preview");
  expect(save).toHaveBeenCalledOnce();
});

it("offers local samples and keeps a sequel override separate until defaults are approved", () => {
  kits.mockReturnValue({ data: [] });
  const starter = starters[0];
  const style = {
    ...defaultStyle(starter),
    accent: "#e38265",
    handle: "@tutor",
  };
  const first = compileSeries(
    starterBoard(starter, exampleCopy(starter), style, "Tutor"),
  ).episode;
  const next = starterContinuation(first)!;
  act(() => root.render(<ChannelStarters next={next} defaultOpen />));
  click("Use sample");
  act(() => document.querySelector("summary")!.click());
  expect(
    document.querySelectorAll('[aria-label="Title samples"] img'),
  ).toHaveLength(2);
  click("Spotlight · classic");
  expect(field("Title style").value).toBe("classic");
  expect(field("Accent color").value).toBe("#e38265");
  expect(field("Handle").value).toBe("@tutor");
  fill("Frame", "16:9");
  click("Save and preview");
  expect(save.mock.calls[0][1]).toEqual({ starterDefaults: next.style });
  act(() => field("Update channel defaults").click());
  click("Save and preview");
  expect(save.mock.calls[1][1]).toBeUndefined();
  expect(
    starterContinuation(compileSeries(save.mock.calls[1][0]).episode)?.style,
  ).toMatchObject({
    look: "Spotlight",
    motion: "classic",
    format: "16:9",
    handle: "@tutor",
  });
  expect(starterContinuation(first)!.style).toEqual(style);
});
