"use client";
import Link from "next/link";
import type { SeriesEpisodeSummary } from "@/library/series-episodes";
import { latestShows } from "@/series/continue-channels";
import { suggestStarter } from "@/series/channel-starters";
import { isGeoTopic } from "@/series/start";
import { Button } from "@/components/ui/button";
import { ChannelStarters } from "./channel-starters";
import { ScriptStart } from "./script-start";
import { FieldStart } from "./field-start";
import { GeoStart } from "./geo-start";
import { CinematicStart } from "./cinematic-start";
import { SkitStart } from "./skit-start";
import { LessonStart } from "./lesson-start";
import { QuickForms } from "./start-box";
import { SeasonDialog } from "./season-panel";

export function CreatorStarts({ showScript = true }: { showScript?: boolean }) {
  return (
    <>
      <ChannelStarters />
      <GeoStart />
      <CinematicStart />
      {showScript && <ScriptStart />}
      <SkitStart />
      <LessonStart />
      <QuickForms />
      <FieldStart />
      <SeasonDialog />
    </>
  );
}

export function manualSuggestion(format: string, topic: string) {
  const title =
    topic.trim().length <= 80 ? topic.trim() || undefined : undefined;
  const key = format + ":" + title;
  if (format === "cinematic-edits")
    return <CinematicStart key={key} initialTitle={title} />;
  if (isGeoTopic(topic))
    return <GeoStart key={key} label="Map this story" initialTitle={title} />;
  if (format === "stickman-skit")
    return <SkitStart key={key} label="Write this skit" initialTitle={title} />;
  const lesson = {
    "count-and-find": "count",
    "shapes-and-colours": "shapes",
    "animal-friendship": "choice",
  }[format];
  if (lesson)
    return (
      <LessonStart
        key={key}
        label="Build this activity"
        kind={lesson}
        initialTitle={title}
      />
    );
  if (format === "documentary" || format === "data-race")
    return (
      <FieldStart
        key={key}
        label={
          format === "documentary"
            ? "Use a historical source"
            : "Compare two numbers"
        }
        mode={format === "documentary" ? "history" : "chart"}
        initialTitle={title}
      />
    );
  const starter = suggestStarter(topic);
  if (starter) return <ChannelStarters suggested={starter} topic={topic} />;
}

export function Channels({ episodes }: { episodes: SeriesEpisodeSummary[] }) {
  const shows = latestShows(episodes);
  if (!shows.length) return null;
  return (
    <section className="grid gap-2" aria-label="Continue a channel">
      <h2 className="font-semibold">Continue a channel</h2>
      <div className="flex gap-3 overflow-x-auto pb-1">
        {shows.map(({ id, show, coverUrl, latestThumbnailUrl, name }) => (
          <div
            id={"channel-" + (show.ambiguous ? id : show.id)}
            key={id}
            className="bg-card grid w-72 max-w-full shrink-0 gap-2 rounded-xl border p-3"
          >
            <div className="bg-muted flex aspect-video items-center justify-center overflow-hidden rounded-lg">
              {coverUrl || latestThumbnailUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={coverUrl || latestThumbnailUrl || undefined}
                  className="size-full object-contain"
                  alt=""
                />
              ) : (
                <span className="text-muted-foreground px-3 text-center text-sm">
                  {name}
                </span>
              )}
            </div>
            <h3 className="truncate text-sm font-medium">{show.name}</h3>
            <p className="text-muted-foreground text-xs">
              {show.brand ? show.brand + " · " : ""}
              {show.kind} · Episode {show.number}
            </p>
            {show.ambiguous && (
              <p className="text-xs">
                Shared older channel ID · {name}. Choose Next episode to start a
                separate channel.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" asChild>
                <Link href={"/series/" + id + "?next=1"}>Next episode</Link>
              </Button>
              <Button size="sm" variant="outline" asChild>
                <Link href={"/series/" + id}>
                  {show.ambiguous ? "Open episode" : "Open latest"}
                </Link>
              </Button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
