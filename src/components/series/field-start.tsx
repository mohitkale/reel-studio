"use client";
import { useState } from "react";
import { fieldBoard, fieldDefaults } from "@/series/field-note";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { GuidedStart } from "./guided-start";
export function FieldStart({
  label = "Teach or explain",
  initialTitle = "A closer look",
  mode = fieldDefaults.mode,
}: { label?: string; initialTitle?: string; mode?: string } = {}) {
  const [v, set] = useState({ ...fieldDefaults, mode });
  function field(
    k: Exclude<keyof typeof v, "reviewed">,
    label: string,
    maxLength = 80,
    type = "text",
  ) {
    return (
      <label>
        {label}
        <Input
          maxLength={maxLength}
          type={type}
          value={v[k]}
          onChange={(e) => set({ ...v, [k]: e.target.value, reviewed: false })}
        />
      </label>
    );
  }
  return (
    <GuidedStart
      label={label}
      initialTitle={initialTitle}
      build={(title, format) => fieldBoard(title, format, v)}
    >
      <label>
        Story
        <NativeSelect
          value={v.mode}
          onChange={(e) => set({ ...v, mode: e.target.value, reviewed: false })}
        >
          <option value="chart">Compare two numbers</option>
          <option value="history">Explain a historical record</option>
          <option value="math">Solve a linear equation</option>
        </NativeSelect>
      </label>
      {v.mode === "math" ? (
        <>
          <p>
            Show the equation, pause for three seconds, then walk through the
            verified solution.
          </p>
          <div className="grid grid-cols-2 gap-2">
            {field("coefficient", "Coefficient of x")}
            {field("constant", "Add")}
            {field("rhs", "Equals")}
            {field("answer", "Expected x")}
          </div>
        </>
      ) : (
        <>
          {field("question", "Opening question", 400)}
          {field("source", "Source title", 90)}
          {field("date", "Publication date (optional)", 10, "date")}
          {field("excerpt", "Exact excerpt", 140)}
          {field("claim", "What the record shows", 400)}
          {v.mode === "chart" && (
            <div className="grid grid-cols-2 gap-2">
              {field("first", "First label", 40)}
              {field("a", "First value")}
              {field("second", "Second label", 40)}
              {field("b", "Second value")}
              {field("unit", "Common unit", 16)}
            </div>
          )}
          <label>
            <input
              type="checkbox"
              checked={v.reviewed}
              onChange={(e) => set({ ...v, reviewed: e.target.checked })}
            />{" "}
            I checked these words and figures against the source.
          </label>
        </>
      )}
    </GuidedStart>
  );
}
