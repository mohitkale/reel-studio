"use client";
import { useState } from "react";
import { directSpeech, readDictionary, mixes } from "@/series/audio-direction";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
export function SpeechDirection<
  T extends { lines?: { text: string; say?: string; ipa?: string }[] },
>({
  scenes,
  onApply,
  onMix,
  show,
}: {
  scenes: T[];
  onApply: (next: T[]) => void;
  onMix: (patch: (typeof mixes)[keyof typeof mixes]) => void;
  show: string;
}) {
  const [text, setText] = useState("");
  const [undo, remember] = useState<{ before: T[]; after: T[] }>();
  const key = "series.speech." + show;
  let result: ReturnType<typeof directSpeech<T>> | undefined,
    error = "";
  try {
    result = directSpeech(scenes, text);
  } catch (e) {
    error = (e as Error).message;
  }
  return (
    <div className="grid gap-3 rounded-lg border p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <strong>Mix</strong>
        {Object.entries(mixes).map(([name, mix]) => (
          <Button
            variant="outline"
            size="sm"
            key={name}
            onClick={() => onMix(mix)}
          >
            {name}
          </Button>
        ))}
      </div>
      <details>
        <summary>
          Pronunciation for this {show === "default" ? "browser" : "show"}
        </summary>
        <p>
          One substitution per line, case sensitive. Captions and custom spoken
          lines stay unchanged. Preview with sound after applying.
        </p>
        <Textarea
          value={text}
          placeholder="SQL = sequel"
          onChange={(e) => setText(e.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => {
              try {
                const saved = localStorage.getItem(key);
                if (!saved) return toast.info("No saved list yet");
                readDictionary(saved);
                setText(saved);
              } catch {
                toast.error("Could not load this list.");
              }
            }}
          >
            Load list
          </Button>
          <Button
            disabled={!!error || !text.trim()}
            variant="outline"
            onClick={() => {
              try {
                localStorage.setItem(key, text);
                toast.success("Saved in this browser");
              } catch {
                toast.error("Browser storage unavailable");
              }
            }}
          >
            Save list locally
          </Button>
          <Button
            disabled={!result?.changed.length}
            onClick={() => {
              if (result) {
                remember({ before: scenes, after: result.next });
                onApply(result.next);
              }
            }}
          >
            Apply to {result?.changed.length ?? 0} lines
          </Button>
          {undo?.after === scenes && (
            <Button
              variant="outline"
              onClick={() => {
                onApply(undo.before);
                remember(undefined);
              }}
            >
              Undo pronunciation
            </Button>
          )}
        </div>
        {error ? (
          <p role="alert">{error}</p>
        ) : (
          <>
            <p>Protected lines skipped · {result?.skipped}</p>
            <ul className="max-h-36 overflow-auto">
              {result?.changed.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </>
        )}
      </details>
    </div>
  );
}
