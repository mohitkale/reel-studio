"use client";
import { useState } from "react";
import { lessonBoard, lessonDefaults } from "@/series/lesson-start";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { GuidedStart } from "./guided-start";
export function LessonStart({
  label = "Kids activity",
  initialTitle = "Play with Moss and Pip",
  kind = lessonDefaults.kind,
}: { label?: string; initialTitle?: string; kind?: string } = {}) {
  const [v, set] = useState({ ...lessonDefaults, kind });
  const input = (
    name:
      "opening" | "first" | "second" | "question" | "ending" | "alternative",
    label: string,
    max = 400,
  ) => (
    <label>
      {label}
      <Input
        value={v[name]}
        maxLength={max}
        onChange={(e) => set({ ...v, [name]: e.target.value })}
      />
    </label>
  );
  return (
    <GuidedStart
      label={label}
      initialTitle={initialTitle}
      build={(title, format) => lessonBoard(title, format, v)}
    >
      <label>
        Activity
        <NativeSelect
          value={v.kind}
          onChange={(e) => set({ ...v, kind: e.target.value })}
        >
          <option value="count">Count and find</option>
          <option value="shapes">Shapes and colours</option>
          <option value="choice">Animal friendship</option>
        </NativeSelect>
      </label>
      {input("opening", "Welcome line")}
      {v.kind === "choice" ? (
        <>
          {input("question", "Spoken question")}
          {input("first", "Choice one", 24)}
          {input("ending", "First ending", 160)}
          {input("second", "Choice two", 24)}
          {input("alternative", "Second ending", 160)}
        </>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <label>
            Object
            <NativeSelect
              value={v.shape}
              onChange={(e) => set({ ...v, shape: e.target.value })}
            >
              {["star", "leaf", "circle", "triangle", "square"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </NativeSelect>
          </label>
          <label>
            Colour
            <NativeSelect
              value={v.color}
              onChange={(e) => set({ ...v, color: e.target.value })}
            >
              {["gold", "red", "green", "blue", "purple"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </NativeSelect>
          </label>
        </div>
      )}
      {v.kind === "count" ? (
        <>
          <label>
            How many?
            <Input
              type="number"
              min={1}
              max={v.more ? 7 : 8}
              value={v.count}
              onChange={(e) => set({ ...v, count: Number(e.target.value) })}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={v.more}
              onChange={(e) => set({ ...v, more: e.target.checked })}
            />{" "}
            Add one more in a second round
          </label>
        </>
      ) : (
        <label>
          {v.kind === "choice" ? "Ending to play" : "Target position"}
          <NativeSelect
            value={v.selected}
            onChange={(e) => set({ ...v, selected: Number(e.target.value) })}
          >
            <option value={0}>First</option>
            <option value={1}>Second</option>
          </NativeSelect>
        </label>
      )}
      <label>
        Time to think · {v.hold} seconds
        <Input
          type="range"
          min={1}
          max={10}
          value={v.hold}
          onChange={(e) => set({ ...v, hold: Number(e.target.value) })}
        />
      </label>
      <p className="text-muted-foreground">
        The answer follows the pause. Review the whole story with sound and
        check that the question, answer and pace suit your audience.
      </p>
    </GuidedStart>
  );
}
