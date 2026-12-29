"use client";
import { useState } from "react";
import { z } from "zod";
import {
  joints,
  samplePose,
  stickSchema,
  type PoseKey,
  type StickPlan,
} from "@/series/stick-motion";
import { storyIds } from "@/series/stick-stories";
import { lookNames } from "@/series/stick-looks";
import { NativeSelect } from "@/components/ui/native-select";
import { Button } from "@/components/ui/button";

// Read just the editable slice and preserve unknown fields verbatim on write.
const boardSchema = z.looseObject({
  pack: z.looseObject({
    id: z.literal("stickman-skit"),
    cast: z
      .array(
        z.looseObject({
          id: z.string(),
          name: z.string(),
          rig: z.unknown().optional(),
        }),
      )
      .optional(),
    stickLook: z.enum(lookNames).optional(),
    directShots: z.boolean().optional(),
    autoStories: z.boolean().optional(),
  }),
  scenes: z
    .array(
      z.looseObject({
        headline: z.string(),
        staging: z
          .looseObject({
            locked: z.boolean().optional(),
            stick: stickSchema.optional(),
            speaker: z.string().optional(),
            additionalLines: z
              .array(z.looseObject({ speaker: z.string() }))
              .optional(),
          })
          .optional(),
      }),
    )
    .min(1),
});
function read(text: string) {
  try {
    return boardSchema.safeParse(JSON.parse(text)).data;
  } catch {
    return undefined;
  }
}
const names = {
  aF: "Front arm",
  aB: "Back arm",
  eF: "Front elbow",
  eB: "Back elbow",
  hF: "Front hip",
  hB: "Back hip",
  kF: "Front knee",
  kB: "Back knee",
  lean: "Torso",
  head: "Head",
};
type Joint = keyof typeof names;
type Point = [number, number];
const rad = Math.PI / 180;
const end = ([x, y]: Point, a: number, l: number): Point => [
  x + l * Math.sin(a * rad),
  y + l * Math.cos(a * rad),
];
function Figure({ pose: p, ghost }: { pose: PoseKey; ghost?: boolean }) {
  const hip: Point = [150, 217],
    neck = end(hip, 180 - p.lean, 99),
    head = end(neck, 180 - p.lean, 37),
    collar = end(neck, -p.lean, 15),
    front = end(collar, 90-p.lean, 10),
    back = end(collar, -90-p.lean, 10);
  const links = (
    [x, y]: Point,
    upper: Joint,
    lower: Joint,
    length: number,
    back = false,
  ) => {
    const a = end([x, y], p[upper], length),
      b = end(a, p[upper] + p[lower], length - 4);
    return (
      <g opacity={back ? 0.58 : 1}>
        <polyline
          points={[[x, y], a, b].join(" ")}
          fill="none"
          strokeWidth={7}
        />
        <circle
          data-handle={upper}
          data-origin={[x, y].join()}
          cx={a[0]}
          cy={a[1]}
          r={9}
        />
        <circle
          data-handle={lower}
          data-origin={a.join()}
          data-parent={p[upper]}
          cx={b[0]}
          cy={b[1]}
          r={10}
        />
      </g>
    );
  };
  return (
    <g
      stroke={ghost ? "#94a3b8" : "#62e6d6"}
      opacity={ghost ? 0.32 : 1}
      strokeWidth={3}
      strokeLinecap="round"
      fill="#15263d"
      pointerEvents={ghost ? "none" : "auto"}
    >
      <path d={`M${back} L${front}`} strokeWidth={7} />
      {links(back, "aB", "eB", 51, true)}
      {links(hip, "hB", "kB", 62, true)}
      <path d={`M${hip} L${neck}`} strokeWidth={8} />
      <g transform={`translate(${head}) rotate(${p.head + p.lean * 0.4})`}>
        <circle r={30} />
        <path d="M-2 -5h1m15 0h1M0 10h12" strokeWidth={5} />
      </g>
      {links(hip, "hF", "kF", 62)}
      {links(front, "aF", "eF", 51)}
    </g>
  );
}
export function StickEditor({
  input,
  onEdit,
  busy,
}: {
  input: string;
  onEdit: (s: string) => void;
  busy: boolean;
}) {
  const [scene, pick] = useState(0),
    [selected, select] = useState(""),
    [time, seek] = useState(0);
  const board = read(input);
  if (!board || board.pack.world) return null;
  const index = Math.min(scene, board.scenes.length - 1);
  const current = board.scenes[index],
    s = current.staging;
  const stick = s?.stick ?? {};
  const cast = board.pack.cast ?? [
    { id: "ana", name: "Ana" },
    { id: "bob", name: "Bob" },
  ];
  const speaking = new Set([
    s?.speaker,
    ...(s?.additionalLines ?? []).map((l) => l.speaker),
  ]);
  const available = cast.filter(
    (c) => !("rig" in c && c.rig) && (cast.length <= 2 || speaking.has(c.id)),
  );
  const actor =
    available.find((c) => c.id === selected)?.id ?? available[0]?.id;
  const tracks = stick.tracks ?? [],
    keys = tracks.find((t) => t.actor === actor)?.keys ?? [];
  const pose = samplePose(keys, time),
    previous = keys.filter((k) => k.at < time).at(-1);
  const here = keys.find((k) => k.at === time);
  const updatePack = (change: Partial<typeof board.pack>) =>
    onEdit(
      JSON.stringify({ ...board, pack: { ...board.pack, ...change } }, null, 2),
    );
  const update = (change: Partial<StickPlan>) => {
    const scenes = board.scenes.map((scene, i) =>
      i !== index
        ? scene
        : { ...scene, staging: { ...s, stick: { ...stick, ...change } } },
    );
    onEdit(JSON.stringify({ ...board, scenes }, null, 2));
  };
  function save(next: PoseKey[]) {
    if (!actor) return;
    const rest = tracks.filter((t) => t.actor !== actor);
    const track = {
      ...tracks.find((t) => t.actor === actor),
      actor,
      keys: next.length ? next : undefined,
    };
    if (track.gait || track.walk || track.reach || track.keys) rest.push(track);
    update({ tracks: rest.length ? rest : undefined });
  }
  function put(change: Partial<PoseKey>) {
    if (!here && keys.length >= 48) return;
    save(
      [...keys.filter((k) => k.at !== time), { ...pose, ...change }].sort(
        (a, b) => a.at - b.at,
      ),
    );
  }
  return (
    <details className="rounded-lg border p-3 text-sm">
      <summary className="cursor-pointer font-semibold">
        Stickman 2.0 · Direction and poses
      </summary>
      <fieldset disabled={busy} className="mt-3 grid gap-3">
        <div className="grid gap-2 sm:grid-cols-2">
          <label>
            Episode look
            <NativeSelect
              value={board.pack.stickLook ?? ""}
              onChange={(e) => {
                updatePack({
                  stickLook: e.target.value
                    ? z.enum(lookNames).parse(e.target.value)
                    : undefined,
                });
              }}
            >
              <option value="">Original look</option>
              {lookNames.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </NativeSelect>
          </label>
          <label>
            Scene
            <NativeSelect
              value={index}
              onChange={(e) => {
                pick(+e.target.value);
                seek(0);
                select("");
              }}
            >
              {board.scenes.map((sc, i) => (
                <option key={i} value={i}>
                  {i + 1} · {sc.headline}
                </option>
              ))}
            </NativeSelect>
          </label>
        </div>
        <label>
          <input
            type="checkbox"
            checked={!!board.pack.autoStories}
            onChange={(e) => {
              updatePack({ autoStories: e.target.checked });
            }}
          />{" "}
          Match choreography to the dialogue
        </label>
        <label>
          <input
            type="checkbox"
            checked={!!board.pack.directShots}
            onChange={(e) => updatePack({ directShots: e.target.checked })}
          />{" "}
          Direct shots and pauses across the conversation
        </label>
        {s?.locked ? (
          <p>Unlock this scene before editing its poses.</p>
        ) : (
          <>
            <div className="grid gap-2 sm:grid-cols-2">
              <label>
                Story
                <NativeSelect
                  disabled={
                    !!(
                      s?.compose ||
                      s?.reaction ||
                      (s?.continuity &&
                        typeof s.continuity === "object" &&
                        "pass" in s.continuity)
                    )
                  }
                  value={stick.story ?? (stick.auto === false ? "off" : "")}
                  onChange={(e) =>
                    update({
                      story: storyIds.find((k) => k === e.target.value),
                      auto: e.target.value === "off" ? false : undefined,
                    })
                  }
                >
                  <option value="">Episode default</option>
                  <option value="off">Keep staging</option>
                  {storyIds.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </NativeSelect>
              </label>
              <label>
                Camera
                <NativeSelect
                  value={stick.camera ?? ""}
                  disabled={!!(s?.compose || s?.direction)}
                  onChange={(e) =>
                    update({
                      camera: stickSchema.shape.camera.parse(
                        e.target.value || undefined,
                      ),
                    })
                  }
                >
                  <option value="">Default shot</option>
                  {stickSchema.shape.camera.unwrap().options.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </NativeSelect>
              </label>
            </div>
            {actor && (
              <>
                <label>
                  Pose track
                  <NativeSelect
                    value={actor}
                    onChange={(e) => select(e.target.value)}
                  >
                    {available.map((c) => (
                      <option value={c.id} key={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <svg
                      aria-label="Pose preview"
                      className="h-64 w-full touch-none rounded-lg bg-slate-950 [&_circle[data-handle]]:cursor-grab"
                      viewBox="0 0 300 360"
                      onPointerDown={(e) => {
                        if (
                          e.target instanceof SVGCircleElement &&
                          e.target.dataset.handle
                        )
                          e.target.setPointerCapture(e.pointerId);
                      }}
                      onPointerMove={(e) => {
                        if (
                          !(e.target instanceof SVGCircleElement) ||
                          !e.target.hasPointerCapture(e.pointerId)
                        )
                          return;
                        const node = e.target,
                          ctm = e.currentTarget.getScreenCTM(),
                          joint = joints.find((j) => j === node.dataset.handle);
                        if (!ctm || !joint) return;
                        const pos = new DOMPoint(
                          e.clientX,
                          e.clientY,
                        ).matrixTransform(ctm.inverse());
                        const [x, y] = node.dataset
                          .origin!.split(",")
                          .map(Number);
                        const value =
                          Math.atan2(pos.x - x, pos.y - y) / rad -
                          Number(node.dataset.parent ?? 0);
                        put({
                          [joint]: Math.round(((value + 540) % 360) - 180),
                        });
                      }}
                    >
                      {previous && <Figure pose={previous} ghost />}
                      <Figure pose={pose} />
                    </svg>
                    <p className="text-muted-foreground mt-1 text-xs">
                      Drag a joint or adjust angles. The faded figure shows the
                      previous key. Preview compilation for the final rig and
                      camera.
                    </p>
                  </div>
                  <div>
                    {joints.map((j) => (
                      <label
                        className="grid grid-cols-[6rem_1fr_3rem] items-center gap-1 text-xs"
                        key={j}
                      >
                        {names[j]}
                        <input
                          className="w-full"
                          type="range"
                          value={pose[j]}
                          min={-180}
                          max={180}
                          onChange={(e) => put({ [j]: +e.target.value })}
                        />
                        <span>{Math.round(pose[j])}°</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {keys.map((k) => (
                    <Button
                      type="button"
                      variant={time === k.at ? "default" : "outline"}
                      size="sm"
                      key={k.at}
                      onClick={() => seek(k.at)}
                    >
                      {k.at}s
                    </Button>
                  ))}
                </div>
                <label>
                  Scene time · {time}s
                  <input
                    aria-label="Scene time"
                    type="range"
                    className="block w-full"
                    min={0}
                    max={Math.min(
                      600,
                      Math.max(6, (keys.at(-1)?.at ?? 0) + 1, time),
                    )}
                    step={0.05}
                    value={time}
                    onChange={(e) => seek(+e.target.value)}
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <label>
                    Seconds{" "}
                    <input
                      type="number"
                      className="w-20 rounded border p-1"
                      step={0.05}
                      min={0}
                      max={600}
                      value={time}
                      onChange={(e) =>
                        seek(Math.min(600, Math.max(0, +e.target.value)))
                      }
                    />
                  </label>
                  <label>
                    Easing{" "}
                    <select
                      value={pose.ease}
                      onChange={(e) =>
                        put({ ease: e.target.value as PoseKey["ease"] })
                      }
                    >
                      {["smooth", "linear", "hold"].map((k) => (
                        <option key={k}>{k}</option>
                      ))}
                    </select>
                  </label>
                  <Button
                    type="button"
                    size="sm"
                    disabled={!!here || keys.length >= 48}
                    onClick={() => put({})}
                  >
                    Add key
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!here}
                    onClick={() => save(keys.filter((k) => k.at !== time))}
                  >
                    Remove key
                  </Button>
                </div>
              </>
            )}
          </>
        )}
      </fieldset>
    </details>
  );
}
