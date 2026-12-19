"use client";
import { useState } from "react";
import { quickPace, quickTiming, type ReelPace } from "@/series/reel-pace";
import { suggestedVisual } from "@/series/visual-suggestions";
import { sequelTitle, type ScriptInput, type scriptSequel } from "@/series/script-sequel";
import { scriptBoard, scriptContext, splitScript, type ScriptCard } from "@/series/script";
import type { SeriesAspect } from "@/series/aspect";
import { splitForPreview } from "@/lib/one-prompt";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { GuidedStart, useSaveStoryboard } from "./guided-start";

export function PacePicker({ pace, change }: { pace: ReelPace; change: (value: ReelPace) => void }) {
  return (
    <label className="grid gap-1 text-sm">
      Pacing
      <select className="bg-background rounded-md border p-2" value={pace}
        onChange={(e) => change(e.target.value as ReelPace)}>
        <option value="auto">Automatic · quick for short reels</option>
        <option value="quick">Quick · immediate hook, short pauses</option>
        <option value="standard">Standard · relaxed entrances and pauses</option>
      </select>
    </label>
  );
}

function ScriptFormat({ mode, change, cards }: {
  mode: ScriptInput;
  change: (mode: ScriptInput) => void;
  cards: ScriptCard[];
}) {
  return (
    <div className="grid min-w-0 gap-2 text-sm">
      <label className="grid min-w-0 gap-1">
        Script format
        <select className="bg-background w-full min-w-0 rounded-md border p-2" value={mode}
          onChange={(event) => change(event.target.value as ScriptInput)}>
          <option value="narration">Speak every line</option>
          <option value="headlines">Separate headlines and narration</option>
        </select>
      </label>
      <p className="text-muted-foreground">
        {mode === "narration"
          ? "Every line is spoken. Edit the on-screen headlines separately."
          : "In each scene, the first line is a silent headline. A single line on its own is always spoken."}
      </p>
      {cards.length > 0 && (
        <p className="break-words whitespace-pre-line"><strong>Spoken opening</strong>{" · "}{cards[0].narration}</p>
      )}
      {cards.length > 1 && (
        <details>
          <summary className="cursor-pointer">Review all spoken lines</summary>
          <ol className="list-decimal space-y-1 pl-5">
            {cards.map((card) => <li key={card.key} className="break-words whitespace-pre-line">{card.narration}</li>)}
          </ol>
        </details>
      )}
    </div>
  );
}

/** Use the main Create box directly so switching paths never needs a second paste. */
export function ScriptPreview({
  text,
  onChange,
  format,
  isLink,
  saveState,
}: {
  text: string;
  onChange: (text: string) => void;
  format: SeriesAspect;
  isLink: boolean;
  saveState: ReturnType<typeof useSaveStoryboard>;
}) {
  const { save, busy, error } = saveState;
  const [pace, setPace] = useState<ReelPace>("auto");
  const [plain, setPlain] = useState(false);
  const [titles, setTitles] = useState<
    Record<string, { source: string; title: string }>
  >({});
  const [mode, setMode] = useState<ScriptInput>("narration");
  const cards = splitScript(text, mode).map((card) => {
    const edit = titles[card.key];
    return edit?.source === card.narration
      ? { ...card, headline: edit.title }
      : card;
  });
  const tooLong = cards.some((card) => card.narration.length > 400);
  const needsSplit = cards.length < 2 || tooLong;
  const canSplit =
    !isLink &&
    mode === "narration" &&
    needsSplit &&
    cards.some(
      (card) =>
        (cards.length === 1 || card.narration.length > 400) &&
        /\s/.test(card.narration),
    );
  return (
    <div className="space-y-3 text-sm">
      {!isLink && <ScriptFormat mode={mode} change={setMode} cards={cards} />}
      <p aria-live="polite">
        {isLink
          ? "Paste the words you want to narrate, or choose Use a writer to work from a link."
          : needsSplit
            ? tooLong
              ? "Each scene can hold up to 400 characters. Add blank lines to divide longer passages."
              : "Separate at least two scenes with a blank line."
            : `${cards.length} scenes · Edit each scene in the local preview.`}
      </p>
      {!needsSplit && (
        <details className="space-y-2">
          <summary className="cursor-pointer">
            Review scene headlines{" "}
            {cards.some((c, i) => c.headline === "Scene " + (i + 1)) &&
              "· Add a title for longer sentences"}
          </summary>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={plain} onChange={(e) => setPlain(e.target.checked)} />
            Use plain title cards instead of suggested visuals
          </label>
          {cards.map((c, i) => (
            <label className="block" key={c.key}>
              Scene {i + 1} headline
              <Input
                value={c.headline}
                onChange={(e) =>
                  setTitles({
                    ...titles,
                    [c.key]: { source: c.narration, title: e.target.value },
                  })
                }
              />
              {!c.headline.trim() || c.headline.length > 60 ? (
                <span role="alert">Use 1–60 characters.</span>
              ) : null}
            </label>
          ))}
        </details>
      )}
      {!needsSplit && <PacePicker pace={pace} change={setPace} />}
      {canSplit && (
        <Button
          variant="outline"
          onClick={() => onChange(splitForPreview(text))}
        >
          Split into scenes
        </Button>
      )}
      <p className="text-muted-foreground text-xs">
        Your words and frame carry over. This video uses Series defaults for
        look, voice, music and captions. Your script sets the length. Podcast
        and quick draft settings stay with the writer.
      </p>
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      <Button
        size="lg"
        disabled={
          busy ||
          needsSplit ||
          isLink ||
          cards.some((c) => !c.headline.trim() || c.headline.length > 60)
        }
        onClick={() =>
          void save(
            () => scriptBoard(cards[0].headline, format, cards.map((c) => ({ ...c, plain })), pace),
            { scriptInput: mode },
          )
        }
      >
        {busy ? "Building…" : "Save and preview"}
      </Button>
    </div>
  );
}

type ScriptSource = NonNullable<ReturnType<typeof scriptSequel>> & { id: string; seconds: number };

export function ScriptStart({
  sources = [], next, defaultOpen, blank = false }: {
  blank?: boolean;
  next?: ScriptSource;
  sources?: (ScriptSource & { label: string })[];
  defaultOpen?: boolean;
}) {
  const [pace, setPace] = useState<ReelPace>("auto");
  const [source, setSource] = useState(next);
  const [name, setName] = useState(next?.name.slice(0, 40) ?? "");
  const [number, setNumber] = useState(next?.number ?? 2);
  const [seconds, setSeconds] = useState(Math.max(1, Math.round(next?.seconds ?? 30)));
  const [text, setText] = useState(
    next || blank ? "" : "The evening sky\nLook up just after the sun goes down.\n\nA first star\nWatch for the first point of light.",
  );
  const [cards, setCards] = useState<ScriptCard[] | null>(null);
  const [mode, setMode] = useState<ScriptInput>(next?.scriptInput ?? "headlines");
  const [edited, setEdited] = useState<ScriptCard[]>([]);
  const parsed = cards ?? splitScript(text, mode).map((card, i) =>
    mode === "narration" && edited[i]?.narration === card.narration
      ? { ...card, headline: edited[i].headline }
      : card,
  );
  const [undo, setUndo] = useState<ScriptCard[][]>([]);
  const [files, setFiles] = useState(new Map<string, File>());
  const media = new Map<number, File>();
  cards?.forEach((card, i) => {
    const file = files.get(card.key);
    if (file) media.set(i, file);
  });
  function change(next: ScriptCard[]) {
    if (cards) setUndo((list) => [...list.slice(-19), cards]);
    setCards(next);
  }
  return (
    <GuidedStart
      label={next ? "Next episode" : blank ? "Use my script" : "Paste my script"}
      defaultOpen={defaultOpen}
      initialTitle={next || blank ? "" : "The evening sky"}
      initialFormat={source?.format}
      continueScriptFrom={source?.id}
      scriptInput={mode}
      targetSeconds={next ? seconds : undefined}
      media={media}
      build={(title, format) =>
        scriptBoard(next ? sequelTitle(name, next.season, number, title) : title, format, parsed, pace)
      }
    >
      <PacePicker pace={pace} change={setPace} />
      {next && (
        <>
          {sources.length > 1 && (
            <label className="grid min-w-0 gap-1">Use settings from
              <select className="bg-background w-full min-w-0 rounded-md border p-2"
                value={source?.id} onChange={(event) => {
                  const selected = sources.find((entry) => entry.id === event.target.value);
                  if (selected) {
                    setSource(selected);
                    if (!text.trim() && !cards) setMode(selected.scriptInput);
                    setSeconds(Math.max(1, Math.round(selected.seconds)));
                  }
                }}>
                {sources.map((entry, i) => (
                  <option key={entry.id} value={entry.id}>{i === 0 ? "Latest · " : ""}{entry.label}</option>
                ))}
              </select>
            </label>
          )}
          <div className="grid gap-2 sm:grid-cols-3">
            <label>Show name<Input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></label>
            <label>Episode number<Input type="number" min={1} max={999} value={number || ""} onChange={(e) => setNumber(Number(e.target.value))} /></label>
            <label>Target seconds<Input type="number" min={1} max={43200} value={seconds || ""} onChange={(e) => setSeconds(Number(e.target.value))} /></label>
          </div>
          <p>Season {next.season} · {source?.voice} · Saved captions and mix.
            Aim for about {Math.max(1, Math.round((seconds - parsed.length * (quickPace(pace, seconds) ? quickTiming.tail : 1.2)) * 2.75))} words.
            The script sets the final duration. The original stays unchanged.</p>
        </>
      )}
      {!cards ? (
        <>
          <label>
            Use a blank line between scenes.
            <Textarea
              rows={8}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <ScriptFormat mode={mode} change={setMode} cards={parsed} />
          <p className="text-muted-foreground text-xs">
            Studio suggests local visuals from your words. Edit scenes to review
            each layout, use plain titles or add your own screenshot.
          </p>
          <Button
            variant="outline"
            onClick={() => change(parsed)}
            disabled={!text.trim()}
          >
            Edit scenes
          </Button>
        </>
      ) : (
        <>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setEdited(cards);
                setText(
                  cards
                    .map((c) => mode === "narration" ? c.narration : c.headline + "\n" + c.narration)
                    .join("\n\n"),
                );
                setCards(null);
                setFiles(new Map());
                setUndo([]);
              }}
            >
              Back to script{media.size || cards.some((card) => card.plain) ? " (reset visual choices)" : ""}
            </Button>
            <Button
              variant="outline"
              disabled={!undo.length}
              onClick={() => {
                setCards(undo.at(-1)!);
                setUndo(undo.slice(0, -1));
              }}
            >
              Undo
            </Button>
          </div>
          <p>Only the narration is spoken. Headlines appear on screen.</p>
          {cards.map((card, i) => (
            <div key={card.key} className="grid gap-2 rounded-lg border p-3">
              <label>
                Scene {i + 1} headline
                <Input
                  value={card.headline}
                  onChange={(e) =>
                    change(
                      cards.map((c) =>
                        c === card ? { ...c, headline: e.target.value } : c,
                      ),
                    )
                  }
                />
              </label>
              <label>
                Narration
                <Textarea
                  value={card.narration}
                  onChange={(e) =>
                    change(
                      cards.map((c) =>
                        c === card ? { ...c, narration: e.target.value } : c,
                      ),
                    )
                  }
                />
              </label>
              <span className="text-muted-foreground text-xs">
                Suggested · {suggestedVisual(card.headline, card.narration, i, "", scriptContext(cards)).label}
              </span>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={!!card.plain}
                  onChange={(event) => change(cards.map((c) =>
                    c === card ? { ...c, plain: event.target.checked } : c))} />
                Use plain headline
              </label>
              <label>
                Screenshot or clip for scene {i + 1} (optional)
                <Input type="file" accept="image/png,image/jpeg,image/webp,video/mp4,video/webm"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) setFiles(new Map(files).set(card.key, file));
                    event.target.value = "";
                  }} />
              </label>
              {files.has(card.key) && <Button variant="outline" onClick={() => {
                const rest = new Map(files);
                rest.delete(card.key);
                setFiles(rest);
              }}>Remove {files.get(card.key)?.name}</Button>}
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!i}
                  onClick={() => {
                    const next = cards.slice();
                    next.splice(i, 1);
                    next.splice(i - 1, 0, card);
                    change(next);
                  }}
                >
                  Move up
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => change(cards.filter((c) => c !== card))}
                >
                  Remove
                </Button>
              </div>
            </div>
          ))}
        </>
      )}
    </GuidedStart>
  );
}
