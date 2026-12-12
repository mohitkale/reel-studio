"use client";

/**
 * A Kokoro voice field for the series editor (the episode voice and each cast
 * member): a dropdown of the local voices, and "View all", which opens the voice
 * gallery as a table per language with a sample to play and "Use" on each row.
 * Samples come from `/api/voice-preview`: made once per voice and line on this
 * computer, then played from the cache wherever the same sample is asked for.
 */
import * as React from "react";

import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { VoiceGallery } from "@/components/voice/voice-gallery";
import { GALLERY_VOICES } from "@/providers/voice/voice-catalog";

const EPISODE = "__episode";

export function KokoroVoiceField({
  id,
  label = "Voice",
  value,
  onChange,
  episodeVoice,
}: {
  id: string;
  label?: string;
  /** A Kokoro voice id, or undefined for "the episode voice" (when offered). */
  value: string | undefined;
  onChange: (voiceId: string | undefined) => void;
  /** Offer "Episode voice" (for a cast member). */
  episodeVoice?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const options = React.useMemo<ComboboxOption[]>(() => {
    const list: ComboboxOption[] = GALLERY_VOICES.map((v) => ({
      value: v.id,
      label: `${v.name} · ${v.gender} · ${v.id}`,
      group: /^h[fm]_/.test(v.id)
        ? "Hindi · unavailable in Series"
        : v.languageLabel,
    }));
    if (value && !list.some((o) => o.value === value))
      list.unshift({ value, label: value });
    if (episodeVoice !== undefined)
      list.unshift({
        value: EPISODE,
        label: `Episode voice (${episodeVoice})`,
      });
    return list;
  }, [value, episodeVoice]);

  return (
    <div className="grid gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        <button
          type="button"
          className="text-primary text-xs underline-offset-2 hover:underline"
          onClick={() => setOpen(true)}
        >
          View all
        </button>
      </div>
      <Combobox
        id={id}
        value={value ?? (episodeVoice !== undefined ? EPISODE : "")}
        options={options}
        placeholder="Pick a voice"
        searchPlaceholder="Search voices"
        onChange={(v) => onChange(v === EPISODE || !v ? undefined : v)}
      />
      {/^h[fm]_/.test(value ?? episodeVoice ?? "") && (
        <p role="alert" className="text-xs">
          Local Hindi speech is unavailable in Series. Choose a supported voice
          before saving.
        </p>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>Choose a voice</DialogTitle>
            <DialogDescription>
              Every Kokoro voice on this computer, by language. Play a sample,
              then press Use. A sample is made the first time you play it and
              then comes from the cache.
            </DialogDescription>
          </DialogHeader>
          <VoiceGallery
            grouped
            selected={value ?? episodeVoice}
            onPick={(voiceId) => {
              onChange(voiceId);
              setOpen(false);
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
