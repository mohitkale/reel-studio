"use client";
import { CreatorReels } from "@/components/series/creator-reels";
import { Channels, CreatorStarts } from "@/components/series/creator-starts";

import Link from "next/link";
import { useState } from "react";
import { CampaignFactory } from "@/components/series/campaign-factory";
import { FileText, Film, Megaphone, Sparkles } from "lucide-react";
import { useSeriesEpisodes } from "@/hooks/series-episodes";
import { ScriptStart } from "@/components/series/script-start";

import { useMounted } from "@/hooks/use-mounted";
import { useUiMode } from "@/hooks/ui-mode";
import { CreationHub } from "@/components/studio/creation-hub";
import { OnePromptCreate } from "@/components/studio/one-prompt-create";
import { CreationReadiness } from "@/components/projects/creation-readiness";
import {
  ProjectsLibrary,
  RecentVideos,
} from "@/components/projects/projects-library";
import { Onboarding } from "@/components/studio/onboarding";
import { ExamplesStrip } from "@/components/studio/example-previews";

export default function CreatePage() {
  const { mode, ready } = useUiMode();

  // The shell can populate the query cache before this page hydrates.
  const mounted = useMounted();
  const simple = mounted && ready && mode === "simple";
  const episodes = useSeriesEpisodes();
  const data = mounted ? episodes.data : undefined;
  const [promote, toggle] = useState(false);
  return (
    <div className="space-y-8">
      <CreatorReels />
      {mounted && <Onboarding />}
      <section className="space-y-4" aria-label="Create without a writer">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold">Start a video</h2>
          <Link
            href="/library"
            className="text-sm underline underline-offset-4"
          >
            Continue working
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <a
            href="#one-prompt-input"
            className="bg-card hover:border-primary flex items-center gap-3 rounded-xl border p-4 focus-visible:ring-2"
          >
            <Sparkles className="text-primary size-5 shrink-0" aria-hidden />
            <span>
              <strong>Write from an idea</strong>
              <span className="text-muted-foreground block text-sm">
                With a storyboard writer
              </span>
            </span>
          </a>
          <div className="bg-card hover:border-primary relative flex items-center gap-3 rounded-xl border p-4 focus-within:ring-2 [&_button]:h-auto [&_button]:border-0 [&_button]:bg-transparent [&_button]:p-0 [&_button]:text-base [&_button]:font-bold [&_button]:shadow-none [&_button]:after:absolute [&_button]:after:inset-0">
            <FileText className="text-primary size-5 shrink-0" aria-hidden />
            <div>
              <ScriptStart />
              <span className="text-muted-foreground block text-sm">
                Edit headlines and scenes · No writer needed
              </span>
            </div>
          </div>
          <Link
            href="/examples"
            className="bg-card hover:border-primary flex items-center gap-3 rounded-xl border p-4 focus-visible:ring-2"
          >
            <Film className="text-primary size-5 shrink-0" aria-hidden />
            <span>
              <strong>Remix a video</strong>
              <span className="text-muted-foreground block text-sm">
                Choose a visual example
              </span>
            </span>
          </Link>
          <button type="button" aria-expanded={promote}
            onClick={() => toggle(!promote)}
            className="bg-card hover:border-primary flex items-center gap-3 rounded-xl border p-4 text-left focus-visible:ring-2">
            <Megaphone className="text-primary size-5 shrink-0" aria-hidden />
            <span>
              <strong>Promote a product</strong>
              <span className="text-muted-foreground block text-sm">Plan posts or test two cuts</span>
            </span>
          </button>
        </div>
        <div hidden={!promote}><CampaignFactory expanded /></div>
        {data?.episodes.some((ep) => ep.promoCalendar) && (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <strong>Resume a campaign</strong>
            {data.episodes.map((ep) => ep.promoCalendar && (
              <Link key={ep.id} className="underline" href={"/series/" + ep.id + "?campaign=1"}>
                {ep.promoCalendar.product} · {ep.promoCalendar.start}
              </Link>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <CreatorStarts showScript={false} />
          <Link href="/series" className="text-sm underline">
            Series &amp; channels
          </Link>
          <Link href="/recordings" className="text-sm underline">
            Use a recording
          </Link>
          <Link
            href="/settings#connect-assistant"
            className="text-sm underline"
          >
            Connect my assistant
          </Link>
        </div>
      </section>
      {simple && <RecentVideos />}
      <Channels episodes={data?.episodes ?? []} />
      <OnePromptCreate />
      <p className="text-muted-foreground text-sm">
        <Link href="/scenes" className="text-foreground underline">
          Browse scene types and looks
        </Link>{" "}
        to see what a video can contain, or{" "}
        <Link href="/batch" className="text-foreground underline">
          make many videos from a list of topics
        </Link>
        , or{" "}
        <Link href="/recordings" className="text-foreground underline">
          turn a recording into clips
        </Link>
        , or{" "}
        <Link href="/series" className="text-foreground underline">
          make a series episode
        </Link>
        .
      </p>
      <ExamplesStrip />
      {simple ? (
        <>
          <p className="text-muted-foreground text-sm">
            Your finished videos are in the{" "}
            <Link href="/library" className="text-foreground underline">
              Library
            </Link>
            . Want every manual control? Switch to Pro at the top.
          </p>
        </>
      ) : (
        <>
          <details className="rounded-xl border p-3">
            <summary className="cursor-pointer text-sm font-medium">
              More ways to create a podcast, voiceover, clip or manual video
            </summary>
            <div className="mt-4">
              <CreationHub />
            </div>
          </details>
          <details className="rounded-xl border p-3">
            <summary className="cursor-pointer text-sm font-medium">
              Check creation readiness
            </summary>
            <div className="mt-3">
              <CreationReadiness />
            </div>
          </details>
          <ProjectsLibrary />
        </>
      )}
    </div>
  );
}
