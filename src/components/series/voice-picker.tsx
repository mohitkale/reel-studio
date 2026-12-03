"use client";

/**
 * A Kokoro voice picker with a play button, for the series editor (the episode
 * voice and each cast member). It lists the local Kokoro voices by language and
 * plays the same short sample the podcast editor makes (`/api/voice-preview`,
 * cached per voice), so a voice heard once plays instantly everywhere.
 */
import * as React from "react";
import { Loader2, Square, Volume2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { useVoices } from "@/hooks/voice";
import { apiPost } from "@/lib/api-client";
import { kokoroLanguageLabel } from "@/providers/voice/kokoro";

/** The podcast editor's sample line: the same text hits the same cached sample. */
export const VOICE_SAMPLE_LINE = "Hi, how are you doing today?";
const EPISODE = "__episode";

/** Shown while the voice list loads, or if it cannot be read. */
const FALLBACK = [
  "af_heart",
  "af_bella",
  "am_michael",
  "am_adam",
  "bf_emma",
  "bm_george",
];

export function KokoroVoicePicker({
  id,
  value,
  onChange,
  episodeVoice,
}: {
  id?: string;
  /** A Kokoro voice id, or undefined for "the episode voice" (when offered). */
  value: string | undefined;
  onChange: (voiceId: string | undefined) => void;
  /** Offer "Episode voice" (for a cast member); its id is what plays. */
  episodeVoice?: string;
}) {
  const voices = useVoices("kokoro-server", "");
  const [playing, setPlaying] = React.useState<"loading" | "playing" | null>(
    null,
  );
  const audio = React.useRef<HTMLAudioElement | null>(null);
  React.useEffect(() => () => audio.current?.pause(), []);

  const options = React.useMemo<ComboboxOption[]>(() => {
    const list: ComboboxOption[] = voices.data?.length
      ? voices.data.map((v) => ({
          value: v.id,
          label: v.name && v.name !== v.id ? `${v.name} · ${v.id}` : v.id,
          group: kokoroLanguageLabel(v.language),
        }))
      : FALLBACK.map((v) => ({ value: v, label: v }));
    if (value && !list.some((o) => o.value === value))
      list.unshift({ value, label: value });
    if (episodeVoice !== undefined)
      list.unshift({
        value: EPISODE,
        label: `Episode voice (${episodeVoice})`,
      });
    return list;
  }, [voices.data, value, episodeVoice]);

  const heard = value ?? episodeVoice;
  async function play() {
    if (playing === "playing") {
      audio.current?.pause();
      setPlaying(null);
      return;
    }
    if (!heard) return;
    setPlaying("loading");
    try {
      const { audioUrl } = await apiPost<{ audioUrl: string }>(
        "/api/voice-preview",
        {
          providerId: "kokoro-server",
          voiceId: heard,
          text: VOICE_SAMPLE_LINE,
        },
      );
      audio.current?.pause();
      const a = new Audio(audioUrl);
      audio.current = a;
      a.onended = () => setPlaying(null);
      await a.play();
      setPlaying("playing");
    } catch (e) {
      setPlaying(null);
      toast.error("Could not play the voice", {
        description: (e as Error).message,
      });
    }
  }

  return (
    <div className="flex items-center gap-1.5">
      <Combobox
        id={id}
        className="min-w-0 flex-1"
        value={value ?? (episodeVoice !== undefined ? EPISODE : "")}
        options={options}
        placeholder="Pick a voice"
        searchPlaceholder="Search voices"
        onChange={(v) => onChange(v === EPISODE || !v ? undefined : v)}
      />
      <Button
        type="button"
        size="icon"
        variant="outline"
        className="size-9 shrink-0"
        disabled={!heard || playing === "loading"}
        aria-label={
          playing === "playing" ? "Stop the sample" : `Hear ${heard ?? "voice"}`
        }
        title={`Hear "${VOICE_SAMPLE_LINE}"`}
        onClick={play}
      >
        {playing === "loading" ? (
          <Loader2 className="size-4 animate-spin" />
        ) : playing === "playing" ? (
          <Square className="size-3.5" />
        ) : (
          <Volume2 className="size-4" />
        )}
      </Button>
    </div>
  );
}
