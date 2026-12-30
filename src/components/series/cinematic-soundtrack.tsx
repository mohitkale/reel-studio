"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { uploadSeriesTrack } from "@/hooks/series-episodes";
import type { CinematicTrack } from "@/series/cinematic-track";

type Upload = Awaited<ReturnType<typeof uploadSeriesTrack>>;

type Props = {
  episodeId: string;
  bpm: number;
  soundtrack?: CinematicTrack;
  onChange: (bpm: number, track?: CinematicTrack) => void;
};

function ReviewTrack({
  episodeId,
  bpm,
  track,
  upload,
  onChange,
}: Props & {
  track: CinematicTrack;
  upload?: Upload;
}) {
  const player = useRef<HTMLAudioElement>(null);
  const [tempo, setTempo] = useState(String(upload?.proposal?.bpm ?? bpm));
  const [start, setStart] = useState(String(track.downbeat));
  const [duration, setDuration] = useState(upload?.durationSeconds);
  const downbeat = Number(start);
  const rate = Number(tempo);
  const validTempo = rate >= 60 && rate <= 180;
  const interval = 60 / rate;
  const validStart =
    start !== "" &&
    downbeat >= 0 &&
    downbeat < 180 &&
    (duration === undefined || downbeat + interval <= duration + 1e-5);

  return (
    <div className="grid min-w-0 gap-2">
      {upload && (
        <p role="status">
          {upload.proposal
            ? "Estimated rhythm · " +
              Math.round(upload.proposal.confidence * 100) +
              "% confidence. Check the first strong beat."
            : "No steady pulse found. Choose the tempo and first strong beat by ear."}
        </p>
      )}
      <audio
        aria-label="Source track"
        className="w-full min-w-0"
        ref={player}
        controls
        preload="metadata"
        src={"/media/series/" + episodeId + "/" + track.file}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
      />
      <div className="grid grid-cols-2 gap-2">
        <label>
          Track BPM
          <Input
            type="number"
            min={60}
            max={180}
            step="any"
            value={tempo}
            onChange={(e) => setTempo(e.currentTarget.value)}
          />
        </label>
        <label>
          First downbeat (s)
          <Input
            type="number"
            min={0}
            max={180}
            step="0.001"
            value={start}
            onChange={(e) => setStart(e.currentTarget.value)}
          />
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        {[.5,2].map(factor=><Button key={factor} type="button" size="sm" variant="outline"
          disabled={rate*factor<60 || rate*factor>180} onClick={()=>setTempo(String(rate*factor))}>
          {factor===.5?"Half time":"Double time"}
        </Button>)}
        <Button
          size="sm"
          variant="outline"
          type="button"
          onClick={() => {
            if (player.current) setStart(player.current.currentTime.toFixed(3));
          }}
        >
          Use playhead
        </Button>
        <Button
          size="sm"
          variant="outline"
          type="button"
          disabled={!validTempo || !validStart}
          onClick={() => {
            if (player.current) player.current.currentTime = downbeat;
          }}
        >
          Seek to beat one
        </Button>
      </div>
      {!validTempo ? (
        <p role="alert">Choose 60 to 180 BPM.</p>
      ) : !validStart ? (
        <p role="alert">Leave at least one beat after the downbeat.</p>
      ) : (
        <p className="text-muted-foreground tabular-nums">
          Beat one at {downbeat.toFixed(3)}s · {interval.toFixed(3)}s per beat
          {duration !== undefined &&
            " · " +
              Math.floor((duration - downbeat + 1e-5) / interval) +
              " complete beats before looping"}
        </p>
      )}
      <Button
        size="sm"
        type="button"
        disabled={!validTempo || !validStart}
        onClick={() => onChange(rate, { file: track.file, downbeat })}
      >
        Apply beat grid
      </Button>
    </div>
  );
}

export function CinematicSoundtrack(props: Props) {
  const { episodeId, soundtrack, onChange, bpm } = props;
  const [upload, setUpload] = useState<Upload>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const track = upload
    ? { file: upload.src, downbeat: upload.proposal?.offsetSeconds ?? 0 }
    : soundtrack;

  async function add(file: File) {
    setError("");
    if (
      !/\.(wav|mp3|flac|ogg)$/i.test(file.name) ||
      file.size > 25 * 1024 * 1024
    ) {
      setError("Choose a WAV, MP3, FLAC or OGG track up to 25 MB.");
      return;
    }
    setBusy(true);
    try {
      setUpload(await uploadSeriesTrack(episodeId, file));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not import this track.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="min-w-0 rounded-lg border p-3 text-xs">
      <summary className="cursor-pointer text-sm font-medium">
        Soundtrack · {soundtrack ? "Local track" : "Generated score"}
      </summary>
      <div className="mt-3 grid min-w-0 gap-3">
        <p className="text-muted-foreground">
          Import 1–180 seconds of music you can use. Review the grid before
          replacing the score. Effects keep their own volume.
        </p>
        <input
          className="w-full min-w-0"
          aria-label="Import local soundtrack"
          type="file"
          disabled={busy}
          accept=".wav,.mp3,.flac,.ogg"
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            if (file) void add(file);
          }}
        />
        {busy && <p role="status">Listening for beats locally…</p>}
        {error && <p role="alert">{error}</p>}
        {track && !busy && (
          <ReviewTrack
            key={[track.file, track.downbeat, bpm, !!upload].join("-")}
            {...props}
            track={track}
            upload={upload}
            onChange={(tempo, next) => {
              onChange(tempo, next);
              setUpload(undefined);
            }}
          />
        )}
        {upload ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => setUpload(undefined)}
          >
            Discard suggestion
          </Button>
        ) : (
          soundtrack && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => onChange(bpm)}
            >
              Use generated score
            </Button>
          )
        )}
      </div>
    </details>
  );
}
