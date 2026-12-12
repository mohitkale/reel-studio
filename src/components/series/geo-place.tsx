"use client";

import { useId, useRef, useState } from "react";
import { Crosshair, Search } from "lucide-react";
import { searchPlaces, type AtlasMap } from "@/series/atlas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Stop = AtlasMap["stops"][number];

export function GeoPlace({
  onAdd,
  disabled,
}: {
  onAdd: (stop: Stop) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [manual, setManual] = useState(false);
  const [label, setLabel] = useState("");
  const [lon, setLon] = useState("");
  const [lat, setLat] = useState("");
  const hits = searchPlaces(query);
  const visible = hits.slice(0, 8);
  const expanded = open && !!query.trim() && !disabled && !manual;
  function choose(index: number) {
    const place = visible[index];
    if (!place) return;
    onAdd({ place: place.id, region: place.region, label: place.name });
    setQuery("");
    setOpen(false);
    setActive(-1);
    input.current?.focus();
  }

  const valid = (n: string, limit: number) =>
    !!n.trim() && Math.abs(Number(n)) <= limit;
  const error =
    lon && !valid(lon, 180)
      ? "Longitude must be between −180 and 180."
      : lat && !valid(lat, 90)
        ? "Latitude must be between −90 and 90."
        : "";

  return (
    <fieldset className="grid min-w-0 gap-2" disabled={disabled}>
      <div className="flex flex-wrap items-center justify-between gap-1">
        <label className="font-medium" htmlFor={id}>
          {manual ? "Place label" : "Search places"}
        </label>
        <Button
          type="button"
          variant="link"
          size="sm"
          className="h-auto px-0 py-1"
          onClick={() => {
            setManual(!manual);
            setOpen(false);
            setActive(-1);
          }}
        >
          {manual ? <Search aria-hidden /> : <Crosshair aria-hidden />}
          {manual ? "Search places" : "Enter coordinates"}
        </Button>
      </div>
      {manual ? (
        <>
          <Input
            id={id}
            value={label}
            maxLength={45}
            placeholder="Harbor lookout"
            onChange={(e) => setLabel(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-2">
            <label>
              Longitude
              <Input
                type="number"
                min={-180}
                max={180}
                step="any"
                placeholder="−180 to 180"
                value={lon}
                onChange={(e) => setLon(e.target.value)}
              />
            </label>
            <label>
              Latitude
              <Input
                type="number"
                min={-90}
                max={90}
                step="any"
                placeholder="−90 to 90"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
              />
            </label>
          </div>
          {error && (
            <p role="alert" className="text-destructive text-xs">
              {error}
            </p>
          )}
          <Button
            type="button"
            variant="outline"
            disabled={!label.trim() || !lon || !lat || !!error}
            onClick={() => {
              onAdd({ label: label.trim(), point: [Number(lon), Number(lat)] });
              setLabel("");
              setLon("");
              setLat("");
            }}
          >
            Add place
          </Button>
        </>
      ) : (
        <>
          <Input
            id={id}
            ref={input}
            value={query}
            autoComplete="off"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={expanded && !!hits.length}
            aria-controls={id + "-results"}
            aria-activedescendant={
              expanded && active >= 0 ? id + "-" + active : undefined
            }
            placeholder="Try Portland or Reykjavík"
            onFocus={() => setOpen(true)}
            onBlur={() => {
              setOpen(false);
              setActive(-1);
            }}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(-1);
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === "Escape" && expanded) {
                e.preventDefault();
                setOpen(false);
                setActive(-1);
              }
              if (!visible.length) return;
              if (e.key === "Enter" && expanded) {
                e.preventDefault();
                choose(active < 0 && visible.length === 1 ? 0 : active);
              }
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                setOpen(true);
                const next =
                  e.key === "ArrowDown"
                    ? (active + 1) % visible.length
                    : (active <= 0 ? visible.length : active) - 1;
                setActive(next);
                document
                  .getElementById(id + "-" + next)
                  ?.scrollIntoView?.({ block: "nearest" });
              }
            }}
          />
          {expanded && (
            <p role="status" className="text-muted-foreground text-xs">
              {hits.length
                ? hits.length > visible.length
                  ? "Showing 8 of " +
                    hits.length +
                    " matches. Refine your search."
                  : "Choose a result with the arrow keys and Enter."
                : "No places found. Try a different spelling or enter coordinates."}
            </p>
          )}
          <ul
            id={id + "-results"}
            role="listbox"
            aria-label="Matching places"
            hidden={!expanded || !hits.length}
            className="max-h-44 overflow-y-auto rounded-md border p-1"
          >
            {visible.map((place, i) => (
              <li
                role="option"
                id={id + "-" + i}
                aria-selected={i === active}
                key={place.id}
                className="hover:bg-muted aria-selected:bg-primary/15 flex cursor-pointer flex-wrap items-center justify-between gap-1 rounded px-2 py-2"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(i)}
              >
                <span>
                  {place.name} · {place.region}
                </span>
                <span className="text-muted-foreground text-xs tabular-nums">
                  {place.point[0].toFixed(3)}°, {place.point[1].toFixed(3)}°
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </fieldset>
  );
}
