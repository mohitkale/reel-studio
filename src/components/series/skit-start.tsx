"use client";
import { useState, useId } from "react";
import { startShow } from "@/series/skit-show";
import {
  defaultSkit,
  parseDialogue,
  skitBoard,
  withPair,
  type SkitOptions,
} from "@/series/skit";
import { SkitPairPicker } from "./skit-pair-picker";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { GuidedStart } from "./guided-start";
import { KokoroVoiceField } from "./voice-picker";
export function SkitStart({
  label = "Stickman skit",
  initialTitle = "Just checking",
}: { label?: string; initialTitle?: string } = {}) {
  const [show, setShow] = useState("");
  const [options, set] = useState<SkitOptions>(defaultSkit),
    id = useId();
  let names: string[] = [];
  try {
    names =
      options.pair?.cast.map((c) => c.name) ??
      parseDialogue(options.script).names;
  } catch {
    /* Full validation on submit. */
  }
  const choices = (
    field: "set" | "item" | "shot" | "pose",
    label: string,
    values: string[],
  ) => (
    <label>
      {label}
      <NativeSelect
        value={options[field]}
        onChange={(e) => set({ ...options, [field]: e.target.value })}
      >
        {values.map((v) => (
          <option key={v} value={v}>
            {v || "None"}
          </option>
        ))}
      </NativeSelect>
    </label>
  );
  return (
    <GuidedStart
      label={label}
      initialTitle={initialTitle}
      build={(title, format) =>
        startShow(skitBoard(title, format, options), show)
      }
    >
      <SkitPairPicker
        pair={options.pair}
        onPick={(pair) => {
          if (!show.trim() || show === options.pair?.name)
            setShow(pair?.name ?? "");
          set(withPair(options, pair));
        }}
      />
      <label>
        Show name (optional, enables Next episode)
        <Input
          value={show}
          maxLength={48}
          onChange={(e) => setShow(e.target.value)}
        />
      </label>
      <label>
        Two speakers, one line per turn. A blank line starts a new scene.
        <Textarea
          className="min-h-44"
          value={options.script}
          onChange={(e) => set({ ...options, script: e.target.value })}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        {(["left", "right"] as const).map((side, i) => (
          <KokoroVoiceField
            key={side}
            id={id + side}
            label={(names[i] ?? "Speaker " + (i + 1)) + " · " + side}
            value={options[side]}
            onChange={(v) => v && set({ ...options, [side]: v })}
          />
        ))}
        {choices("set", "Location", [
          "home",
          "office",
          "coffee-shop",
          "classroom",
          "outdoors",
          "stage",
        ])}
        {choices("item", "Prop", [
          "",
          "phone",
          "coffee",
          "laptop",
          "sign",
          "trophy",
          "rocket",
        ])}
        {options.item && (
          <label>
            Held by
            <NativeSelect
              value={options.holder}
              onChange={(e) => set({ ...options, holder: e.target.value })}
            >
              <option value="a">{names[0] ?? "First speaker"}</option>
              <option value="b">{names[1] ?? "Second speaker"}</option>
            </NativeSelect>
          </label>
        )}
        {choices("shot", "Final shot", [
          "reaction",
          "wide",
          "medium",
          "two-shot",
          "detail",
        ])}
        {choices("pose", "Final scene gesture", [
          "auto",
          "facepalm",
          "point",
          "shrug",
          "think",
          "celebrate",
        ])}
        <label>
          Pause after first line of final scene (s)
          <Input
            type="number"
            min={0}
            max={8}
            step={0.1}
            value={options.pause}
            onChange={(e) => set({ ...options, pause: Number(e.target.value) })}
          />
        </label>
      </div>
    </GuidedStart>
  );
}
