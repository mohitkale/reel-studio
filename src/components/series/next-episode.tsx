"use client";
import { starterContinuation } from "@/series/continue-channels";
import { geoContinuation } from "@/series/geo-channel";
import { ChannelStarters } from "./channel-starters";
import { GeoStart } from "./geo-start";
import { useState } from "react";
import { continuationFor, sequelBoard } from "@/series/skit-show";
import { GuidedStart } from "./guided-start";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
export function NextEpisode({
  saved,
  defaultOpen,
}: {
  saved: unknown;
  defaultOpen?: boolean;
}) {
  const [script, setScript] = useState(""),
    [ask, setAsk] = useState(""),
    [resolve, setResolve] = useState<string[]>([]);
  const geo = geoContinuation(saved);
  if (geo)
    return (
      <GeoStart
        key={geo.profile.id + "-" + geo.continuation.number}
        label="Next episode"
        next={geo}
        defaultOpen={defaultOpen}
      />
    );
  const next = starterContinuation(saved);
  if (next) return <ChannelStarters next={next} defaultOpen={defaultOpen} />;
  const pin = continuationFor(saved);
  if (!pin) return null;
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
