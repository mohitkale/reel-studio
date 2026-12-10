"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Copy, Languages, Loader2 } from "lucide-react";
import { toast } from "sonner";

import {
  useSeriesLanguageSource,
  useSeriesLanguageVersion,
} from "@/hooks/series-episodes";
import {
  KOKORO_LANGUAGE_GROUPS,
  KOKORO_VOICES,
  DEFAULT_KOKORO_VOICE_BY_LANGUAGE,
} from "@/providers/voice/kokoro";
import { seriesVoiceSpeaks } from "@/series/language";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

/**
 * Language version (M9.5): pick a language and its voice, translate the lines
 * (by hand, or paste back a chat assistant's reply to the copied prompt) and
 * make a translated copy as a new episode. Word cues become line cues.
 */
export function LanguageDialog({
  episodeId,
  dirty,
}: {
  episodeId: string;
  dirty: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [language, setLanguage] = React.useState("es");
  const [voice, setVoice] = React.useState("");
  const [lines, setLines] = React.useState<string | null>(null);
  const [screen, setScreen] = React.useState<Record<string, string>>({});
  const source = useSeriesLanguageSource(episodeId, open ? language : "");
  const make = useSeriesLanguageVersion(episodeId);
  const voices = KOKORO_VOICES.filter((v) => v.language === language);
  const voiceId =
    voice && voices.some((v) => v.id === voice)
      ? voice
      : (DEFAULT_KOKORO_VOICE_BY_LANGUAGE[language] ?? voices[0]?.id ?? "");
  const sourceLines = source.data?.lines ?? [];
  const text = lines ?? sourceLines.map((l) => l.text).join("\n");
  const rows = text.split("\n").filter((l) => l.trim());

  // A chat assistant's reply ({ lines, screen }) pasted into the box fills both.
  const onPaste = (value: string) => {
    const at = value.indexOf("{");
    if (at >= 0)
      try {
        const reply = JSON.parse(
          value.slice(at, value.lastIndexOf("}") + 1),
        ) as {
          lines?: unknown;
          screen?: unknown;
        };
        if (Array.isArray(reply.lines)) {
          setLines(reply.lines.map(String).join("\n"));
          if (reply.screen && typeof reply.screen === "object")
            setScreen(reply.screen as Record<string, string>);
          toast.success("Read the translation from the reply");
          return;
        }
      } catch {
        /* not JSON: plain lines */
      }
    setLines(value);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Languages />
          Language version
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Language version</DialogTitle>
          <DialogDescription>
            A translated copy as a new episode; this one stays as it is. Cues on
            a word move to the start of their line, a little later for words
            further in.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="flex flex-wrap gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="lang-language">Language</Label>
              <NativeSelect
                id="lang-language"
                className="w-56"
                value={language}
                onChange={(e) => {
                  setLanguage(e.target.value);
                  setLines(null);
                  setScreen({});
                }}
              >
                {KOKORO_LANGUAGE_GROUPS.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="lang-voice">
                Local voice for Kokoro episodes
              </Label>
              <NativeSelect
                id="lang-voice"
                className="w-64"
                value={voiceId}
                onChange={(e) => setVoice(e.target.value)}
              >
                {voices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>
          {voiceId && !seriesVoiceSpeaks(voiceId) && (
            <p className="text-destructive text-xs" role="note">
              Local Series speech uses English phonemes. For Hindi, select a
              Cartesia or ElevenLabs voice in the copy. Existing cloud voices
              keep their identity.
            </p>
          )}
          <div className="grid gap-1.5">
            <div className="flex items-center gap-2">
              <Label htmlFor="lang-lines">
                Lines ({rows.length} of {sourceLines.length}, one per line)
              </Label>
              <Button
                size="sm"
                variant="ghost"
                className="ml-auto"
                disabled={!source.data}
                onClick={() => {
                  void navigator.clipboard.writeText(source.data!.prompt);
                  toast.success("Prompt copied", {
                    description:
                      "Paste it into any chat assistant, then paste its reply here.",
                  });
                }}
              >
                <Copy className="size-3.5" />
                Copy prompt
              </Button>
            </div>
            <Textarea
              id="lang-lines"
              rows={10}
              value={text}
              onChange={(e) => onPaste(e.target.value)}
              placeholder={source.isLoading ? "Loading the lines…" : ""}
            />
            <p className="text-muted-foreground text-xs">
              Type over the lines, or paste a chat assistant&apos;s JSON reply.
              {Object.keys(screen).length
                ? ` ${Object.keys(screen).length} words on screen translated too.`
                : ` Words on screen (${source.data?.screen.length ?? 0}) stay as they are unless the reply translates them.`}
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              disabled={
                make.isPending ||
                !sourceLines.length ||
                rows.length !== sourceLines.length ||
                lines === null
              }
              onClick={() =>
                make.mutate(
                  {
                    language,
                    voiceId,
                    lines: rows,
                    ...(Object.keys(screen).length ? { screen } : {}),
                  },
                  {
                    onSuccess: (r) => {
                      toast.success("Language version made", {
                        description: `${r.cues} word cue(s) moved to their lines.`,
                      });
                      setOpen(false);
                      router.push(`/series/${r.episode.id}`);
                    },
                    onError: (err) =>
                      toast.error("Could not make the language version", {
                        description: (err as Error).message,
                      }),
                  },
                )
              }
            >
              {make.isPending && <Loader2 className="animate-spin" />}
              Make the {language} version
            </Button>
          </div>
          {dirty && (
            <p className="text-muted-foreground text-xs">
              The copy is made from the saved episode; save first to include
              your edits.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
