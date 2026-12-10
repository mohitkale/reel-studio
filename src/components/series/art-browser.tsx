"use client";
import * as React from "react";
import { z } from "zod";
import { apiGet, apiPost } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { SERIES_ASPECTS } from "@/series/aspect";
import { artRole, type ArtItem } from "@/series/art";
import sample from "../../../examples/series/art/library-pack.json";
import type { validateArtPack } from "@/library/series-art-pack";
const editorSchema = z.looseObject({
  pack: z.looseObject({}),
  scenes: z.array(
    z.looseObject({
      staging: z
        .looseObject({
          key: z.string().optional(),
          mediaSlot: z
            .looseObject({ id: z.string(), fallback: z.string() })
            .optional(),
        })
        .optional(),
    }),
  ),
});
export function ArtBrowser({
  input,
  onEdit,
}: {
  input: string;
  onEdit: (s: string) => void;
}) {
  const [open, setOpen] = React.useState(false),
    [term, setTerm] = React.useState(""),
    [role, setRole] = React.useState(""),
    [style, setStyle] = React.useState(""),
    [license, setLicense] = React.useState(""),
    [aspect, setAspect] = React.useState("");
  const [assets, setAssets] = React.useState<ArtItem[]>([]),
    [styles, setStyles] = React.useState<string[]>([]),
    [slot, setSlot] = React.useState("");
  const [pack, setPack] = React.useState(""),
    [valid, setValid] = React.useState<ReturnType<typeof validateArtPack>>(),
    [error, setError] = React.useState("");
  const [last, setLast] = React.useState<{
    before: string;
    after: string;
    description: string;
  }>();
  const validation = React.useRef(0);
  const search = useDebouncedValue(term, 200);
  const board = React.useMemo(() => {
    try {
      return editorSchema.safeParse(JSON.parse(input)).data;
    } catch {
      return undefined;
    }
  }, [input]);
  const slots =
    board?.scenes.flatMap((s, i) =>
      s.staging?.mediaSlot
        ? [
            {
              key: s.staging.key ?? "s" + String(i + 1).padStart(2, "0"),
              i,
              slot: s.staging.mediaSlot,
            },
          ]
        : [],
    ) ?? [];
  const chosen = slots.find((s) => s.key === slot) ?? slots[0];
  React.useEffect(() => {
    if (!open) return;
    let live = true;
    const q = new URLSearchParams({ graphics: "true" });
    for (const [k, v] of Object.entries({
      term: search,
      role,
      style,
      license,
      aspect,
    }))
      if (v) q.set(k, v);
    apiGet<{ assets: ArtItem[]; coverage: { styles: string[] } }>(
      "/api/series-formats?" + q,
    )
      .then((r) => {
        if (live) {
          setAssets(r.assets);
          setStyles(r.coverage.styles);
        }
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [open, search, role, style, license, aspect]);
  function edit(next: z.infer<typeof editorSchema>, description: string) {
    const after = JSON.stringify(next, null, 2);
    setLast({ before: input, after, description });
    onEdit(after);
  }
  function replace(id: string, community = false) {
    if (!chosen || !board) return;
    const next = structuredClone(board);
    const s = next.scenes[chosen.i]!.staging!;
    if (s.locked) {
      setError("Unlock this scene before replacing its artwork.");
      return;
    }
    const before = chosen.slot.fallback;
    s.mediaSlot = { ...chosen.slot, fallback: id };
    delete s.mediaSlot.file;
    delete s.mediaSlot.strict;
    if (community) next.pack.artwork = JSON.parse(pack);
    edit(next, chosen.key + " · " + before + " → " + id);
  }
  async function validate() {
    const version = ++validation.current;
    try {
      setError("");
      const result = await apiPost<ReturnType<typeof validateArtPack>>(
        "/api/series-episodes/start",
        { validateArtPack: JSON.parse(pack) },
      );
      if (version === validation.current) setValid(result);
    } catch (e) {
      if (version !== validation.current) return;
      setError(e instanceof Error ? e.message : String(e));
      setValid(undefined);
    }
  }
  return (
    <section className="grid gap-2">
      <Button
        variant="outline"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        Browse local artwork
      </Button>
      {open && (
        <>
          <Input
            aria-label="Search artwork"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search artwork"
          />
          <div className="grid grid-cols-2 gap-2">
            {[
              {
                name: "role",
                value: role,
                set: setRole,
                values: artRole.options,
              },
              { name: "style", value: style, set: setStyle, values: styles },
              {
                name: "license",
                value: license,
                set: setLicense,
                values: ["MIT", "CC0-1.0", "CC-BY-4.0"],
              },
              {
                name: "aspect",
                value: aspect,
                set: setAspect,
                values: SERIES_ASPECTS,
              },
            ].map((f) => (
              <NativeSelect
                key={f.name}
                aria-label={"Artwork " + f.name}
                value={f.value}
                onChange={(e) => f.set(e.target.value)}
              >
                <option value="">Any {f.name}</option>
                {f.values.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </NativeSelect>
            ))}
          </div>
          {slots.length > 0 && (
            <NativeSelect
              aria-label="Media slot to replace"
              value={chosen?.key}
              onChange={(e) => setSlot(e.target.value)}
            >
              {slots.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.key} · {s.slot.id}
                </option>
              ))}
            </NativeSelect>
          )}
          <div className="grid max-h-72 grid-cols-2 gap-3 overflow-auto sm:grid-cols-3">
            {assets.map((a) => (
              <div key={a.id} className="grid gap-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={a.preview}
                  alt={a.name}
                  className="h-20 w-full object-contain"
                />
                <span>{a.name}</span>
                <small>
                  {a.style} · {a.license}
                </small>
                {chosen && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => replace(a.id)}
                  >
                    Use {a.name}
                  </Button>
                )}
              </div>
            ))}
          </div>
          {!assets.length && <p>No matching artwork.</p>}
          <details>
            <summary>Community art pack</summary>
            <Button
              variant="outline"
              onClick={() => {
                validation.current++;
                setPack(JSON.stringify(sample, null, 2));
                setValid(undefined);
              }}
            >
              Load starter manifest
            </Button>
            <Textarea
              aria-label="Community pack JSON"
              value={pack}
              onChange={(e) => {
                validation.current++;
                setPack(e.target.value);
                setValid(undefined);
              }}
            />
            <Button
              variant="outline"
              disabled={!pack}
              onClick={() => void validate()}
            >
              Validate art pack
            </Button>
            {valid && (
              <div>
                {valid.assets.map((a) => (
                  <div key={a.id} className="flex items-center gap-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={a.preview} alt={a.name} width={54} height={54} />
                    <span>
                      {a.name} · {a.license}
                    </span>
                    {chosen && (
                      <Button size="sm" onClick={() => replace(a.id, true)}>
                        Use {a.name}
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </details>
          {last && last.after === input && (
            <div role="status">
              {last.description}{" "}
              <Button
                variant="outline"
                onClick={() => {
                  onEdit(last.before);
                  setLast(undefined);
                }}
              >
                Undo artwork replacement
              </Button>
            </div>
          )}
          {error && <p role="alert">{error}</p>}
        </>
      )}
    </section>
  );
}
