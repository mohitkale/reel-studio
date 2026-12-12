"use client";

import { useId, useRef, useState } from "react";
import { ClipboardCopy, PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { atlasMapSchema, resolveStop, type AtlasMap } from "@/series/atlas";
import { geoExamples, type GeoExample } from "@/series/geo-examples";
import { GeoStart } from "./geo-start";

type Scene = GeoExample["storyboard"]["scenes"][number];

function direction({ staging }: Scene) {
  if ("compose" in staging) {
    const { comparison, frames } = staging.compose.elements[0].history;
    return [
      comparison.mode === "split"
        ? "Compare the outlines side by side"
        : "Highlight the change",
      ...frames.map((f) => f.year + " · " + f.status),
    ].join(" → ");
  }
  const map = atlasMapSchema.parse(staging.map);
  const { flight, journey, playback } = map;
  const places = map.stops.map((s) => resolveStop(s).label);
  return [
    flight &&
      "Globe flight to " + places[flight.stop] + " · " + flight.dur + " s",
    places.join(" → "),
    journey &&
      "Trace over " + journey.legs.map((l) => l.dur + " s").join(" + "),
    map.data &&
      [map.date, map.measure, map.data.unit].filter(Boolean).join(" · "),
    playback &&
      playback.from +
        " → " +
        playback.to +
        " · " +
        playback.secondsPerDate +
        " s per date",
    ...(map.camera?.map(({ kind, at, dur }) => {
      const trigger =
        typeof at === "number"
          ? at + " s"
          : at.word
            ? "“" + at.word + "”"
            : "line start";
      return (
        (kind === "fit-route" ? "Fit route" : kind) +
        " at " +
        trigger +
        " · " +
        dur +
        " s"
      );
    }) ?? []),
  ]
    .filter(Boolean)
    .join(" / ");
}

// Resolve the prompt from the installed example ID, never from an open
// project or the creator's working script.
function PublicPrompt({ id }: { id: string }) {
  const field = useRef<HTMLTextAreaElement>(null);
  const [status, setStatus] = useState("");
  const example = geoExamples.find((e) => e.id === id);
  if (!example) return null;
  const prompt = [
    "Return one valid Reel Studio Storyboard v1 JSON object only.",
    "Rewrite the narration of this public example in your own words. Open with a question and end with the map’s answer.",
    "Keep the subject, scene order, timing cues, trigger words, locations, measurements, source IDs, credits and fictional labels intact. Do not invent observations, sources or rights.",
    JSON.stringify(example.storyboard),
  ].join("\n\n");
  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      setStatus("Prompt copied.");
    } catch {
      field.current?.focus();
      field.current?.select();
      setStatus("Clipboard unavailable. Copy the selected text manually.");
    }
  }
  return (
    <details className="min-w-0 border-t pt-3">
      <summary className="cursor-pointer font-medium">
        Storyboard v1 prompt
      </summary>
      <div className="mt-2 grid min-w-0 grid-cols-1 gap-2">
        <p className="text-muted-foreground text-xs">
          Optional. This uses the original public example only. Your edits stay
          private.
        </p>
        <Textarea
          aria-label="Public example prompt"
          ref={field}
          readOnly
          value={prompt}
          rows={5}
          className="font-mono text-xs"
        />
        <Button type="button" variant="outline" size="sm" onClick={copy}>
          <ClipboardCopy aria-hidden />
          Copy prompt
        </Button>
        {status && (
          <p role="status" className="text-xs">
            {status}
          </p>
        )}
      </div>
    </details>
  );
}

export function GeoRemix({
  example,
  busy,
  onSave,
}: {
  example: GeoExample;
  busy: boolean;
  onSave: (storyboard: unknown) => void;
}) {
  const id = useId();
  const [open, show] = useState(false);
  const { scenes, pack } = example.storyboard;
  const [scripts, setScripts] = useState(() => scenes.map((s) => s.narration));
  function submit() {
    const board = structuredClone(example.storyboard);
    board.scenes.forEach((scene, i) => {
      scene.narration = scripts[i].trim();
      if ("map" in scene.staging)
        for (const cue of scene.staging.map.camera ?? []) {
          const at: NonNullable<AtlasMap["camera"]>[number]["at"] = cue.at;
          if (
            typeof at === "object" &&
            at.word &&
            !scene.narration.includes(at.word)
          )
            delete at.word;
        }
    });
    onSave(board);
  }
  return (
    <div className="grid min-w-0 grid-cols-1 gap-3 text-sm">
      <Button
        type="button"
        variant="outline"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => show(!open)}
      >
        <PenLine aria-hidden /> Remix story
      </Button>
      <fieldset
        hidden={!open}
        id={id}
        disabled={busy}
        className="min-w-0 space-y-4"
      >
        <div className="bg-muted/60 space-y-2 rounded-lg p-3">
          <h3 className="font-semibold">Opening hook</h3>
          <p>{scenes[0].narration.split("?")[0]}?</p>
        </div>
        <p className="text-muted-foreground text-xs">
          Rewrite the narration for this subject. The preview above plays the
          original. Your copy opens in Studio.
        </p>
        <ol className="space-y-4">
          {scenes.map((scene, i) => {
            const words =
              "map" in scene.staging
                ? scene.staging.map.camera?.flatMap(({ at }) =>
                    typeof at === "object" &&
                    at.word &&
                    !scripts[i].includes(at.word)
                      ? [at.word]
                      : [],
                  )
                : undefined;
            return (
              <li
                key={scene.staging.key}
                className="grid min-w-0 grid-cols-1 gap-2"
              >
                <h4 className="font-medium">
                  {i + 1}. {scene.headline}
                </h4>
                <p className="text-muted-foreground border-primary/50 border-l-2 pl-2 text-xs leading-relaxed wrap-anywhere">
                  {direction(scene)}
                </p>
                <label className="grid min-w-0 grid-cols-1 gap-1 text-xs font-medium">
                  Scene {i + 1} narration
                  <Textarea
                    value={scripts[i]}
                    maxLength={400}
                    rows={Math.min(
                      8,
                      Math.max(3, Math.ceil(scene.narration.length / 37)),
                    )}
                    onChange={(e) =>
                      setScripts(
                        scripts.map((line, k) =>
                          i === k ? e.target.value : line,
                        ),
                      )
                    }
                  />
                </label>
                {!scripts[i].trim() && (
                  <p role="alert" className="text-destructive text-xs">
                    Enter narration for this scene.
                  </p>
                )}
                {!!words?.length && (
                  <p role="status" className="text-muted-foreground text-xs">
                    The camera cue for “{words.join("”, “")}” will move to the
                    line start. Restore the words to keep their timing.
                  </p>
                )}
              </li>
            );
          })}
        </ol>
        <div className="space-y-1">
          <h4 className="font-medium">Source obligations</h4>
          {pack.evidence.sources.map((s) => (
            <p
              key={s.id}
              className="text-muted-foreground text-xs leading-relaxed"
            >
              {s.attribution} · {s.rights}
            </p>
          ))}
          <p className="text-xs leading-relaxed">
            Keep fictional material labeled. Verify new claims and replace the
            supporting citations in Geo sources.
          </p>
        </div>
        <Button
          type="button"
          disabled={busy || scripts.some((s) => !s.trim())}
          className="w-full"
          onClick={submit}
        >
          Save remix
        </Button>
        <div className="grid min-w-0 gap-2 border-t pt-3">
          <p className="text-muted-foreground text-xs">
            For a different subject, start fresh with new places, values and
            sources.
          </p>
          <GeoStart label="Change subject" remix={example} />
        </div>
        <PublicPrompt id={example.id} />
      </fieldset>
    </div>
  );
}
