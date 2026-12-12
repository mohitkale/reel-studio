"use client";
import { useId, useRef, useState, type ReactNode } from "react";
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
import { useBrandKits } from "@/hooks/brandkits";
import { useClientWork } from "@/hooks/client-work";
import { campaignFor } from "@/lib/client-work";
import { SERIES_ASPECTS } from "@/series/aspect";
import { brandFromKit } from "@/series/brand";
import {
  channelLooks,
  defaultStyle,
  exampleCopy,
  newStarterId,
  pointLimit,
  searchStarters,
  starterBoard,
  starterLimits,
  starterLooks,
  hasStyleChanges,
  starterStyleSchema,
  type Starter,
  type StarterCopy,
  type StarterStyle,
} from "@/series/channel-starters";
import type { starterContinuation } from "@/series/continue-channels";
import { KokoroVoiceField } from "./voice-picker";
import { useSaveStoryboard } from "./guided-start";
import { formatSeconds } from "./format";
import { RollPicker } from "./auto-b-roll";
import { starterDraft } from "@/series/starter-roll";
import { rollTargets } from "@/series/b-roll";

type Next = NonNullable<ReturnType<typeof starterContinuation>>;
type Draft = {
  copy: StarterCopy;
  name: string;
  style: StarterStyle;
  media?: Map<number, File>;
};
function blank(s: Starter, title = ""): StarterCopy {
  return { title, points: s.points.map(() => ""), ending: "" };
}

/** Match the trimmed UTF-16 length checked by the recipe schemas. Never
 * truncate the input, including when an emoji straddles the layout limit. */
function StarterField({
  label,
  limit,
  value,
  placeholder,
  onChange,
  hint,
}: {
  label: string;
  limit: number;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  hint?: ReactNode;
}) {
  const id = useId();
  const count = value.trim().length;
  const over = count - limit;
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id}>{label}</label>
        <span
          id={id + "-count"}
          className="text-muted-foreground shrink-0 text-xs tabular-nums"
        >
          {count} / {limit}
          <span className="sr-only"> characters</span>
        </span>
      </div>
      <Input
        id={id}
        aria-describedby={id + "-count " + id + "-hint"}
        aria-invalid={over > 0}
        className="aria-invalid:border-destructive"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <div id={id + "-hint"} className="text-muted-foreground text-xs">
        <span aria-live="polite" className="text-destructive">
          {over > 0 &&
            `${over} character${over === 1 ? "" : "s"} over. Shorten the text to fit. `}
        </span>
        {/[\u{10000}-\u{10ffff}]|\p{M}/u.test(value) &&
          "Emoji and combining marks can take more than one space. "}
        {hint}
      </div>
    </div>
  );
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
  starter,
}: {
  style: StarterStyle;
  named: boolean;
  change: (delta: Partial<StarterStyle>) => void;
  starter: Starter;
}) {
  const id = useId();
  const accent = style.accent ?? channelLooks[style.look].accent;
  const { data: kits = [] } = useBrandKits();
  const brands = kits
    .map(({ id, name, handle, tokens }) => {
      const brand = brandFromKit({
        handle,
        palette: { accent: tokens.accent },
      });
      return {
        id,
        name,
        handle: starterStyleSchema.shape.handle.safeParse(brand.handle).data,
        accent: brand.colors?.accent,
      };
    })
    .filter((kit) => kit.accent || kit.handle);
  return (
    <details className="rounded-lg border p-3">
      <summary className="cursor-pointer text-sm">
        Style & voice · {style.look} · {style.format}
      </summary>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div
          className="col-span-2 grid grid-cols-2 gap-2"
          role="group"
          aria-label="Title samples"
        >
          {starterLooks(starter).map(({ look, motion, src }) => {
            const selected =
              style.look === look && (style.motion ?? "illustrated") === motion;
            return (
              <button
                type="button"
                key={src}
                aria-pressed={selected}
                onClick={() => change({ look, motion })}
                className="aria-pressed:border-primary overflow-hidden rounded-lg border text-left"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- bundled local preview frame */}
                <img
                  width={480}
                  height={270}
                  alt=""
                  src={src}
                  className="w-full"
                />
                <span className="block px-2 py-1 text-xs">
                  {look} · {motion}
                </span>
              </button>
            );
          })}
          <p className="text-muted-foreground col-span-2 text-xs">
            16:9 samples with default colors. Your title uses Bebas Neue,{" "}
            {style.look} · {style.motion ?? "illustrated"} ·{" "}
            <span
              className="inline-block size-2.5 rounded-full border"
              style={{ backgroundColor: accent }}
            />{" "}
            {accent}.
          </p>
        </div>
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
        <label className="col-span-2 min-w-0">
          Title style
          <NativeSelect
            value={style.motion ?? "illustrated"}
            onChange={(e) =>
              change({
                motion: starterStyleSchema.shape.motion.parse(e.target.value),
              })
            }
          >
            <option value="illustrated">Illustrated</option>
            <option value="still">Still illustration (reduced motion)</option>
            <option value="classic">Classic</option>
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
        <div className="col-span-2 grid min-w-0 gap-3 border-t pt-3 sm:grid-cols-2">
          <StarterField
            label="Handle on closing card (optional)"
            limit={starterLimits.handle}
            placeholder="@yourchannel"
            value={style.handle ?? ""}
            onChange={(handle) => change({ handle: handle || undefined })}
          />
          <div>
            <label htmlFor={id + "-accent"}>Accent color</label>
            <div className="flex items-center gap-2">
              <Input
                id={id + "-accent"}
                type="color"
                className="w-12 cursor-pointer p-1"
                value={accent}
                onChange={(e) => change({ accent: e.target.value })}
              />
              <span className="font-mono text-xs">{accent}</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Clear accent color"
                disabled={!style.accent}
                onClick={() => change({ accent: undefined })}
              >
                Clear
              </Button>
            </div>
          </div>
          {brands.length > 0 && (
            <div className="min-w-0 sm:col-span-2">
              <p className="text-muted-foreground mb-1.5 text-xs">
                Copy the handle and accent color from a local brand kit
              </p>
              <div className="flex max-h-28 flex-wrap gap-2 overflow-y-auto p-1">
                {brands.map((kit) => (
                  <Button
                    key={kit.id}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="max-w-full"
                    onClick={() =>
                      change({
                        ...(kit.accent && { accent: kit.accent }),
                        ...(kit.handle && { handle: kit.handle }),
                      })
                    }
                  >
                    {kit.accent && (
                      <span
                        className="size-3 shrink-0 rounded-full border"
                        style={{ backgroundColor: kit.accent }}
                      />
                    )}
                    <span className="truncate">Use {kit.name}</span>
                  </Button>
                ))}
              </div>
            </div>
          )}
        </div>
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

type StarterProps = {
  next?: Next;
  suggested?: Starter;
  topic?: string;
  defaultOpen?: boolean;
};

export function ChannelStarters(props: StarterProps) {
  const campaign = campaignFor(useClientWork());
  if (campaign?.brandKitId && !props.next)
    return (
      <CampaignStarter key={campaign.id + campaign.brandKitId} {...props} />
    );
  return <StarterForm key={campaign?.id ?? "solo"} {...props} />;
}

function CampaignStarter(props: StarterProps) {
  const { data: kits, isLoading } = useBrandKits();
  if (isLoading) return <p>Loading campaign style…</p>;
  const kit = kits?.[0];
  const brand =
    kit &&
    brandFromKit({
      handle: kit.handle,
      palette: { accent: kit.tokens.accent },
    });
  const handle = starterStyleSchema.shape.handle.safeParse(brand?.handle).data;
  const accent = brand?.colors?.accent;
  return (
    <StarterForm
      {...props}
      defaults={{ ...(handle && { handle }), ...(accent && { accent }) }}
    />
  );
}

function StarterForm({
  next,
  suggested,
  topic,
  defaultOpen,
  defaults,
}: StarterProps & { defaults?: Partial<StarterStyle> }) {
  const [confirmedVoice, confirmVoice] = useState("");
  const [updateDefaults, setUpdateDefaults] = useState(false);
  const [draftId] = useState(newStarterId);
  const [fork, setFork] = useState(false);
  const [picked, select] = useState<Starter>();
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const spokenPanel = useRef<HTMLDetailsElement>(null);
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
  const previous = fork ? undefined : next?.previous;
  const draft: Draft = drafts[starter.id] ?? {
    name: next?.previous.profile.name ?? "",
    style: next?.style ?? { ...defaultStyle(starter), ...defaults },
    copy:
      next || suggested ? blank(starter, topic?.trim()) : exampleCopy(starter),
  };
  const { name, style, copy } = draft;
  const priorStyle =
    previous && next && hasStyleChanges(next.style, style)
      ? next.style
      : undefined;
  function update(change: Partial<Draft>) {
    setDrafts({ ...drafts, [starter!.id]: { ...draft, ...change } });
  }
  function edit(change: Partial<StarterCopy>) {
    update({ copy: { ...copy, ...change } });
  }
  const build = () =>
    starterBoard(starter, copy, style, name, previous, draftId);
  let script: string[] = [];
  let mediaDraft: ReturnType<typeof starterDraft> | undefined;
  let issue = "";
  try {
    const board = build();
    script = board.scenes.map((scene) => scene.narration);
    mediaDraft = starterDraft(board);
  } catch (e) {
    issue = (e as Error).message;
  }
  if (
    /^h[fm]_/.test(style.voiceId) ||
    /\p{Script=Devanagari}/u.test(script.join(" "))
  )
    issue =
      "Local Hindi speech is unavailable in Series. Choose a supported voice and script under Style & voice before saving.";
  const words = script.join(" ").split(/\s+/).filter(Boolean).length;
  const example = exampleCopy(starter);
  const spoken = copy.points.map((_, i) => copy.spoken?.[i] ?? "");
  const custom = spoken.filter((line) => line.trim()).length;
  const sample =
    !custom &&
    copy.title === example.title &&
    copy.ending === example.ending &&
    copy.points.every((point, i) => point === example.points[i]);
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
          {next?.previous.profile.id.startsWith("guide-") && (
            <label className="rounded-md border p-2">
              <input
                type="checkbox"
                checked={fork}
                onChange={(e) => setFork(e.target.checked)}
              />{" "}
              Start a separate channel from these settings. Older channels may
              share an ID. This starts at episode 1 and keeps every original
              episode.
            </label>
          )}
          {!previous && (
            <StarterField
              label="Channel name (optional)"
              limit={starterLimits.name}
              value={name}
              onChange={(name) => update({ name })}
              placeholder="One-off episode"
              hint="Name your channel to enable Next episode and caption styles."
            />
          )}
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium">Script</span>
            <div className="flex flex-wrap gap-1">
              {sample ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    update({ copy: blank(starter), media: undefined })
                  }
                >
                  Start blank
                </Button>
              ) : (
                !custom &&
                ![copy.title, ...copy.points, copy.ending].some(Boolean) && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => update({ copy: example, media: undefined })}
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
          <StarterField
            label="Title"
            limit={starterLimits.title}
            value={copy.title}
            placeholder={starter.title}
            onChange={(title) => edit({ title })}
          />
          {starter.points.map(([label, example], i) => {
            const limit = pointLimit(starter.recipe, i);
            const point = copy.points[i];
            const canMove =
              point.trim().length > limit &&
              point.trim().length <= starterLimits.spoken &&
              !spoken[i].trim();
            return (
              <StarterField
                key={label}
                label={label}
                limit={limit}
                placeholder={example}
                value={point}
                hint={
                  canMove && (
                    <button
                      type="button"
                      className="text-primary underline"
                      onClick={() => {
                        edit({
                          points: copy.points.map((p, n) => (n === i ? "" : p)),
                          spoken: spoken.map((line, n) =>
                            n === i ? point : line,
                          ),
                        });
                        if (spokenPanel.current)
                          spokenPanel.current.open = true;
                      }}
                    >
                      Move to spoken line
                    </button>
                  )
                }
                onChange={(point) =>
                  edit({
                    points: copy.points.map((p, n) => (n === i ? point : p)),
                  })
                }
              />
            );
          })}
          <StarterField
            label="Closing line"
            value={copy.ending}
            limit={starterLimits.ending}
            placeholder={starter.ending}
            onChange={(ending) => edit({ ending })}
          />
          <StyleFields
            starter={starter}
            style={style}
            named={!!name.trim()}
            change={(delta) => update({ style: { ...style, ...delta } })}
          />
          {priorStyle && (
            <label className="rounded-lg border p-3">
              <input
                type="checkbox"
                checked={updateDefaults}
                onChange={(e) => setUpdateDefaults(e.target.checked)}
              />{" "}
              Update channel defaults
              <span className="text-muted-foreground block text-xs">
                {updateDefaults
                  ? "Future episodes will use these settings. Earlier episodes stay unchanged."
                  : "Change the style, voice and frame for this episode only."}
              </span>
            </label>
          )}
          <details ref={spokenPanel} className="rounded-lg border p-3">
            <summary className="cursor-pointer">
              Spoken lines {custom ? `· ${custom} custom` : "(optional)"}
            </summary>
            <div className="mt-3 grid gap-3">
              <p className="text-muted-foreground text-xs">
                Keep short labels on screen and write longer lines for the voice
                and captions. Leave a line blank to read the label. Check the
                result in Read script.
              </p>
              {starter.points.map(([label], i) => (
                <StarterField
                  key={label}
                  label={"Spoken line for " + label}
                  limit={starterLimits.spoken}
                  placeholder={copy.points[i]}
                  value={spoken[i]}
                  onChange={(value) =>
                    edit({
                      spoken: spoken.map((line, n) => (n === i ? value : line)),
                    })
                  }
                />
              ))}
            </div>
          </details>
          <details className="rounded-lg border p-3">
            <summary className="cursor-pointer">
              Photos and clips{" "}
              {draft.media
                ? "· " + draft.media.size + " matched"
                : "(optional)"}
            </summary>
            <div className="mt-3 grid gap-2">
              {(starter.recipe === "steps" ||
                starter.recipe === "how-it-works") && (
                <label>
                  Step layout
                  <NativeSelect
                    value={copy.separateSteps ? "steps" : "compact"}
                    onChange={(e) =>
                      update({
                        copy: {
                          ...copy,
                          separateSteps: e.target.value === "steps",
                        },
                        media: undefined,
                      })
                    }
                  >
                    <option value="compact">All steps in one scene</option>
                    <option value="steps">One scene per step</option>
                  </NativeSelect>
                </label>
              )}
              {mediaDraft ? (
                <RollPicker
                  draft={mediaDraft}
                  onQueue={(media) => update({ media })}
                />
              ) : (
                <p>Complete your script to match local media.</p>
              )}
              {draft.media && mediaDraft && (
                <>
                  <ol className="grid gap-1 text-xs break-words">
                    {rollTargets(mediaDraft).map((target) => (
                      <li key={target.id}>
                        {target.label} ·{" "}
                        {draft.media!.get(target.index)?.name ??
                          "Local graphics"}
                      </li>
                    ))}
                  </ol>
                  <p className="text-muted-foreground text-xs">
                    Save and preview copies matched files locally. Changing the
                    layout clears matches.
                  </p>
                  <Button
                    variant="outline"
                    onClick={() => update({ media: undefined })}
                  >
                    Undo matches
                  </Button>
                </>
              )}
            </div>
          </details>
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
          {next?.replacementFor && (
            <label className="rounded-md border p-3 text-sm">
              The last episode used {next.replacementFor.provider ?? "Kokoro"} (
              {next.replacementFor.voiceId}). This starter supports local speech
              only. Adjust Style & voice or select a provider later in the
              editor. No provider request will be made here.
              <span className="mt-2 block">
                <input
                  type="checkbox"
                  checked={confirmedVoice === style.voiceId}
                  onChange={(e) =>
                    confirmVoice(e.target.checked ? style.voiceId : "")
                  }
                />{" "}
                Use local {style.voiceId} for this episode
              </span>
            </label>
          )}
          <Button
            disabled={
              !!issue ||
              busy ||
              (!!next?.replacementFor && confirmedVoice !== style.voiceId)
            }
            onClick={() =>
              void save(
                build,
                priorStyle && !updateDefaults
                  ? { starterDefaults: priorStyle }
                  : undefined,
                draft.media,
              )
            }
          >
            {busy ? "Building…" : "Save and preview"}
          </Button>
        </fieldset>
      </DialogContent>
    </Dialog>
  );
}
