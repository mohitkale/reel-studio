"use client";
import { useSeriesEpisodes } from "@/hooks/series-episodes";
import { scriptSources } from "@/series/outline-source";
import { CreatorDialog } from "./creator-reels";
import { nextCreatorReel } from "@/series/creator-reel";
import { scriptSequel } from "@/series/script-sequel";
import { ScriptStart } from "./script-start";
import { starterContinuation } from "@/series/continue-channels";
import { geoContinuation } from "@/series/geo-channel";
import { ChannelStarters } from "./channel-starters";
import { geoExamples } from "@/series/geo-examples";
import { GeoSeasonDialog } from "./geo-season";
import { StoryDialog } from "./geo-gallery";
import { StoryPlayer } from "./story-player";
import { Button } from "@/components/ui/button";
import { GeoStart } from "./geo-start";
import { useState } from "react";
import { continuationFor, sequelBoard } from "@/series/skit-show";
import { GuidedStart } from "./guided-start";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
function ScriptNext({ current, defaultOpen }: {
  current: NonNullable<ReturnType<typeof scriptSequel>> & { id: string; seconds: number };
  defaultOpen?: boolean;
}) {
  const { data, isPending, isFetchedAfterMount, isError, refetch } = useSeriesEpisodes();
  if (isPending || !isFetchedAfterMount) return <Button disabled>Finding latest episode…</Button>;
  if (isError) return <Button onClick={() => void refetch()}>Retry loading next episode</Button>;
  const sources = scriptSources(data.episodes, current.id);
  return <ScriptStart next={sources[0] ?? current} sources={sources} defaultOpen={defaultOpen} />;
}

export function NextEpisode({
  saved,
  sourceId,
  seconds,
  defaultOpen,
}: {
  saved: unknown;
  sourceId?: string;
  seconds?: number;
  defaultOpen?: boolean;
}) {
  const [script, setScript] = useState(""),
    [ask, setAsk] = useState(""),
    [resolve, setResolve] = useState<string[]>([]);
  const creator = nextCreatorReel(saved);
  if (creator) return <CreatorDialog format={creator.format} next={creator} defaultOpen={defaultOpen} />;
  const geo = geoContinuation(saved);
  if (geo) {
    const origin = geoExamples.find(
      (s) => s.id === geo.profile.geo.sourceStory,
    );
    return (
      <>
        {origin && (
          <StoryDialog
            example={origin}
            player={<StoryPlayer example={origin} />}
          >
            <Button variant="outline">Source example</Button>
          </StoryDialog>
        )}
        <GeoSeasonDialog next={geo} />
        <GeoStart
          key={geo.profile.id + "-" + geo.continuation.number}
          label="Next episode"
          next={geo}
          defaultOpen={defaultOpen}
        />
      </>
    );
  }
  const next = starterContinuation(saved);
  if (next) return <ChannelStarters next={next} defaultOpen={defaultOpen} />;
  const pin = continuationFor(saved);
  if (!pin) {
    const script = scriptSequel(saved);
    return sourceId && script ? (
      <ScriptNext current={{ ...script, id: sourceId, seconds: seconds ?? 30 }} defaultOpen={defaultOpen} />
    ) : null;
  }
  const { channel, aspect } = pin;
  const { profile, continuation } = channel;
  return (
    <GuidedStart
      label="Next episode"
      defaultOpen={defaultOpen}
      initialFormat={aspect}
      initialTitle={profile.name + " · " + (continuation.number + 1)}
      build={(title, f) => sequelBoard(channel, title, f, script, ask, resolve)}
    >
      <p>
        {profile.name} · Episode {continuation.number + 1} ·{" "}
        {channel.effective.set}
      </p>
      <p>
        Continuing the saved show profile with{" "}
        {profile.cast.map((c) => c.name).join(" and ")}. Props, voices and
        positions carry forward. The previous episode stays unchanged.
      </p>
      <label>
        New dialogue · separate scenes with a blank line
        <Textarea
          rows={7}
          placeholder={profile.cast.map((c) => c.name + ": …").join("\n")}
          value={script}
          onChange={(e) => setScript(e.target.value)}
        />
      </label>
      {continuation.questions.map((q) => (
        <label key={q}>
          <input
            type="checkbox"
            checked={resolve.includes(q)}
            onChange={(e) =>
              setResolve(
                e.target.checked
                  ? [...resolve, q]
                  : resolve.filter((s) => s !== q),
              )
            }
          />{" "}
          Resolve “{q}”
        </label>
      ))}
      <label>
        Leave a question for the next episode (optional)
        <Input
          value={ask}
          maxLength={100}
          onChange={(e) => setAsk(e.target.value)}
        />
      </label>
    </GuidedStart>
  );
}
