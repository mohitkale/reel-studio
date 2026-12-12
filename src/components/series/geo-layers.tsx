"use client";

import { useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import {
  atlasMapSchema,
  rasterCovers,
  regionCode,
  type AtlasMap,
} from "@/series/atlas";
import { previewGeoTable } from "@/series/geo-import";

type Props = { map: AtlasMap; onChange: (map: AtlasMap) => void };
type Apply = (patch: Partial<Record<keyof AtlasMap, unknown>>) => boolean;
const hint = "text-muted-foreground text-xs wrap-anywhere";
const summary = "cursor-pointer py-2 font-medium";
const fields = "grid min-w-0 gap-2 pb-2";

function Observations({ map, apply }: { map: AtlasMap; apply: Apply }) {
  const [report, setReport] =
    useState<Awaited<ReturnType<typeof previewGeoTable>>>();
  const [status, setStatus] = useState("");
  const reading = useRef(0);
  async function inspect(file: File) {
    const id = ++reading.current;
    setReport(undefined);
    if (file.size > 128000)
      return setStatus("Choose a file up to 128000 bytes.");
    if (!/\.(csv|json)$/i.test(file.name))
      return setStatus("Choose a CSV or JSON file.");
    setStatus("Checking observations…");
    try {
      // Preserve BOM and line endings so the digest identifies the original file.
      const text = new TextDecoder("utf-8", {
        fatal: true,
        ignoreBOM: true,
      }).decode(await file.arrayBuffer());
      const preview = await previewGeoTable(
        text,
        /\.csv$/i.test(file.name) ? "csv" : "json",
        map.data,
      );
      if (id !== reading.current) return;
      setReport(preview);
      setStatus("");
    } catch {
      if (id === reading.current)
        setStatus(
          "Could not read this file. Choose a local UTF-8 CSV or JSON file.",
        );
    }
  }
  const table = report?.table;
  const { data, playback, date } = map;
  const dates = [...new Set(data?.rows.map((r) => r.date))].sort();
  const reset =
    table &&
    [date, playback?.from, playback?.to].some(
      (d) => d && !table.rows.some((r) => r.date === d),
    );
  function dateField(
    label: string,
    field: "date" | "from" | "to",
    value: string,
  ) {
    return (
      <label className="min-w-0">
        {label}
        <NativeSelect
          value={value}
          onChange={(e) => {
            const next = e.target.value;
            apply(
              field === "date"
                ? { date: next }
                : { playback: { ...playback, [field]: next } },
            );
          }}
        >
          {dates.map((d) => (
            <option
              key={d}
              disabled={
                !!playback &&
                (field === "from" ? d >= playback.to : d <= playback.from)
              }
            >
              {d}
            </option>
          ))}
        </NativeSelect>
      </label>
    );
  }
  return (
    <div className={fields}>
      <label>
        Local CSV or JSON
        <Input
          type="file"
          accept=".csv,.json"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void inspect(file);
          }}
        />
      </label>
      <p className={hint}>
        Up to 240 rows. Include date, sourceId, unit, value and either region or
        lon, lat and label. Use NA in CSV or null in JSON for gaps.
      </p>
      {status && <p role="status">{status}</p>}
      {report && (
        <div className="bg-muted/40 grid min-w-0 gap-2 rounded-lg border p-2 text-xs">
          <p role="status">
            {report.matched.length} matched · {report.unmatched.length}{" "}
            unmatched · {report.duplicates.length} duplicate
            {report.duplicates.length === 1 ? "" : "s"}
          </p>
          {!!report.errors.length && (
            <ul
              role="alert"
              className="text-destructive max-h-32 overflow-y-auto wrap-anywhere"
            >
              {report.errors.map(({ row, column, message }, i) => (
                <li key={i}>
                  Row {row} · {column} · {message}
                </li>
              ))}
            </ul>
          )}
          {table && (
            <>
              <p className="wrap-anywhere">
                {table.sourceId} · {table.unit} ·{" "}
                {data
                  ? report.changed
                    ? "File changed"
                    : "Same file"
                  : "New table"}
              </p>
              <ul className="max-h-32 overflow-y-auto tabular-nums">
                {table.rows.map((row, i) => (
                  <li key={i} className="flex justify-between gap-2">
                    <span className="wrap-anywhere">
                      {row.date} · {row.region ?? row.label}
                    </span>
                    <span>{row.value ?? "Missing"}</span>
                  </li>
                ))}
              </ul>
              {reset && (
                <p>
                  Dates in the current selection are missing. Applying starts at
                  the first new date and turns off playback.
                </p>
              )}
              <Button
                size="sm"
                type="button"
                disabled={!!data && !report.changed}
                onClick={() => {
                  if (
                    apply({
                      data: table,
                      ...(reset
                        ? { date: undefined, playback: undefined }
                        : {}),
                    })
                  )
                    setReport(undefined);
                }}
              >
                {data ? "Replace table" : "Apply table"}
              </Button>
            </>
          )}
        </div>
      )}
      {data && (
        <>
          <p className={hint}>
            {data.sourceId} · {data.rows.length} observations · {data.unit}
          </p>
          {!map.sources?.some(
            (s) =>
              s.layer === "data" &&
              s.sourceId === data.sourceId &&
              s.sha256 === data.sha256,
          ) && (
            <p className={hint}>
              Link this file under Overlays &amp; sources → Source references.
              Check the matching revision in Geo sources.
            </p>
          )}
          <label>
            Measure
            <NativeSelect
              value={map.measure ?? "value"}
              onChange={(e) => apply({ measure: e.target.value })}
            >
              {atlasMapSchema.shape.measure.unwrap().options.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </NativeSelect>
          </label>
          {dates.length > 1 && (
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                className="accent-primary size-4"
                checked={!!playback}
                onChange={(e) =>
                  apply(
                    e.target.checked
                      ? {
                          date: undefined,
                          playback: {
                            from: dates[0],
                            to: dates.at(-1),
                            at: 0,
                            secondsPerDate: 1,
                          },
                        }
                      : { date: playback?.from, playback: undefined },
                  )
                }
              />
              Play through dates
            </label>
          )}
          {playback ? (
            <>
              {dateField("From date", "from", playback.from)}
              {dateField("To date", "to", playback.to)}
              <label>
                Seconds per date
                <Input
                  type="number"
                  min={0.2}
                  max={60}
                  step="any"
                  key={playback.secondsPerDate}
                  defaultValue={playback.secondsPerDate}
                  onBlur={(e) => {
                    const secondsPerDate = e.target.valueAsNumber;
                    if (
                      secondsPerDate !== playback.secondsPerDate &&
                      !apply({ playback: { ...playback, secondsPerDate } })
                    )
                      e.target.value = String(playback.secondsPerDate);
                  }}
                />
              </label>
            </>
          ) : (
            dateField("Observation date", "date", date ?? dates[0]!)
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              apply({
                data: undefined,
                measure: undefined,
                date: undefined,
                playback: undefined,
              })
            }
          >
            Remove table and dates
          </Button>
        </>
      )}
    </div>
  );
}

const layers = {
  journey: "Route",
  flow: "Flow",
  raster: "Imagery",
  sources: "Source references",
} as const;
type Layer = keyof typeof layers;
function Overlay({
  map,
  apply,
  layer,
}: {
  map: AtlasMap;
  apply: Apply;
  layer: Layer;
}) {
  const { data, projection } = map;
  const draft = useRef<HTMLTextAreaElement>(null);
  const [error, setError] = useState("");
  const example = {
    journey: {
      kind: "illustrative",
      arrows: true,
      legs: map.stops.slice(1).map((_, at) => ({ at, dur: 1 })),
    },
    flow: {
      kind: "trade",
      unit: "crates",
      at: 0,
      dur: 2,
      links: [{ from: 0, to: 1, amount: 1 }],
    },
    raster: {
      file: "media/map.png",
      sha256: "",
      projection,
      extent:
        projection === "mercator" ? [-180, -85, 180, 85] : [-180, -90, 180, 90],
      kind: "synthetic",
      credit: "",
      rights: "",
    },
    sources: [
      { layer: "route", sourceId: "", revision: "", kind: "illustrative" },
    ],
  };
  const help = {
    journey:
      "Time one leg per pair of stops. Remove the route before changing stop count, then reapply the adjusted legs.",
    flow: "Use up to four links. Stops count from zero. Remove any timed route before applying flows.",
    raster:
      "Use a local PNG, its SHA-256, public credit and rights. Enter west, south, east, north. Set fallback to vector to allow recovery.",
    sources:
      "In Geo sources, open Edit frozen evidence. Match each layer to a source ID, revision and file hash. Review claims for measured or reconstructed layers.",
  };
  const name = layers[layer];
  return (
    <>
      <p className={hint}>{help[layer]}</p>
      <Textarea
        ref={draft}
        spellCheck={false}
        rows={8}
        aria-label={name + " JSON"}
        className="font-mono text-xs"
        defaultValue={JSON.stringify(map[layer] ?? example[layer], null, 2)}
        onChange={() => setError("")}
      />
      {layer === "sources" && data && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            const others = map.sources?.filter((s) => s.layer !== "data") ?? [];
            draft.current!.value = JSON.stringify(
              [
                ...others,
                {
                  layer: "data",
                  sourceId: data.sourceId,
                  sha256: data.sha256,
                  revision: "",
                  kind: "unknown",
                },
              ],
              null,
              2,
            );
            setError(
              "Enter the revision and choose measured, reconstructed or illustrative.",
            );
          }}
        >
          Use imported file reference
        </Button>
      )}
      {error && (
        <p className={hint} role="status">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          onClick={() => {
            let value: unknown;
            try {
              value = JSON.parse(draft.current!.value);
            } catch {
              return setError("Check the JSON syntax and try again.");
            }
            setError("");
            apply({ [layer]: value });
          }}
        >
          Apply {name.toLowerCase()}
        </Button>
        {map[layer] && (
          <Button
            size="sm"
            type="button"
            variant="outline"
            onClick={() => apply({ [layer]: undefined })}
          >
            Remove {name.toLowerCase()}
          </Button>
        )}
      </div>
    </>
  );
}

export function GeoLayers({ map, onChange }: Props) {
  const [layer, setLayer] = useState<Layer>("journey");
  const [error, setError] = useState("");
  const apply: Apply = (patch) => {
    const next = { ...map, ...patch };
    for (const key of Object.keys(patch) as (keyof AtlasMap)[])
      if (patch[key] === undefined) delete next[key];
    const parsed = atlasMapSchema.safeParse(next);
    if (!parsed.success) {
      const issue = parsed.error.issues[0]!;
      setError(issue.path.join(".") + " · " + issue.message);
      return false;
    }
    if (
      patch.raster &&
      !parsed.data.raster?.fallback &&
      !rasterCovers(parsed.data)
    ) {
      setError(
        "Match the map projection and cover all stops and camera positions, or allow vector fallback.",
      );
      return false;
    }
    setError("");
    onChange(parsed.data);
    return true;
  };
  return (
    <div className="min-w-0 divide-y text-sm">
      <details>
        <summary className={summary}>
          Region highlights · {map.regions.length}/16
        </summary>
        <div className={fields}>
          <NativeSelect
            aria-label="Highlight region"
            value=""
            disabled={map.regions.length >= 16}
            onChange={(e) =>
              apply({ regions: [...map.regions, e.target.value] })
            }
          >
            <option value="" disabled>
              Choose an atlas region
            </option>
            {regionCode.options.map((code) => (
              <option key={code} disabled={map.regions.includes(code)}>
                {code}
              </option>
            ))}
          </NativeSelect>
          <div className="flex flex-wrap gap-1">
            {map.regions.map((code, i) => (
              <Button
                key={i}
                type="button"
                size="sm"
                variant="secondary"
                aria-label={"Remove highlight " + code}
                onClick={() =>
                  apply({ regions: map.regions.filter((_, j) => i !== j) })
                }
              >
                {code}
                <X aria-hidden />
              </Button>
            ))}
          </div>
        </div>
      </details>
      <details>
        <summary className={summary}>Data &amp; playback</summary>
        <Observations key={map.data?.sha256} map={map} apply={apply} />
      </details>
      <details>
        <summary className={summary}>Overlays &amp; sources</summary>
        <div className={fields}>
          <NativeSelect
            aria-label="Map layer"
            value={layer}
            onChange={(e) => {
              setLayer(e.target.value as Layer);
              setError("");
            }}
          >
            {Object.entries(layers).map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </NativeSelect>
          <Overlay
            key={layer + JSON.stringify(map[layer])}
            map={map}
            apply={apply}
            layer={layer}
          />
        </div>
      </details>
      {error && (
        <p role="alert" className="text-destructive py-2 text-xs wrap-anywhere">
          {error}
        </p>
      )}
    </div>
  );
}
