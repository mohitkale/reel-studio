"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ScriptPreview } from "@/components/series/script-start";
import { useSaveStoryboard } from "@/components/series/guided-start";
import { MusicPicker } from "@/components/studio/music-picker";
import { PasteStoryboard } from "@/components/studio/paste-storyboard";
import { LocalWriterSetup } from "@/components/ai/local-writer-setup";
import { CreatorDialog } from "@/components/series/creator-reels";
import {
  cloudFallback,
  pickWriter,
  writerPrivacyNote,
} from "@/lib/writer-chain";
import { useAIProviders } from "@/hooks/ai";
import { useAutomation, useReviewFields } from "@/hooks/ui-mode";
import { apiPost } from "@/lib/api-client";
import {
  buildWriteRequest,
  classifyEntry,
  EXAMPLE_PROMPTS,
  finishPodcast,
  finishStoryboard,
  FORMATS,
  LENGTHS,
  lengthLabel,
  SAMPLE_STORYBOARD,
  type FormatId,
  type LengthSeconds,
} from "@/lib/one-prompt";
import { THEMES } from "@/video/themes";
import { looksLikeDialogue } from "@/series/creator-reel";

function Chip({
  active,
  onClick,
  children,
  label,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  label?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      onClick={onClick}
      className={`focus-visible:outline-ring min-h-10 rounded-full border px-4 text-sm focus-visible:outline-2 ${active ? "border-primary bg-primary/10 font-medium" : "bg-card hover:bg-muted"}`}
    >
      {children}
    </button>
  );
}

/**
 * Both creation paths share the original text and video frame. Writer settings
 * and any pasted assistant reply stay mounted while the author checks a script.
 */
export function OnePromptCreate() {
  const router = useRouter();
  const review = useReviewFields();
  const providers = useAIProviders();
  const [text, setText] = React.useState("");
  const [ownWords, setOwnWords] = React.useState(false);
  const preview = useSaveStoryboard();
  const [format, setFormat] = React.useState<FormatId>("9:16");
  const [podcast, setPodcast] = React.useState(false);
  const [seconds, setSeconds] = React.useState<LengthSeconds>(30);
  const [theme, setTheme] = React.useState("auto");
  // Saved defaults for which steps run by themselves; this video can change them.
  const automation = useAutomation();
  const [overrides, setOverrides] = React.useState<{
    voice?: boolean;
    music?: boolean;
    captions?: boolean;
  }>({});
  const narration = overrides.voice ?? automation.voice;
  const music = overrides.music ?? automation.music;
  const captions = overrides.captions ?? automation.captions;
  const [draft, setDraft] = React.useState(false);
  const [musicTrack, setMusicTrack] = React.useState("auto");
  const [busy, setBusy] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string>();

  // This computer first, then an online key (see writerChain).
  const writer = pickWriter(providers.data);
  const fallback = cloudFallback(providers.data);
  const [offerFallback, setOfferFallback] = React.useState(false);
  const kind = classifyEntry(text);

  async function produce(storyboard: Record<string, unknown>) {
    const queued = await apiPost<{
      jobId?: string | null;
      podcastId?: string;
    }>("/api/storyboards", {
      storyboard,
      quality: draft ? "draft" : "standard",
      ...review,
    });
    if (!queued.jobId) throw new Error("The studio did not start a video");
    // A podcast storyboard makes an episode, shown on its own page.
    router.push(
      queued.podcastId
        ? `/podcasts/${queued.podcastId}?job=${encodeURIComponent(queued.jobId)}`
        : `/results/${queued.jobId}`,
    );
  }

  async function create(useProviderId?: string) {
    setError(undefined);
    setOfferFallback(false);
    const chosen = useProviderId ?? writer?.id;
    const request = buildWriteRequest(text, {
      format,
      seconds,
      research: automation.research,
      podcast,
    });
    if (!request || !chosen) return;
    try {
      setBusy("Writing the storyboard…");
      const written = await apiPost<{
        storyboard?: Record<string, unknown>;
        errors?: Array<{ path: string; message: string }>;
      }>("/api/storyboards/write", { providerId: chosen, ...request });
      if (!written.storyboard)
        throw new Error(
          written.errors?.map((e) => `${e.path}: ${e.message}`).join("; ") ||
            "The writer did not return a storyboard. Try again.",
        );
      setBusy(podcast ? "Starting the episode…" : "Starting the video…");
      await produce(
        podcast
          ? finishPodcast(written.storyboard, { music, musicTrack })
          : finishStoryboard(written.storyboard, {
              theme,
              narration,
              music,
              musicTrack,
              captions,
            }),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setBusy(null);
      // The writer on this computer did not answer: offer, never assume, the online one.
      if (writer?.kind === "local" && fallback && !useProviderId)
        setOfferFallback(true);
    }
  }

  async function sample() {
    setError(undefined);
    try {
      setBusy("Starting the sample video…");
      await produce({ ...SAMPLE_STORYBOARD, format });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setBusy(null);
    }
  }

  return (
    <section aria-labelledby="one-prompt-heading" className="space-y-4">
      <h1
        id="one-prompt-heading"
        className="text-3xl font-semibold tracking-tight"
      >
        What do you want to make?
      </h1>
      <fieldset
        className="bg-card min-w-0 space-y-4 rounded-xl border p-4 sm:p-5"
        disabled={Boolean(busy) || preview.busy}
      >
        <div role="group" aria-label="Script" className="flex flex-wrap gap-2">
          <Chip active={!ownWords} onClick={() => setOwnWords(false)}>
            Use a writer
          </Chip>
          <Chip active={ownWords} onClick={() => setOwnWords(true)}>
            Use my words
          </Chip>
        </div>
        {ownWords && (
          <p className="text-muted-foreground text-sm">
            Leave a blank line between scenes. Check the spoken opening below.
          </p>
        )}
        <label htmlFor="one-prompt-input" className="sr-only">
          {ownWords
            ? "Your script"
            : "Describe your video: a topic, your own text or a link"}
        </label>
        <textarea
          id="one-prompt-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          placeholder={
            ownWords
              ? "Paste your script. Leave a blank line between scenes."
              : "A topic, your own text, or a link to a page"
          }
          className="bg-background focus-visible:outline-ring w-full resize-y rounded-lg border p-3 text-base focus-visible:outline-2"
        />
        {ownWords && looksLikeDialogue(text) && (
          <div className="bg-muted/50 flex flex-wrap items-center gap-3 rounded-lg border p-3 text-sm">
            <p className="min-w-0 flex-1">
              This reads like a conversation. A Stickman reel acts it out with a
              cast and a voice for each speaker, instead of text slides.
            </p>
            <CreatorDialog format="stick" script={text} />
          </div>
        )}
        {ownWords ? (
          <p className="text-muted-foreground text-xs">
            Keep your wording. No AI writer, web research or paid service.
          </p>
        ) : kind === "own-text" ? (
          <p className="text-muted-foreground text-xs">
            The writer can rewrite your text without looking anything up. Choose
            Use my words to keep it as written.
          </p>
        ) : !providers.isLoading && !writer ? (
          <p className="text-sm">
            No writer configured. Choose Use my words to preview a script
            locally, or set up a writer below for a topic or link.
          </p>
        ) : null}
        {!ownWords && kind === "empty" && (
          <div className="flex flex-wrap gap-2" aria-label="Example ideas">
            {EXAMPLE_PROMPTS.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => setText(example)}
                className="text-muted-foreground hover:bg-muted focus-visible:outline-ring rounded-full border px-3 py-1.5 text-left text-xs focus-visible:outline-2"
              >
                {example}
              </button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap gap-2" role="group" aria-label="Format">
          {FORMATS.map((f) => (
            <Chip
              key={f.id}
              active={(ownWords || !podcast) && format === f.id}
              onClick={() => {
                if (!ownWords) setPodcast(false);
                setFormat(f.id);
              }}
              label={`${f.label} ${f.hint}`}
            >
              {f.label} <span className="text-muted-foreground">{f.hint}</span>
            </Chip>
          ))}
          {!ownWords && (
            <Chip
              active={podcast}
              onClick={() => setPodcast(true)}
              label="Podcast, audio only"
            >
              Podcast
            </Chip>
          )}
        </div>
        {ownWords && (
          <ScriptPreview
            text={text}
            onChange={setText}
            format={format}
            isLink={kind === "url"}
            saveState={preview}
          />
        )}
        <div hidden={ownWords} className="space-y-4">
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="Length"
          >
            {LENGTHS.map((s) => (
              <Chip
                key={s}
                active={seconds === s}
                onClick={() => setSeconds(s)}
              >
                {lengthLabel(s)}
              </Chip>
            ))}
          </div>
          <div
            className="flex gap-2 overflow-x-auto pb-1"
            role="group"
            aria-label="Look"
          >
            <Chip active={theme === "auto"} onClick={() => setTheme("auto")}>
              Auto
            </Chip>
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={theme === t.id}
                aria-label={`${t.name} look`}
                title={t.name}
                onClick={() => setTheme(t.id)}
                className={`focus-visible:outline-ring flex min-h-10 shrink-0 items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-sm focus-visible:outline-2 ${theme === t.id ? "border-primary bg-primary/10 font-medium" : "bg-card hover:bg-muted"}`}
              >
                <span
                  aria-hidden
                  className="size-7 rounded-full border"
                  style={{
                    background: `linear-gradient(135deg, ${t.palette.background}, ${t.palette.accent})`,
                  }}
                />
                {t.name}
              </button>
            ))}
          </div>
          <details className="text-sm">
            <summary className="cursor-pointer font-medium">
              More options
            </summary>
            <label className="mt-3 flex items-center gap-2">
              <input
                type="checkbox"
                checked={narration}
                onChange={(e) =>
                  setOverrides((o) => ({ ...o, voice: e.target.checked }))
                }
              />
              Narrate it with the local voice (turn off for a silent video with
              captions)
            </label>
            <label className="mt-2 flex items-center gap-2">
              <input
                type="checkbox"
                checked={music}
                onChange={(e) =>
                  setOverrides((o) => ({ ...o, music: e.target.checked }))
                }
              />
              Add background music
            </label>
            {music && (
              <MusicPicker value={musicTrack} onChange={setMusicTrack} />
            )}
            <label className="mt-2 flex items-center gap-2">
              <input
                type="checkbox"
                checked={captions}
                onChange={(e) =>
                  setOverrides((o) => ({ ...o, captions: e.target.checked }))
                }
              />
              Show captions
            </label>
            <label className="mt-2 flex items-center gap-2">
              <input
                id="quick-draft"
                type="checkbox"
                checked={draft}
                onChange={(e) => setDraft(e.target.checked)}
              />
              Quick draft (lower quality, made faster)
            </label>
          </details>
          <p className="text-sm">
            <Link href="/examples" className="underline">
              Or start from an example
            </Link>{" "}
            <span className="text-muted-foreground">
              (change the text, no AI needed)
            </span>
          </p>
          <details className="text-sm" open={!providers.isLoading && !writer}>
            <summary className="cursor-pointer font-medium">
              Use my own chat assistant (ChatGPT, Claude, Gemini, a local model)
            </summary>
            <div className="mt-3">
              <PasteStoryboard
                topic={text}
                format={format}
                seconds={seconds}
                theme={theme}
                narration={narration}
                music={music}
                musicTrack={musicTrack}
                captions={captions}
                draft={draft}
              />
            </div>
          </details>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              size="lg"
              onClick={() => void create()}
              disabled={Boolean(busy) || kind === "empty" || !writer}
            >
              {busy ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Sparkles className="size-4" aria-hidden />
              )}
              Create
            </Button>
            {busy && (
              <span role="status" className="text-muted-foreground text-sm">
                {busy}
              </span>
            )}
          </div>
          {writer && (
            <p className="text-muted-foreground text-xs">
              {writerPrivacyNote(writer)}
            </p>
          )}
          {!providers.isLoading && !writer && (
            <div
              role="note"
              className="bg-muted/50 space-y-3 rounded-lg border p-3 text-sm"
            >
              <p>
                Nothing is set up to write the storyboard yet. Set up a free
                writer on this computer below, add a Gemini or OpenAI key in{" "}
                <Link href="/settings" className="underline">
                  Settings
                </Link>
                , or paste a reply from your own chat assistant (above). You can
                still see a video right now:
              </p>
              <Button
                variant="outline"
                onClick={() => void sample()}
                disabled={Boolean(busy)}
              >
                Make a sample video
              </Button>
              <LocalWriterSetup headingLevel={2} />
            </div>
          )}
          {error && (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          )}
          {offerFallback && fallback && (
            <div
              role="note"
              className="flex flex-wrap items-center gap-2 text-sm"
            >
              <span>
                The writer on this computer did not answer. {fallback.label} can
                write it instead, but your topic would be sent to{" "}
                {fallback.label}.
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void create(fallback.id)}
              >
                Write with {fallback.label}
              </Button>
            </div>
          )}
        </div>
      </fieldset>
    </section>
  );
}
