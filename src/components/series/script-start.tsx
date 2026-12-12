"use client";
import { useState } from "react";
import { scriptBoard, splitScript, type ScriptCard } from "@/series/script";
import type { SeriesAspect } from "@/series/aspect";
import { scriptParagraphs, splitForPreview } from "@/lib/one-prompt";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { GuidedStart, useSaveStoryboard } from "./guided-start";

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
  const cards = scriptParagraphs(text);
  const tooLong = cards.some((card) => card.narration.length > 400);
  const needsSplit = cards.length < 2 || tooLong;
  const canSplit =
    !isLink &&
    needsSplit &&
    cards.some(
      (card) =>
        (cards.length === 1 || card.narration.length > 400) &&
        /\s/.test(card.narration),
    );
  return (
    <div className="space-y-3 text-sm">
      <p aria-live="polite">
        {isLink
          ? "Paste the words you want to narrate, or choose Use a writer to work from a link."
          : needsSplit
            ? tooLong
              ? "Each scene can hold up to 400 characters. Add blank lines to divide longer passages."
              : "Separate at least two scenes with a blank line."
            : `${cards.length} scenes · Edit each scene in the local preview.`}
      </p>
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
        disabled={busy || needsSplit}
        onClick={() =>
          void save(() => scriptBoard(cards[0].headline, format, cards))
        }
      >
        {busy ? "Building…" : "Save and preview"}
      </Button>
    </div>
  );
}

export function ScriptStart() {
  const [text, setText] = useState(
    "The evening sky\nLook up just after the sun goes down.\n\nA first star\nWatch for the first point of light.",
  );
  const [cards, setCards] = useState<ScriptCard[] | null>(null);
  const [undo, setUndo] = useState<ScriptCard[][]>([]);
  function change(next: ScriptCard[]) {
    if (cards) setUndo((list) => [...list.slice(-19), cards]);
    setCards(next);
  }
  return (
    <GuidedStart
      label="Paste my script"
      initialTitle="The evening sky"
      build={(title, format) =>
        scriptBoard(title, format, cards ?? splitScript(text))
      }
    >
      {!cards ? (
        <>
          <label>
            Use a blank line between scenes. Put a headline above the narration
            or let us use the first words.
            <Textarea
              rows={8}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <Button
            variant="outline"
            onClick={() => change(splitScript(text))}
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
                setText(
                  cards
                    .map((c) => c.headline + "\n" + c.narration)
                    .join("\n\n"),
                );
                setCards(null);
                setUndo([]);
              }}
            >
              Back to script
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
