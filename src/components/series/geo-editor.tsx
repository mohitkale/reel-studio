"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Camera, Globe2, Route, X } from "lucide-react";
import {
  atlasMapSchema,
  mapStyleSchema,
  rasterCovers,
  resolveStop,
  type AtlasMap,
} from "@/series/atlas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { GeoPlace } from "./geo-place";
import { GeoLayers } from "./geo-layers";

type Cue = NonNullable<AtlasMap["camera"]>[number];
type Lines = { text: string }[];
type Point = AtlasMap["center"];

// Remap by position, never by label or coordinate. A round trip may visit
// the same place twice, with a different camera move at each visit.
function reorder(map: AtlasMap, from: number, to: number | null): AtlasMap {
  const order = map.stops.map((_, i) => i);
  order.splice(from, 1);
  if (to !== null) order.splice(to, 0, from);
  const index = (old: number) => order.indexOf(old);
  const next = { ...map, stops: order.map((i) => map.stops[i]) };
  if (map.camera)
    next.camera = map.camera.map((c) =>
      c.stop === undefined ? c : { ...c, stop: index(c.stop) },
    );
  if (map.flight) next.flight = { ...map.flight, stop: index(map.flight.stop) };
  if (map.flow)
    next.flow = {
      ...map.flow,
      links: map.flow.links.map((link) => ({
        ...link,
        from: index(link.from),
        to: index(link.to),
      })),
    };
  if (to === null && map.journey) {
    next.journey = {
      ...map.journey,
      legs: map.journey.legs.filter((_, i) => i !== Math.max(0, from - 1)),
    };
  }
  return next;
}

function Amount({
  label,
  value,
  min,
  max,
  change,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  change: (n: number) => void;
}) {
  const [invalid, setInvalid] = useState<{ text: string; original: number }>();
  const issue = invalid?.original === value ? invalid : undefined;
  return (
    <label className="grid min-w-0 gap-1">
      {label}
      <Input
        type="number"
        step="any"
        min={min}
        max={max}
        aria-label={label}
        aria-invalid={!!issue}
        value={issue?.text ?? value}
        onChange={(e) => {
          const n = e.currentTarget.valueAsNumber;
          if (!(n >= min && n <= max))
            return setInvalid({ text: e.target.value, original: value });
          setInvalid(undefined);
          change(n);
        }}
      />
      {issue && (
        <span role="alert" className="text-destructive text-xs">
          Use {min} to {max}. The last valid value is still in use.
        </span>
      )}
    </label>
  );
}

function Position({
  name,
  point,
  change,
}: {
  name: string;
  point: Point;
  change: (p: Point) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Amount
        label={name + " longitude"}
        min={-180}
        max={180}
        value={point[0]}
        change={(x) => change([x, point[1]])}
      />
      <Amount
        label={name + " latitude"}
        min={-90}
        max={90}
        value={point[1]}
        change={(y) => change([point[0], y])}
      />
    </div>
  );
}

function StopLabel({
  name,
  index,
  change,
}: {
  name: string;
  index: number;
  change: (s: string) => void;
}) {
  // Schema normalization trims spaces. Keep a trailing space while typing
  // a multi-word name, without committing a blank label to the scene.
  const [pending, setPending] = useState<{ name: string; text: string }>();
  const value = pending?.name === name ? pending.text : name;
  const blank = !value.trim();
  return (
    <div className="min-w-0">
      <Input
        value={value}
        maxLength={45}
        aria-label={"Stop " + (index + 1) + " label"}
        aria-invalid={blank}
        onChange={(e) => {
          const text = e.target.value;
          const normalized = text.trim();
          setPending({ name: normalized || name, text });
          if (normalized && normalized !== name) change(normalized);
        }}
        onBlur={() => setPending(undefined)}
      />
      {blank && (
        <p role="alert" className="text-destructive text-xs">
          Enter a label to replace {name}.
        </p>
      )}
    </div>
  );
}

function Timing({
  name,
  at,
  lines,
  change,
}: {
  name: string;
  at: Cue["at"];
  lines: Lines;
  change: (at: Cue["at"]) => void;
}) {
  const cue = typeof at === "number" ? { t: at } : at;
  const line = cue.line;
  const fromEnd = cue.end !== undefined;
  const text = line !== undefined ? lines[line]?.text : undefined;
  return (
    <>
      <label className="grid min-w-0 grid-cols-1 gap-1">
        {name} line
        <NativeSelect
          aria-label={name + " line"}
          value={line ?? (fromEnd ? "end" : "time")}
          onChange={(e) => {
            const v = e.target.value;
            change(
              v === "time" ? 0 : v === "end" ? { end: 0 } : { line: Number(v) },
            );
          }}
        >
          {lines.map((l, i) => (
            <option key={i} value={i}>
              {i + 1} · {l.text.slice(0, 48)}
            </option>
          ))}
          <option value="time">Seconds from start</option>
          <option value="end">Seconds before end</option>
        </NativeSelect>
      </label>
      {line === undefined ? (
        <Amount
          label={name + " seconds"}
          min={0}
          max={3600}
          value={cue.t ?? cue.end ?? 0}
          change={(v) =>
            change(
              typeof at === "number"
                ? v
                : fromEnd
                  ? { ...cue, end: v }
                  : { ...cue, t: v },
            )
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <label className="grid min-w-0 gap-1">
            {name} word
            <Input
              aria-label={name + " word"}
              placeholder="Optional"
              maxLength={80}
              value={cue.word ?? ""}
              disabled={cue.at === "end"}
              onChange={(e) =>
                change({ ...cue, word: e.target.value || undefined })
              }
            />
          </label>
          <label className="grid min-w-0 gap-1">
            Line anchor
            <NativeSelect
              aria-label={name + " anchor"}
              value={cue.at ?? "start"}
              onChange={(e) =>
                change({
                  ...cue,
                  at: e.target.value === "end" ? "end" : "start",
                  word: undefined,
                })
              }
            >
              <option value="start">Start or word</option>
              <option value="end">End of line</option>
            </NativeSelect>
          </label>
          {(text === undefined || (cue.word && !text.includes(cue.word))) && (
            <p role="alert" className="text-destructive col-span-full text-xs">
              Choose a spoken line and copy the exact word or phrase.
            </p>
          )}
        </div>
      )}
      {cue.offset !== undefined && (
        <Amount
          label={name + " offset"}
          min={-10}
          max={10}
          value={cue.offset}
          change={(offset) => change({ ...cue, offset })}
        />
      )}
    </>
  );
}

export function GeoEditor({
  map,
  lines,
  onChange,
}: {
  map: AtlasMap;
  lines: Lines;
  onChange: (map: AtlasMap) => void;
}) {
  const [problem, warn] = useState("");
  const { stops, camera = [], flight, journey } = map;
  const first = lines.length ? { line: 0 } : 0;
  function update(patch: Partial<AtlasMap>) {
    const next = { ...map, ...patch };
    const result = atlasMapSchema.safeParse(next);
    if (!result.success) {
      const issue = result.error.issues[0];
      return warn(issue.path.join(" / ") + " · " + issue.message);
    }
    warn("");
    onChange(next);
  }
  function move(from: number, to: number | null) {
    if (to === null) {
      if (
        camera.some((c) => c.stop === from) ||
        flight?.stop === from ||
        map.flow?.links.some((l) => l.from === from || l.to === from)
      )
        return warn(
          "Move or remove the camera, flight or flow linked to this stop first.",
        );
      if (
        journey &&
        (journey.kind === "recorded" ||
          (stops.length === 2 && !journey.borders?.length))
      )
        return warn(
          "Remove the route in Overlays & sources before dropping a recorded stop or the last timed leg.",
        );
      if (stops.length === 1 && camera.some((c) => c.kind === "fit-route"))
        return warn(
          "Remove the route framing cue before dropping the last stop.",
        );
    }
    update(reorder(map, from, to));
  }
  function edit(i: number, patch: Partial<AtlasMap["stops"][number]>) {
    update({ stops: stops.map((s, k) => (i === k ? { ...s, ...patch } : s)) });
  }
  function target(name: string, index: number, change: (i: number) => void) {
    return (
      <label className="grid min-w-0 gap-1">
        {name} stop
        <NativeSelect
          aria-label={name + " stop"}
          value={index}
          onChange={(e) => change(Number(e.target.value))}
        >
          {stops.map((s, i) => (
            <option key={i} value={i}>
              {i + 1} · {resolveStop(s).label}
            </option>
          ))}
        </NativeSelect>
      </label>
    );
  }
  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 text-sm">
      <section className="grid min-w-0 gap-2" aria-label="Route stops">
        <h4 className="flex items-center gap-2 font-semibold">
          <Route className="text-primary size-4" aria-hidden />
          Stops · {stops.length}/8
        </h4>
        {stops.map((s, i) => {
          const name = "stop " + (i + 1),
            place = resolveStop(s);
          return (
            <div className="grid min-w-0 gap-1" key={i}>
              <div className="flex items-start gap-1">
                <span className="text-muted-foreground w-4 shrink-0 py-2 text-xs tabular-nums">
                  {i + 1}
                </span>
                <StopLabel
                  key={place.point.join(",")}
                  name={s.label ?? place.label}
                  index={i}
                  change={(label) => edit(i, { label })}
                />
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  aria-label={"Move " + name + " up"}
                  disabled={!i}
                  onClick={() => move(i, i - 1)}
                >
                  <ArrowUp />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  aria-label={"Move " + name + " down"}
                  disabled={i === stops.length - 1}
                  onClick={() => move(i, i + 1)}
                >
                  <ArrowDown />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label={"Remove " + name}
                  onClick={() => move(i, null)}
                >
                  <X />
                </Button>
              </div>
              <details className="text-xs">
                <summary className="text-muted-foreground cursor-pointer pl-5">
                  {"region" in s && s.region ? s.region + " · " : ""}
                  {place.point[0]}°, {place.point[1]}°
                </summary>
                {"point" in s ? (
                  <Position
                    name={"Stop " + (i + 1)}
                    point={s.point}
                    change={(point) => edit(i, { point })}
                  />
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="link"
                    onClick={() =>
                      update({
                        stops: stops.map((v, k) => (k === i ? place : v)),
                      })
                    }
                  >
                    Use editable coordinates
                  </Button>
                )}
              </details>
            </div>
          );
        })}
        {journey && (
          <p className="text-muted-foreground text-xs">
            Timing follows the order of route legs. Check the route against its
            source after edits.
          </p>
        )}
        {stops.length < 8 && (
          <GeoPlace
            disabled={journey?.kind === "recorded"}
            onAdd={(stop) => {
              const more = [...stops, stop];
              if (!journey || !stops.length) return update({ stops: more });
              const previous = journey.legs.at(-1);
              update({
                stops: more,
                journey: {
                  ...journey,
                  legs: [
                    ...journey.legs,
                    { at: previous?.at ?? 0, dur: previous?.dur ?? 1 },
                  ],
                },
              });
            }}
          />
        )}
        {journey?.kind === "recorded" && (
          <p className="text-muted-foreground text-xs">
            Remove the measured route in Overlays &amp; sources to change the
            number of stops.
          </p>
        )}
        {problem && (
          <p role="alert" className="text-destructive text-xs">
            {problem}
          </p>
        )}
      </section>

      <section
        aria-label="Map appearance"
        className="grid min-w-0 grid-cols-2 gap-2 border-t pt-3"
      >
        <label>
          Framing
          <NativeSelect
            value={map.fit ?? "manual"}
            onChange={(e) => update({ fit: e.target.value as AtlasMap["fit"] })}
          >
            <option value="auto">Auto-fit all</option>
            <option value="route">Fit route</option>
            <option value="manual">Manual</option>
          </NativeSelect>
        </label>
        <label>
          Projection
          <NativeSelect
            value={map.projection}
            onChange={(e) =>
              update({ projection: e.target.value as AtlasMap["projection"] })
            }
          >
            <option value="equirectangular">Equirectangular</option>
            <option value="mercator">Mercator</option>
          </NativeSelect>
        </label>
        <label>
          Map style
          <NativeSelect
            value={map.style ?? ""}
            onChange={(e) =>
              update({
                style: e.target.value
                  ? mapStyleSchema.parse(e.target.value)
                  : undefined,
              })
            }
          >
            <option value="">Classic</option>
            {mapStyleSchema.options.map((s) => (
              <option key={s} value={s}>
                {s[0].toUpperCase() + s.slice(1)}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label>
          Labels
          <NativeSelect
            value={map.labels ?? ""}
            onChange={(e) =>
              update({
                labels: (e.target.value as AtlasMap["labels"]) || undefined,
              })
            }
          >
            <option value="">Automatic</option>
            <option value="compact">Numbered pins</option>
            <option value="full">Full names</option>
          </NativeSelect>
        </label>
        {(!map.fit || map.fit === "manual") && (
          <div className="col-span-full grid gap-2">
            <Position
              name="Center"
              point={map.center}
              change={(center) => update({ center })}
            />
            <Amount
              label="Zoom"
              value={map.zoom}
              min={1}
              max={48}
              change={(zoom) => update({ zoom })}
            />
          </div>
        )}
        {map.fit === "route" && !stops.length && (
          <p className="col-span-full text-xs">
            Add a stop to fit the route. Using the saved center for now.
          </p>
        )}
        {map.raster && !rasterCovers(map) && (
          <p role="alert" className="text-warning col-span-full text-xs">
            The image projection or extent no longer matches the map. Preview
            uses the vector atlas.
          </p>
        )}
        {map.projection === "mercator" &&
          [map.center, ...stops.map((s) => resolveStop(s).point)].some(
            (p) => Math.abs(p[1]) > 85.05113,
          ) && (
            <p className="col-span-full text-xs">
              Mercator clips polar latitudes. Choose Equirectangular for the
              poles.
            </p>
          )}
      </section>

      <section
        className="grid min-w-0 grid-cols-1 gap-2 border-t pt-3"
        aria-label="Map camera"
      >
        <h4 className="flex items-center gap-2 font-semibold">
          <Camera aria-hidden className="text-primary size-4" />
          Camera
        </h4>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="accent-primary size-4"
            checked={!!map.reducedMotion}
            onChange={(e) => update({ reducedMotion: e.target.checked })}
          />{" "}
          Reduced motion
        </label>
        {map.reducedMotion && (
          <p className="text-muted-foreground text-xs">
            The still map keeps your saved camera cues for later.
          </p>
        )}
        {flight && (
          <div className="bg-muted/30 grid min-w-0 grid-cols-1 gap-2 rounded-xl border p-3">
            <strong>Globe flight</strong>
            {target("Flight", flight.stop, (stop) =>
              update({ flight: { ...flight, stop } }),
            )}
            <Timing
              name="Flight"
              lines={lines}
              at={flight.at}
              change={(at) => update({ flight: { ...flight, at } })}
            />
            <Amount
              label="Flight duration"
              value={flight.dur}
              min={0.25}
              max={60}
              change={(dur) => update({ flight: { ...flight, dur } })}
            />
            {flight.returnAt !== undefined && (
              <Timing
                name="Return"
                lines={lines}
                at={flight.returnAt}
                change={(returnAt) =>
                  update({ flight: { ...flight, returnAt } })
                }
              />
            )}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => update({ flight: undefined })}
            >
              Remove globe flight
            </Button>
          </div>
        )}
        {camera.map((cue, i) => {
          const name = "Cue " + (i + 1);
          const change = (replacement: Cue) =>
            update({
              camera: camera.map((c, k) => (k === i ? replacement : c)),
            });
          const defaults: Record<Cue["kind"], Partial<Cue>> = {
            focus: { stop: 0 },
            pan: { center: map.center },
            zoom: { zoom: map.zoom },
            hold: {},
            "fit-route": {},
          };
          return (
            <div
              key={i}
              className="bg-muted/30 grid min-w-0 grid-cols-1 gap-2 rounded-xl border p-3"
            >
              <div className="flex items-center justify-between">
                <strong>{name}</strong>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label={"Remove cue " + (i + 1)}
                  onClick={() =>
                    update({ camera: camera.filter((_, k) => k !== i) })
                  }
                >
                  <X />
                </Button>
              </div>
              <label>
                Movement
                <NativeSelect
                  aria-label={name + " movement"}
                  value={cue.kind}
                  onChange={(e) => {
                    const kind = e.target.value as Cue["kind"];
                    change({
                      kind,
                      at: cue.at,
                      dur: cue.dur,
                      ...defaults[kind],
                    });
                  }}
                >
                  <option value="focus" disabled={!stops.length}>
                    Focus on a stop
                  </option>
                  <option value="pan">Pan to coordinates</option>
                  <option value="zoom">Zoom</option>
                  <option value="fit-route" disabled={!stops.length}>
                    Fit route
                  </option>
                  <option value="hold">Hold still</option>
                </NativeSelect>
              </label>
              {cue.stop !== undefined &&
                target(name, cue.stop, (stop) => change({ ...cue, stop }))}
              {cue.center && (
                <Position
                  name={name}
                  point={cue.center}
                  change={(center) => change({ ...cue, center })}
                />
              )}
              {cue.kind === "focus" && (
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={cue.zoom !== undefined}
                    onChange={(e) =>
                      change({
                        ...cue,
                        zoom: e.target.checked ? map.zoom : undefined,
                      })
                    }
                  />
                  Change zoom
                </label>
              )}
              {cue.zoom !== undefined && (
                <Amount
                  label={name + " zoom"}
                  min={1}
                  max={48}
                  value={cue.zoom}
                  change={(zoom) => change({ ...cue, zoom })}
                />
              )}
              <Timing
                name={name}
                lines={lines}
                at={cue.at}
                change={(at) => change({ ...cue, at })}
              />
              <Amount
                label={name + " duration"}
                min={0.05}
                max={60}
                value={cue.dur}
                change={(dur) => change({ ...cue, dur })}
              />
            </div>
          );
        })}
        <p className="text-muted-foreground text-xs">
          Durations and offsets are in seconds. Leave the word blank to follow
          the line alone.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={camera.length >= 24}
            onClick={() =>
              update({
                camera: [
                  ...camera,
                  stops.length
                    ? { kind: "focus", stop: 0, at: first, dur: 1 }
                    : { kind: "zoom", zoom: map.zoom, at: first, dur: 1 },
                ],
              })
            }
          >
            Add camera cue
          </Button>
          {!flight && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!stops.length}
              onClick={() =>
                update({ flight: { stop: 0, at: first, dur: 1.5 } })
              }
            >
              <Globe2 aria-hidden /> Add globe flight
            </Button>
          )}
        </div>
      </section>
      <GeoLayers map={map} onChange={onChange} />
    </div>
  );
}
