"use client";
import { useId, useState } from "react";
import { ArrowLeft, LayoutGrid, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { SERIES_ASPECTS } from "@/series/aspect";
import {
  channelLooks,
  defaultStyle,
  exampleCopy,
  pointLimit,
  searchStarters,
  starterBoard,
  starterStyleSchema,
  type Starter,
  type StarterCopy,
  type StarterStyle,
} from "@/series/channel-starters";
import type { starterContinuation } from "@/series/continue-channels";
import { KokoroVoiceField } from "./voice-picker";
import { useSaveStoryboard } from "./guided-start";
import { formatSeconds } from "./format";

type Next = NonNullable<ReturnType<typeof starterContinuation>>;
type Draft = { copy: StarterCopy; name: string; style: StarterStyle };
function blank(s: Starter, title = ""): StarterCopy {
  return { title, points: s.points.map(() => ""), ending: "" };
}

function Gallery({ select }: { select: (s: Starter) => void }) {
  const [query, setQuery] = useState("");
  const results = searchStarters(query);
  return (
    <>
      <div className="space-y-1 pr-6">
        <DialogTitle>Channel starters</DialogTitle>
        <DialogDescription>
          Pick a sample, replace the words and preview it locally. Name your
          channel to reuse the setup.
        </DialogDescription>
      </div>
      <Input
        aria-label="Search starters"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search cooking, gaming, finance…"
      />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {results.map((s) => (
          <button
            key={s.id}
            className="group hover:border-primary overflow-hidden rounded-xl border text-left transition-colors focus-visible:ring-2"
            onClick={() => select(s)}
            aria-label={s.name}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={"/channel-starters/" + s.id + ".jpg"}
              width={480}
              height={270}
              alt=""
              className="aspect-video w-full"
            />
            <span className="group-hover:text-primary block px-2.5 py-2 text-sm font-semibold">
              {s.name}
            </span>
          </button>
        ))}
      </div>
      {!results.length && (
        <div className="text-sm">
          No matching starter.{" "}
          <Button variant="link" onClick={() => setQuery("")}>
            Show all
          </Button>
        </div>
      )}
    </>
  );
}
function StyleFields({
  style,
  named,
  change,
}: {
  style: StarterStyle;
  named: boolean;
  change: (delta: Partial<StarterStyle>) => void;
}) {
  const id = useId();
  return (
    <details className="rounded-lg border p-3">
      <summary className="cursor-pointer text-sm">
        Style & voice · {style.look} · {style.format}
      </summary>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <label>
          Look
          <NativeSelect
            value={style.look}
            onChange={(e) =>
              change({
                look: starterStyleSchema.shape.look.parse(e.target.value),
              })
            }
          >
            {Object.keys(channelLooks).map((l) => (
              <option key={l}>{l}</option>
            ))}
          </NativeSelect>
        </label>
        <label>
          Frame
          <NativeSelect
            value={style.format}
            onChange={(e) =>
              change({
                format: starterStyleSchema.shape.format.parse(e.target.value),
              })
            }
          >
            {SERIES_ASPECTS.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </NativeSelect>
        </label>
        <div className="col-span-2">
          <KokoroVoiceField
            id={id}
            value={style.voiceId}
            onChange={(voiceId) => {
              if (voiceId) change({ voiceId });
            }}
          />
        </div>
        <label>
          Voice speed · {style.speed}×
          <input
            className="block w-full"
            type="range"
            min={0.7}
            max={1.3}
            step={0.01}
            value={style.speed}
            onChange={(e) => change({ speed: e.target.valueAsNumber })}
          />
        </label>
        {named && (
          <label>
            Captions
            <NativeSelect
              value={style.captionStyle}
              onChange={(e) =>
                change({
                  captionStyle: starterStyleSchema.shape.captionStyle.parse(
                    e.target.value,
                  ),
                })
              }
            >
              {starterStyleSchema.shape.captionStyle.options.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </NativeSelect>
          </label>
        )}
        <label className="col-span-2 flex items-center gap-2">
          <input
            type="checkbox"
            checked={style.music}
            onChange={(e) => change({ music: e.target.checked })}
          />
          Music and sound effects
        </label>
      </div>
    </details>
  );
}

async function copyPrompt(s: Starter) {
  try {
    await navigator.clipboard.writeText(
      'Use Reel Studio MCP. Call list_series_formats with {"starter":"' +
        s.id +
        '"}. Ask me for my topic and source notes. Adapt sampleJson into a short in my words. Keep staging keys, match visual cues to narration and use no external media. Call create_series_episode with storyboard and dryRun true, then show me the script and warnings. Wait for approval before saving. Do not render.',
    );
    toast.success("Starter prompt copied without your draft.");
  } catch {
    toast.error(
      "Clipboard unavailable. Ask your assistant for the " +
        s.id +
        " starter in list_series_formats.",
    );
  }
}

export function ChannelStarters({
  next,
  suggested,
  topic,
  defaultOpen,
}: {
  next?: Next;
  suggested?: Starter;
  topic?: string;
  defaultOpen?: boolean;
}) {
  const [picked, select] = useState<Starter>();
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const { save, error, busy } = useSaveStoryboard();
  const starter = next?.starter ?? suggested ?? picked;
  const label = next
    ? "Next episode"
    : suggested
      ? "Start with " + suggested.name
      : "Channel starters";
  const trigger = (
    <DialogTrigger asChild>
      <Button variant={next || suggested ? "outline" : "default"}>
        {!next && !suggested && <LayoutGrid />}
        {label}
      </Button>
    </DialogTrigger>
  );
  if (!starter)
    return (
      <Dialog>
        {trigger}
        <DialogContent className="grid-cols-1 p-4 sm:max-w-3xl sm:p-6">
          <Gallery select={select} />
        </DialogContent>
      </Dialog>
    );
  const previous = next?.previous;
  const draft = drafts[starter.id] ?? {
    name: previous?.profile.name ?? "",
    style: next?.style ?? defaultStyle(starter),
    copy:
      next || suggested
        ? blank(
            starter,
            topic?.trim().length && topic.trim().length <= 50
              ? topic.trim()
              : "",
          )
        : exampleCopy(starter),
  };
  const { name, style, copy } = draft;
  function update(change: Partial<Draft>) {
    setDrafts({ ...drafts, [starter!.id]: { ...draft, ...change } });
  }
  function edit(change: Partial<StarterCopy>) {
    update({ copy: { ...copy, ...change } });
  }
  const build = () => starterBoard(starter, copy, style, name, previous);
  let script: string[] = [];
  let issue = "";
  try {
    script = build().scenes.map((scene) => scene.narration);
  } catch (e) {
    issue = (e as Error).message;
  }
  const words = script.join(" ").split(/\s+/).filter(Boolean).length;
  const example = exampleCopy(starter);
  const sample = JSON.stringify(example) === JSON.stringify(copy);
  return (
    <Dialog defaultOpen={defaultOpen}>
      {trigger}
      <DialogContent
        key={starter.id}
        className="grid-cols-1 p-4 sm:max-w-xl sm:p-6"
      >
        <div className="space-y-1 pr-6">
          {picked && (
            <Button
              variant="ghost"
              size="sm"
              className="-ml-2"
              disabled={busy}
              onClick={() => select(undefined)}
            >
              <ArrowLeft />
              All starters
            </Button>
          )}
          <DialogTitle className="break-words">
            {previous
              ? previous.profile.name +
                " · Episode " +
                (previous.continuation.number + 1)
              : starter.name}
          </DialogTitle>
          <DialogDescription>
            {previous
              ? "New " +
                starter.name +
                " script with your saved style. Your last episode stays unchanged."
              : "Edit the sample or write your own. The title opens the video and each point becomes a spoken cue."}
          </DialogDescription>
        </div>
        <fieldset
          disabled={busy}
          className="grid min-w-0 grid-cols-1 gap-3 text-sm"
        >
          {!previous && (
            <label>
              Channel name{" "}
              <span className="text-muted-foreground text-xs">
                (optional, enables Next episode and caption styles)
              </span>
              <Input
                value={name}
                maxLength={40}
                onChange={(e) => update({ name: e.target.value })}
                placeholder="One-off episode"
              />
            </label>
          )}
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium">Script</span>
            <div className="flex flex-wrap gap-1">
              {sample ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => update({ copy: blank(starter) })}
                >
                  Start blank
                </Button>
              ) : (
                ![copy.title, ...copy.points, copy.ending].some(Boolean) && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => update({ copy: example })}
                  >
                    Use sample
                  </Button>
                )
              )}
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void copyPrompt(starter)}
              >
                <Copy />
                MCP prompt
              </Button>
            </div>
          </div>
          <label>
            Title
            <Input
              maxLength={50}
              value={copy.title}
              placeholder={starter.title}
              onChange={(e) => edit({ title: e.target.value })}
            />
          </label>
          {starter.points.map(([label, example], i) => (
            <label key={label}>
              {label}
              <Input
                maxLength={pointLimit(starter.recipe, i)}
                placeholder={example}
                value={copy.points[i]}
                onChange={(e) =>
                  edit({
                    points: copy.points.map((p, n) =>
                      n === i ? e.target.value : p,
                    ),
                  })
                }
              />
            </label>
          ))}
          <label>
            Closing line
            <Input
              value={copy.ending}
              maxLength={110}
              placeholder={starter.ending}
              onChange={(e) => edit({ ending: e.target.value })}
            />
          </label>
          <StyleFields
            style={style}
            named={!!name.trim()}
            change={(delta) => update({ style: { ...style, ...delta } })}
          />
          {issue ? (
            <p className="text-muted-foreground text-xs">{issue}</p>
          ) : (
            <details className="text-sm">
              <summary className="cursor-pointer">
                Read script · {words} words · about{" "}
                {formatSeconds(words / (2.75 * style.speed) + 2)}
              </summary>
              {script.map((line, i) => (
                <p key={i} className="mt-2 break-words">
                  {line}
                </p>
              ))}
            </details>
          )}
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
          <Button disabled={!!issue || busy} onClick={() => void save(build)}>
            {busy ? "Building…" : "Save and preview"}
          </Button>
        </fieldset>
      </DialogContent>
    </Dialog>
  );
}
