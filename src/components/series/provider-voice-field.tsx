"use client";
import { useRef, useState, useEffect } from "react";
import { KokoroVoiceField } from "./voice-picker";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Button } from "@/components/ui/button";
import type { seriesSpeechPreflight } from "@/library/series-cloud-takes";

export type DraftVoice = {
  voiceId: string;
  speed?: number;
  provider?: string;
  modelId?: string;
  language?: string;
  emotion?: string;
  similarity?: number;
  stability?: number;
};
export function ProviderVoiceField({
  id,
  value,
  episodeVoice,
  onChange,
}: {
  id: string;
  value?: DraftVoice;
  episodeVoice?: string;
  onChange: (v: DraftVoice | undefined) => void;
}) {
  const provider =
      value?.provider ?? (!value && episodeVoice ? "inherit" : "kokoro"),
    cloud = provider === "cartesia" || provider === "elevenlabs";
  const patch = (v: Partial<DraftVoice>) =>
    onChange({ ...{ voiceId: "af_heart" }, ...value, ...v });
  return (
    <div className="grid gap-2">
      <label>
        Voice provider
        <NativeSelect
          value={provider}
          onChange={(e) => {
            const p = e.target.value;
            onChange(
              p === "inherit"
                ? undefined
                : p === "kokoro"
                  ? { voiceId: "af_heart", speed: 1.04 }
                  : {
                      provider: p,
                      voiceId: "",
                      modelId:
                        p === "cartesia"
                          ? "sonic-3.5"
                          : "eleven_multilingual_v2",
                      language: "en",
                      speed: 1,
                    },
            );
          }}
        >
          {episodeVoice && <option value="inherit">Use episode voice</option>}
          <option value="kokoro">Kokoro · local</option>
          <option value="cartesia">Cartesia</option>
          <option value="elevenlabs">ElevenLabs</option>
        </NativeSelect>
      </label>
      {!cloud ? (
        <KokoroVoiceField
          id={id}
          value={value?.voiceId}
          episodeVoice={episodeVoice}
          onChange={(v) =>
            onChange(
              v ? { voiceId: v, speed: value?.speed ?? 1.04 } : undefined,
            )
          }
        />
      ) : (
        <>
          <label>
            Provider voice ID
            <Input
              id={id}
              value={value?.voiceId ?? ""}
              onChange={(e) => patch({ voiceId: e.target.value })}
            />
          </label>
          <label>
            Model
            <NativeSelect
              value={value?.modelId}
              onChange={(e) => patch({ modelId: e.target.value })}
            >
              {(provider === "cartesia"
                ? ["sonic-3.5"]
                : ["eleven_multilingual_v2", "eleven_flash_v2_5"]
              ).map((x) => (
                <option key={x}>{x}</option>
              ))}
            </NativeSelect>
          </label>
          <label>
            Spoken language
            <NativeSelect
              value={value?.language}
              onChange={(e) => patch({ language: e.target.value })}
            >
              <option value="en">English</option>
              <option value="hi">Hindi or Hinglish</option>
            </NativeSelect>
          </label>
          {provider === "cartesia" ? (
            <label>
              Emotion
              <NativeSelect
                value={value?.emotion ?? ""}
                onChange={(e) =>
                  patch({ emotion: e.target.value || undefined })
                }
              >
                {[
                  "",
                  "neutral",
                  "happy",
                  "sad",
                  "angry",
                  "excited",
                  "calm",
                ].map((x) => (
                  <option key={x} value={x}>
                    {x || "Voice default"}
                  </option>
                ))}
              </NativeSelect>
            </label>
          ) : (
            (["stability", "similarity"] as const).map((k) => (
              <label key={k}>
                {k}
                <Input
                  type="number"
                  min={0}
                  max={1}
                  step={0.05}
                  placeholder="Voice default"
                  value={value?.[k] ?? ""}
                  onChange={(e) =>
                    patch({
                      [k]:
                        e.target.value === ""
                          ? undefined
                          : Number(e.target.value),
                    })
                  }
                />
              </label>
            ))
          )}
        </>
      )}
    </div>
  );
}
type Report = Awaited<ReturnType<typeof seriesSpeechPreflight>>;
export function SeriesSpeechPanel({ episode }: { episode: unknown }) {
  const [review, setReview] = useState<{
      report: Report;
      source: string;
      line?: string;
    }>(),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [audio, setAudio] = useState("");
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const source = JSON.stringify(episode);
  const active = review?.source === source ? review : undefined;
  async function run(
    action: "preflight" | "prepare" | "sample",
    line?: string,
  ) {
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setMessage("");
    setAudio("");
    try {
      const res = await fetch("/api/series-episodes/speech", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          episode,
          line,
          ...(action === "prepare" ? { permit: active?.report.permit } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Speech request failed.");
      if (action === "sample") setAudio("data:audio/wav;base64," + data.audio);
      if (action === "preflight") setReview({ report: data, source, line });
      if (action === "prepare") {
        setReview(undefined);
        setMessage(
          `Prepared ${data.prepared} take(s). Review again to play cached audio.`,
        );
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Speech request failed.");
      if (action === "prepare") setReview(undefined);
    } finally {
      pending.current = null;
      setBusy(false);
    }
  }
  return (
    <section className="grid gap-2 rounded-md border p-3">
      <h3>Review optional cloud speech</h3>
      <p>
        Preview and render reuse local audio. Review the exact lines before
        sending them to a voice provider.
      </p>
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={() => void run("preflight")}
      >
        Review all lines locally
      </Button>
      {active && (
        <>
          <p>
            {active.report.cacheHits} cached · {active.report.requests} new
            requests · {active.report.inputCharacters} characters · vendor price
            unknown
          </p>
          <ul>
            {active.report.lines.map((l) => (
              <li key={l.path} className="my-2">
                <strong>
                  {l.provider} · {l.model} · {l.language}
                </strong>{" "}
                {l.text}{" "}
                <small>
                  {l.cached
                    ? "Cached"
                    : l.configured
                      ? "Needs synthesis"
                      : "Missing key"}
                </small>{" "}
                {l.cached ? (
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() => void run("sample", l.path)}
                  >
                    Play cached line
                  </Button>
                ) : (
                  !active.line && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void run("preflight", l.path)}
                    >
                      Review only this line
                    </Button>
                  )
                )}
              </li>
            ))}
          </ul>
          {active.report.requests > 0 && (
            <Button
              disabled={
                busy ||
                active.report.requests > 200 ||
                active.report.lines.some((l) => !l.cached && !l.configured)
              }
              onClick={() => void run("prepare", active.line)}
            >
              Approve up to {active.report.requests} paid request(s)
            </Button>
          )}
        </>
      )}
      {busy && (
        <Button
          type="button"
          variant="outline"
          onClick={() => pending.current?.abort()}
        >
          Stop request
        </Button>
      )}
      {audio && <audio controls autoPlay src={audio} />}
      <p role="status">{busy ? "Working…" : message}</p>
    </section>
  );
}
